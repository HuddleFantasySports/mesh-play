import { z } from "zod";
import { historyFor, PLAYER_ID, recordPlay } from "@/lib/plays";
import { CORS, json, preflight } from "@/lib/cors";
import { clientIp, connectionHash } from "@/lib/moderation-keys";
import { limitResponse } from "@/lib/ratelimit";
import { auth } from "@/lib/auth";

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
  ticket: z.string().max(200).optional(),
});

// Called by the page around a game (the play page or MESH Studio) when a round finishes.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: "bad request" }, { status: 400 });
  const p = parsed.data;
  const ip = connectionHash(clientIp(req.headers));
  const limited = (await limitResponse("playIp", ip, CORS)) ?? (p.playerId ? await limitResponse("playPlayer", `${id}:${p.playerId}`, CORS) : null);
  if (limited) return limited;
  const detail = p.detail !== undefined && JSON.stringify(p.detail).length <= 4000 ? p.detail : undefined;
  // A signed-in creator's plays of their own game don't count, so check who's playing when there's a session.
  const cookie = req.headers.get("cookie") ?? "";
  const userId = p.stage === "live" && cookie.includes("better-auth.session_token")
    ? ((await auth.api.getSession({ headers: req.headers }).catch(() => null))?.user.id ?? null)
    : null;
  const ok = await recordPlay(id, { ...p, detail }, { ipHash: ip, userId });
  return json({ ok }, { status: ok ? 200 : 404 });
}

// One player's history in this game: GET ?player=<id>&stage=live|preview&today=YYYY-MM-DD (preview also needs &key=)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const player = q.get("player") ?? "";
  if (!PLAYER_ID.test(player)) return json({ error: "bad request" }, { status: 400 });
  const limited = await limitResponse("readIp", connectionHash(clientIp(req.headers)), CORS);
  if (limited) return limited;
  const today = DAY.test(q.get("today") ?? "") ? q.get("today")! : undefined;
  const history = await historyFor(id, player, q.get("stage") === "preview" ? "preview" : "live", today, q.get("key") ?? undefined);
  return history ? json(history) : json({ error: "Game not found" }, { status: 404 });
}

export const OPTIONS = preflight;
