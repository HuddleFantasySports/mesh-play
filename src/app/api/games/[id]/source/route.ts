import { loadPlayable } from "@/lib/games";
import { gameDocument } from "@/lib/frame";
import { CORS, preflight } from "@/lib/cors";

// The latest draft of a game, kit included, for MESH Studio to run inside the AI app.
// Needs the game's preview key (?key=), like the preview link. Sent as plain text with a
// sandbox policy, so opening this address in a browser never runs the game on MESH's own origin.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const found = key ? await loadPlayable({ id, previewKey: key }) : null;
  if (!found) return new Response("Game not found", { status: 404, headers: CORS });
  return new Response(gameDocument(found.html, { id: found.game.id, stage: "preview", version: found.version, key: found.game.previewKey }), {
    headers: {
      ...CORS,
      "content-type": "text/plain; charset=utf-8",
      "content-security-policy": "sandbox; default-src 'none'",
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
      "x-mesh-version": String(found.version),
      "access-control-expose-headers": "x-mesh-version",
    },
  });
}

export const OPTIONS = preflight;
