import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { APP_URL } from "@/lib/env";
import { getAccount, gameUrls, ownedGame, pendingChanges } from "@/lib/games";
import { dataSummary, newestPuzzlesEnd, utcToday } from "@/lib/data";
import { mailReady } from "@/lib/mail";
import { puzzleState } from "@/lib/puzzles";
import { chosenDesign, designRounds } from "@/lib/design/designs";
import { STUDIO_CSS, STUDIO_JS } from "@/lib/studio/bundle.generated";
import type { GameDetail, StudioPayload, ThreadEvent } from "@/studio/types";

/** MESH Studio's ui:// address. It changes with every build so AI apps never show a stale Studio. */
export const STUDIO_URI = `ui://mesh/studio/${createHash("sha256").update(STUDIO_JS + STUDIO_CSS).digest("hex").slice(0, 12)}`;

const FONTS = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Geist:wght@400..700&family=Geist+Mono:wght@400..600&display=swap";

export const STUDIO_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MESH Studio</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="${FONTS}" rel="stylesheet">
<style>${STUDIO_CSS}</style></head>
<body><div id="root"></div>
<script>window.MESH_STUDIO=${JSON.stringify({ api: APP_URL })};</script>
<script>${STUDIO_JS.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;

/**
 * What MESH Studio may load. Games previewed inside it inherit this, so it also covers the
 * script CDNs and fonts games are allowed to use.
 */
export const STUDIO_CSP = {
  connectDomains: [APP_URL],
  resourceDomains: [APP_URL, "https://fonts.googleapis.com", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://unpkg.com"],
};

/** Everything MESH Studio shows about one game. */
export async function gameDetail(ownerId: string, gameId: string): Promise<GameDetail> {
  const g = await ownedGame(ownerId, gameId);
  return {
    id: g.id,
    title: g.title,
    description: g.description,
    status: g.status,
    built: g.currentVersion > 0,
    version: g.currentVersion,
    publishedVersion: g.publishedVersion,
    plan: g.plan ?? null,
    cover: g.cover ?? null,
    previewKey: g.previewKey,
    plays: g.plays,
    changes: await pendingChanges(g),
    data: await dataSummary(g.id, g.publishedData, g.status === "published"),
    puzzles: g.status === "published" ? puzzleState(g.puzzlesEnd, utcToday()) : null,
    savedPuzzlesEnd: await newestPuzzlesEnd(g.id),
    emailsWarnings: mailReady(),
    rightsConfirmed: !!g.rightsConfirmedAt,
    design: { brief: g.designBrief ?? "", chosen: await chosenDesign(g.id, g.designId), rounds: await designRounds(g.id) },
    ...gameUrls(g),
  };
}

type WithoutAccount<T> = T extends unknown ? Omit<T, "account"> : never;

async function withAccount(ownerId: string, payload: WithoutAccount<StudioPayload>) {
  const a = await getAccount(ownerId);
  return { ...payload, account: { name: a.name, email: a.email } } as StudioPayload;
}

/** A result MESH Studio's own actions render in the window that asked. */
export async function studioResult(ownerId: string, text: string, payload: WithoutAccount<StudioPayload>) {
  const structuredContent = await withAccount(ownerId, payload);
  return { content: [{ type: "text" as const, text }], structuredContent: structuredContent as unknown as Record<string, unknown> };
}

/** Adds one entry to a window's conversation. The feed row's lock keeps entries in order when two land together. */
async function addEvent(ownerId: string, payload: StudioPayload, windowId?: string) {
  const only = windowId ? sql`and window_id = ${windowId}` : sql``;
  const { rows } = await db.execute<{ seq: number }>(sql`
    with f as (
      update studio_feed set seq = seq + 1, payload = ${JSON.stringify(payload)}::jsonb, updated_at = now()
      where user_id = ${ownerId} ${only} returning window_id, seq
    )
    insert into studio_events (window_id, seq, user_id, payload)
    select window_id, seq, ${ownerId}, ${JSON.stringify(payload)}::jsonb from f returning seq`);
  return rows[0] ? Number(rows[0].seq) : null;
}

/**
 * Opens a new MESH window (start_game, open_studio). It becomes the creator's one MESH window: the
 * conversation and every later MESH step show up in it, and any older window steps aside.
 */
export async function openStudio(ownerId: string, text: string, payload: WithoutAccount<StudioPayload>) {
  const p = await withAccount(ownerId, payload);
  const windowId = randomUUID();
  await db
    .insert(schema.studioFeed)
    .values({ userId: ownerId, windowId, seq: 0, payload: p })
    .onConflictDoUpdate({ target: schema.studioFeed.userId, set: { windowId, seq: 0, payload: p, updatedAt: new Date() } });
  const seq = (await addEvent(ownerId, p, windowId)) ?? 1;
  const structuredContent = { ...p, window: { id: windowId, seq } };
  return { content: [{ type: "text" as const, text }], structuredContent: structuredContent as unknown as Record<string, unknown> };
}

/** Adds a MESH step to the conversation in the creator's open window. Returns only text for the AI. */
export async function toStudio(ownerId: string, text: string, payload: WithoutAccount<StudioPayload>) {
  const seq = await addEvent(ownerId, await withAccount(ownerId, payload));
  const note = seq ? "" : " The MESH window isn't open in this chat yet: call open_studio (with the gameId) so the creator can see this.";
  return { content: [{ type: "text" as const, text: text + note }] };
}

/** Records what the creator said in the window, so it's still there after a reload. */
export async function creatorSaid(ownerId: string, windowId: string, said: { text: string; localId?: string; suggestions?: { taken: string[]; declined: string[] } }) {
  return addEvent(ownerId, await withAccount(ownerId, { view: "creator", ...said }), windowId);
}

/** Whether suggestions were already made in the open window: MESH makes them once, before building. */
export async function alreadySuggested(ownerId: string) {
  const { rows } = await db.execute(sql`
    select 1 from studio_events e join studio_feed f on f.window_id = e.window_id
    where f.user_id = ${ownerId} and e.payload->>'view' = 'questions' and jsonb_array_length(coalesce(e.payload->'nudges', '[]'::jsonb)) > 0 limit 1`);
  return rows.length > 0;
}

/** What's new in a window's conversation since an entry, or that a newer window took over. */
export async function studioPoll(ownerId: string, windowId: string, since: number) {
  const [row] = await db.select({ windowId: schema.studioFeed.windowId, seq: schema.studioFeed.seq }).from(schema.studioFeed).where(eq(schema.studioFeed.userId, ownerId));
  if (row && row.windowId !== windowId) return { status: "moved" as const };
  if (!row || row.seq <= since) return { status: "same" as const };
  const rows = await db
    .select({ seq: schema.studioEvents.seq, payload: schema.studioEvents.payload, createdAt: schema.studioEvents.createdAt })
    .from(schema.studioEvents)
    .where(and(eq(schema.studioEvents.windowId, windowId), eq(schema.studioEvents.userId, ownerId), gt(schema.studioEvents.seq, since)))
    .orderBy(asc(schema.studioEvents.seq))
    .limit(200);
  const events: ThreadEvent[] = rows.map((e) => ({ seq: e.seq, at: e.createdAt.toISOString(), payload: e.payload as StudioPayload }));
  return { status: "new" as const, events };
}
