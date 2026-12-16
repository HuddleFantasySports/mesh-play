import { z } from "zod";
import { historyFor, PLAYER_ID, recordPlay } from "@/lib/plays";
import { json, preflight } from "@/lib/cors";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const body = z.object({
  playerId: z.string().regex(PLAYER_ID).optional(),
  stage: z.enum(["live", "preview"]).default("live"),
  key: z.string().max(64).optional(),
  gameVersion: z.number().int().min(1).max(100_000).optional(),
  day: z.string().regex(DAY).optional(),
  score: z.number().int().min(0).max(1_000_000).optional(),
  maxScore: z.number().int().min(0).max(1_000_000).optional(),
  summary: z.string().max(280).optional(),
  durationMs: z.number().int().min(0).max(86_400_000).optional(),
  detail: z.unknown().optional(),
});

// Called by the page around a game (the play page or MESH Studio) when a round finishes.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: "bad request" }, { status: 400 });
  const p = parsed.data;
  const detail = p.detail !== undefined && JSON.stringify(p.detail).length <= 4000 ? p.detail : undefined;
  const ok = await recordPlay(id, { ...p, detail });
  return json({ ok }, { status: ok ? 200 : 404 });
}

// One player's history in this game: GET ?player=<id>&stage=live|preview&today=YYYY-MM-DD (preview also needs &key=)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const player = q.get("player") ?? "";
  if (!PLAYER_ID.test(player)) return json({ error: "bad request" }, { status: 400 });
  const today = DAY.test(q.get("today") ?? "") ? q.get("today")! : undefined;
  const history = await historyFor(id, player, q.get("stage") === "preview" ? "preview" : "live", today, q.get("key") ?? undefined);
  return history ? json(history) : json({ error: "Game not found" }, { status: 404 });
}

export const OPTIONS = preflight;
