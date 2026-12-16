import { createHash } from "node:crypto";
import { APP_URL } from "@/lib/env";
import { getAccount, gameUrls, ownedGame, pendingChanges } from "@/lib/games";
import { dataSummary } from "@/lib/data";
import { STUDIO_CSS, STUDIO_JS } from "@/lib/studio/bundle.generated";
import type { GameDetail, StudioPayload } from "@/studio/types";

/** MESH Studio's ui:// address. It changes with every build so AI apps never show a stale Studio. */
export const STUDIO_URI = `ui://mesh/studio/${createHash("sha256").update(STUDIO_JS + STUDIO_CSS).digest("hex").slice(0, 12)}`;

const FONTS = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap";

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
    previewKey: g.previewKey,
    plays: g.plays,
    changes: await pendingChanges(g),
    data: await dataSummary(g.id, g.publishedData, g.status === "published"),
    ...gameUrls(g),
  };
}

type WithoutAccount<T> = T extends unknown ? Omit<T, "account"> : never;

/** A tool result that MESH Studio renders, with a short text for the AI. */
export async function studioResult(ownerId: string, text: string, payload: WithoutAccount<StudioPayload>) {
  const a = await getAccount(ownerId);
  const structuredContent = { ...payload, account: { name: a.name, email: a.email } } as StudioPayload;
  return { content: [{ type: "text" as const, text }], structuredContent: structuredContent as unknown as Record<string, unknown> };
}
