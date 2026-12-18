import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { issueTicket } from "@/lib/fairplay";
import { clientIp, connectionHash } from "@/lib/moderation-keys";
import { PLAYER_ID } from "@/lib/plays";
import { limitResponse } from "@/lib/ratelimit";

const body = z.object({ playerId: z.string().regex(PLAYER_ID) });
const noStore = { "cache-control": "no-store" };

// The game page asks for a ticket as each round of a live game loads; the play it sends at the end carries it.
// Same site only (no CORS): tickets are for MESH's own game pages.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400, headers: noStore });
  const limited = await limitResponse("ticketIp", connectionHash(clientIp(req.headers)), noStore);
  if (limited) return limited;
  const [g] = await db.select({ status: schema.games.status }).from(schema.games).where(eq(schema.games.id, id));
  if (!g || g.status !== "published") return Response.json({ error: "Game not found" }, { status: 404, headers: noStore });
  return Response.json({ ticket: issueTicket(id, parsed.data.playerId) }, { headers: noStore });
}
