import { loadPlayable } from "@/lib/games";
import { gameDocument } from "@/lib/frame";
import { CORS, preflight } from "@/lib/cors";

// The latest draft of a game, kit included, for MESH Studio to run inside the AI app.
// Same access as the preview link: anyone with the game id.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await loadPlayable({ id });
  if (!found) return new Response("Game not found", { status: 404, headers: CORS });
  return new Response(gameDocument(found.html, { id: found.game.id, stage: "preview", version: found.version }), {
    headers: { ...CORS, "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-mesh-version": String(found.version), "access-control-expose-headers": "x-mesh-version" },
  });
}

export const OPTIONS = preflight;
