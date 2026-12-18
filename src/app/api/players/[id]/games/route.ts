import { PLAYER_ID, playerGames } from "@/lib/plays";
import { CORS, json, preflight } from "@/lib/cors";
import { clientIp, connectionHash } from "@/lib/moderation-keys";
import { limitResponse } from "@/lib/ratelimit";

// Every game a player has played on MESH, with their record in each and across MESH.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!PLAYER_ID.test(id)) return json({ error: "bad request" }, { status: 400 });
  const limited = await limitResponse("readIp", connectionHash(clientIp(req.headers)), CORS);
  if (limited) return limited;
  const today = new URL(req.url).searchParams.get("today");
  return json(await playerGames(id, today && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : undefined));
}

export const OPTIONS = preflight;
