import { lt, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { GameError } from "./errors";
import { RATE_LIMITS, type LimitName, retryAfter, windowEnd, windowKey } from "./limits";

export class RateLimited extends Error {
  constructor(message: string, readonly retryAfter: number) { super(message); }
}

/**
 * Counts one hit against a limit and says whether it's allowed. If the database can't be reached
 * the hit is allowed: a limit should never be the reason MESH is down.
 */
export async function hit(name: LimitName, who: string) {
  const rule = RATE_LIMITS[name];
  const now = Date.now();
  try {
    const [row] = await db
      .insert(schema.rateLimits)
      .values({ key: windowKey(name, who, rule.windowSec, now), count: 1, expiresAt: windowEnd(rule.windowSec, now) })
      .onConflictDoUpdate({ target: schema.rateLimits.key, set: { count: sql`${schema.rateLimits.count} + 1` } })
      .returning({ count: schema.rateLimits.count });
    // Now and then, clear out windows that have ended.
    if (Math.random() < 0.005) await db.delete(schema.rateLimits).where(lt(schema.rateLimits.expiresAt, new Date(now))).catch(() => {});
    return { ok: (row?.count ?? 1) <= rule.limit, retryAfter: retryAfter(rule.windowSec, now), message: rule.message };
  } catch (e) {
    console.error("rate limit check failed", e);
    return { ok: true, retryAfter: 0, message: rule.message };
  }
}

/** For creators' actions: throws a GameError the creator (and their AI) can read. */
export async function limitCreator(name: LimitName, userId: string) {
  const r = await hit(name, userId);
  if (!r.ok) throw new GameError(r.message);
}

/** For routes: a 429 to send back, or null if the request can go ahead. */
export async function limitResponse(name: LimitName, who: string, headers: Record<string, string> = {}) {
  const r = await hit(name, who);
  if (r.ok) return null;
  return Response.json({ error: r.message }, { status: 429, headers: { ...headers, "retry-after": String(r.retryAfter), "cache-control": "no-store" } });
}
