import { loadPlayable } from "@/lib/games";
import { gameFrameResponse } from "@/lib/frame";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await loadPlayable({ slug });
  if (!found) return new Response("Game not found", { status: 404 });
  return gameFrameResponse(found.html, { cache: true, config: { id: found.game.id, stage: "live", version: found.version, data: found.game.publishedData } });
}
