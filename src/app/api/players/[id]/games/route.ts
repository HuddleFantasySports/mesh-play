import { PLAYER_ID, playerGames } from "@/lib/plays";
import { json, preflight } from "@/lib/cors";

// Every game a player has played on MESH, with their record in each and across MESH.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!PLAYER_ID.test(id)) return json({ error: "bad request" }, { status: 400 });
  const today = new URL(req.url).searchParams.get("today");
  return json(await playerGames(id, today && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : undefined));
}

export const OPTIONS = preflight;
