import { loadPlayable } from "@/lib/games";
import { gameFrameResponse } from "@/lib/frame";

// Draft previews are unlisted: anyone with the preview link (its secret key) can play the latest version.
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const found = await loadPlayable({ previewKey: key });
  if (!found) return new Response("Game not found", { status: 404 });
  return gameFrameResponse(found.html, { cache: false, config: { id: found.game.id, stage: "preview", version: found.version, key: found.game.previewKey } });
}
