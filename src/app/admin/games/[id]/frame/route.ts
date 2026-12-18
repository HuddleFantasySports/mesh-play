import { isAdmin, loadForReview } from "@/lib/admin";
import { gameFrameResponse } from "@/lib/frame";
import { reviewKey } from "@/lib/moderation-keys";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// The game as an admin reviews it, whatever its status. Its data comes through the review key, and plays don't count.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await currentUser();
  if (!isAdmin(u?.id)) return new Response("Not found", { status: 404 });
  const found = await loadForReview(id);
  if (!found) return new Response("This game has no code yet.", { status: 404 });
  return gameFrameResponse(found.html, { cache: false, config: { id: found.game.id, stage: "preview", version: found.version, key: reviewKey(found.game.id) } });
}
