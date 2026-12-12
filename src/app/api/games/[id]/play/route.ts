import { z } from "zod";
import { recordPlay } from "@/lib/games";

const body = z.object({ score: z.number().int().min(0).max(1_000_000).optional(), maxScore: z.number().int().min(0).max(1_000_000).optional() });

// Called by the play page (not the game) when a round finishes.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  await recordPlay(id, parsed.data.score, parsed.data.maxScore);
  return Response.json({ ok: true });
}
