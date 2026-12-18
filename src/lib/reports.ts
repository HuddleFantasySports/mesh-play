import { and, count, eq, gte, or } from "drizzle-orm";
import { db, schema } from "./db";
import { checkAutoHide } from "./admin";
import { newId } from "./games";
import { REPORT_LIMITS, REPORT_REASONS, type ReportReason } from "./moderation";

/** A report that can't be taken, with the status and message for the player. */
export class ReportError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export type ReportInput = { reason: ReportReason; details?: string; playerId?: string };

/**
 * A player reporting a live game. Each connection can report a game once a day (repeats are
 * accepted quietly and not stored again) and send a limited number of reports in total. Enough
 * different people reporting something severe hides the game until MESH reviews it.
 */
export async function fileReport(gameId: string, ipHash: string, input: ReportInput) {
  const [g] = await db.select({ id: schema.games.id, status: schema.games.status }).from(schema.games).where(eq(schema.games.id, gameId));
  // Already hidden or never live: nothing for a player to report, and nothing to say about it.
  if (!g || g.status !== "published") throw new ReportError("This game isn't live, so there's nothing to report.", 404);

  const since = new Date(Date.now() - REPORT_LIMITS.autoHideWindowMs);
  const [{ sent }] = await db.select({ sent: count() }).from(schema.reports).where(and(eq(schema.reports.ipHash, ipHash), gte(schema.reports.createdAt, since)));
  if (sent >= REPORT_LIMITS.perConnectionPerDay) throw new ReportError("You've sent a lot of reports today. Try again tomorrow, or contact the MESH team directly.", 429);

  const who = input.playerId ? or(eq(schema.reports.ipHash, ipHash), eq(schema.reports.playerId, input.playerId)) : eq(schema.reports.ipHash, ipHash);
  const [already] = await db
    .select({ id: schema.reports.id })
    .from(schema.reports)
    .where(and(eq(schema.reports.gameId, g.id), eq(schema.reports.status, "open"), gte(schema.reports.createdAt, since), who))
    .limit(1);
  if (already) return { ok: true as const, repeat: true };

  await db.insert(schema.reports).values({
    id: newId(),
    gameId: g.id,
    reason: input.reason,
    details: (input.details ?? "").trim().slice(0, REPORT_LIMITS.detailsMax),
    playerId: input.playerId ?? null,
    ipHash,
  });
  if (REPORT_REASONS[input.reason].severe) await checkAutoHide(g.id);
  return { ok: true as const, repeat: false };
}
