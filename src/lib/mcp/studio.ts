import { createHash, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { APP_URL } from "@/lib/env";
import { getAccount, gameUrls, ownedGame, pendingChanges } from "@/lib/games";
import { dataSummary } from "@/lib/data";
import { chosenDesign, designRounds } from "@/lib/design/designs";
import { STUDIO_CSS, STUDIO_JS } from "@/lib/studio/bundle.generated";
import type { GameDetail, StudioPayload } from "@/studio/types";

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

/**
 * Opens a new MESH Studio window (start_game, open_studio). It becomes the creator's one Studio
 * window: every later MESH step shows up in it, and any older window steps aside.
 */
export async function openStudio(ownerId: string, text: string, payload: WithoutAccount<StudioPayload>) {
  const p = await withAccount(ownerId, payload);
  const windowId = randomUUID();
  const [row] = await db
    .insert(schema.studioFeed)
    .values({ userId: ownerId, windowId, seq: 1, payload: p })
    .onConflictDoUpdate({ target: schema.studioFeed.userId, set: { windowId, seq: sql`${schema.studioFeed.seq} + 1`, payload: p, updatedAt: new Date() } })
    .returning({ seq: schema.studioFeed.seq });
  const structuredContent = { ...p, window: { id: windowId, seq: row.seq } };
  return { content: [{ type: "text" as const, text }], structuredContent: structuredContent as unknown as Record<string, unknown> };
}

/** Shows a MESH step in the creator's open Studio window instead of opening another one. Returns only text for the AI. */
export async function toStudio(ownerId: string, text: string, payload: WithoutAccount<StudioPayload>) {
  const p = await withAccount(ownerId, payload);
  const [row] = await db
    .update(schema.studioFeed)
    .set({ seq: sql`${schema.studioFeed.seq} + 1`, payload: p, updatedAt: new Date() })
    .where(eq(schema.studioFeed.userId, ownerId))
    .returning({ seq: schema.studioFeed.seq });
  const note = row ? "" : " MESH Studio isn't open in this chat yet: call open_studio (with the gameId) so the creator can see this.";
  return { content: [{ type: "text" as const, text: text + note }] };
}

/** What a Studio window should show next: a newer step, nothing new, or that a newer window took over. */
export async function studioPoll(ownerId: string, windowId: string, since: number) {
  const [row] = await db.select().from(schema.studioFeed).where(eq(schema.studioFeed.userId, ownerId));
  if (!row) return { status: "same" as const };
  if (row.windowId !== windowId) return { status: "moved" as const };
  if (row.seq <= since) return { status: "same" as const };
  return { status: "new" as const, seq: row.seq, payload: row.payload as StudioPayload };
}
