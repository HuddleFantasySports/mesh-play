import { PLAYER_ID, standing } from "@/lib/plays";
import { CORS, json, preflight } from "@/lib/cors";
import { clientIp, connectionHash } from "@/lib/moderation-keys";
import { limitResponse } from "@/lib/ratelimit";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// How a score compares with today's other players: GET ?day=YYYY-MM-DD&score=34[&player=<id> to leave yourself out]
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const day = q.get("day") ?? "";
  const score = Number(q.get("score"));
  const player = q.get("player") ?? undefined;
  if (!DAY.test(day) || !Number.isInteger(score) || score < 0 || (player && !PLAYER_ID.test(player))) return json({ error: "bad request" }, { status: 400 });
  const limited = await limitResponse("readIp", connectionHash(clientIp(req.headers)), CORS);
  if (limited) return limited;
  return json(await standing(id, day, score, player), { cache: "public, max-age=30" });
}

export const OPTIONS = preflight;
