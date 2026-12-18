import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { db, schema } from "./db";
import { gameStats, overallRecord, playerHistory } from "./stats";
import { beatPercent } from "./rank";
import { GameError } from "./errors";
import { takenDownMessage } from "./moderation";
import { utcToday } from "./data";

const newId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);
export const PLAYER_ID = /^[a-zA-Z0-9_-]{8,64}$/;

export type PlayInput = {
  playerId?: string;
  stage: "live" | "preview";
  /** The game's preview key; test plays are only accepted with it. */
  key?: string;
  gameVersion?: number;
  day?: string;
  score?: number;
  maxScore?: number;
  summary?: string;
  durationMs?: number;
  detail?: unknown;
};

export async function recordPlay(gameId: string, p: PlayInput) {
  const [g] = await db.select({ id: schema.games.id, status: schema.games.status, previewKey: schema.games.previewKey }).from(schema.games).where(eq(schema.games.id, gameId));
  if (!g || g.status === "removed") return false;
  if (p.stage === "live" && g.status !== "published") return false;
  if (p.stage === "preview" && p.key !== g.previewKey) return false;
  await db.insert(schema.plays).values({
    id: newId(),
    gameId,
    playerId: p.playerId ?? null,
    stage: p.stage,
    gameVersion: p.gameVersion ?? null,
    day: p.day ?? null,
    score: p.score ?? null,
    maxScore: p.maxScore ?? null,
    summary: p.summary ?? null,
    durationMs: p.durationMs ?? null,
    detail: p.detail ?? null,
  });
  if (p.stage === "live") await db.update(schema.games).set({ plays: sql`${schema.games.plays} + 1` }).where(eq(schema.games.id, gameId));
  return true;
}

const playCols = { day: schema.plays.day, score: schema.plays.score, maxScore: schema.plays.maxScore, summary: schema.plays.summary, createdAt: schema.plays.createdAt, playerId: schema.plays.playerId };

/** One player's history in one game (what MESH.history() returns). Test-play history needs the preview key. */
export async function historyFor(gameId: string, playerId: string, stage: "live" | "preview", today = utcToday(), key?: string) {
  if (stage === "preview") {
    const [g] = await db.select({ previewKey: schema.games.previewKey }).from(schema.games).where(eq(schema.games.id, gameId));
    if (!g || key !== g.previewKey) return null;
  }
  const rows = await db
    .select(playCols)
    .from(schema.plays)
    .where(and(eq(schema.plays.gameId, gameId), eq(schema.plays.playerId, playerId), eq(schema.plays.stage, stage)))
    .orderBy(desc(schema.plays.createdAt))
    .limit(400);
  return playerHistory(rows, today);
}

/** Every game a player has played, with their record in each, plus their record across MESH (the player's "Your games"). */
export async function playerGames(playerId: string, today = utcToday()) {
  const rows = await db
    .select({ ...playCols, gameId: schema.plays.gameId })
    .from(schema.plays)
    .where(and(eq(schema.plays.playerId, playerId), eq(schema.plays.stage, "live")))
    .orderBy(desc(schema.plays.createdAt))
    .limit(2000);
  const ids = [...new Set(rows.map((r) => r.gameId))];
  if (!ids.length) return { games: [], overall: overallRecord([], today) };
  const games = await db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, status: schema.games.status, cover: schema.games.cover })
    .from(schema.games)
    .where(inArray(schema.games.id, ids));
  const live = new Set(games.filter((g) => g.status === "published").map((g) => g.id));
  const list = ids
    .map((id) => {
      const g = games.find((x) => x.id === id);
      if (!g || !live.has(id)) return null;
      const h = playerHistory(rows.filter((r) => r.gameId === id), today);
      const t = h.plays.find((p) => p.day === today);
      return {
        id: g.id, slug: g.slug, title: g.title, cover: g.cover ?? null, played: h.played, best: h.best, average: h.average, streak: h.streak, lastPlayed: h.plays[0]?.at ?? null,
        today: t ? { score: t.score, maxScore: t.maxScore, summary: t.summary } : null,
        days: [...new Set(h.plays.map((p) => p.day))].slice(0, 30),
        recent: h.plays.slice(0, 7),
      };
    })
    .filter((x) => x !== null);
  return { games: list, overall: overallRecord(rows.filter((r) => live.has(r.gameId)), today) };
}

/**
 * Where a score stands among today's other players of a live game: each player counts once, with their best score today.
 * Higher scores rank higher, as everywhere on MESH.
 */
export async function standing(gameId: string, day: string, score: number, playerId?: string) {
  const since = new Date(Date.now() - 3 * 864e5); // a local day is never more than ~2 days from now in any time zone
  const { rows } = await db.execute<{ others: number; below: number }>(sql`
    select count(*)::int as others, count(*) filter (where best < ${score})::int as below
    from (
      select player_id, max(score) as best from plays
      where game_id = ${gameId} and stage = 'live' and day = ${day} and created_at >= ${since.toISOString()}
        and player_id is not null and score is not null ${playerId ? sql`and player_id <> ${playerId}` : sql``}
      group by player_id
    ) t`);
  const others = Number(rows[0]?.others ?? 0);
  return { others, beat: beatPercent(others, Number(rows[0]?.below ?? 0)) };
}

/** A game's numbers for its creator (live plays only; test plays are counted apart). */
export async function statsFor(ownerId: string, gameId: string, today = utcToday()) {
  const [g] = await db.select().from(schema.games).where(and(eq(schema.games.id, gameId), eq(schema.games.ownerId, ownerId)));
  if (!g) throw new GameError("No game with that id belongs to you.");
  if (g.status === "removed") throw new GameError(takenDownMessage(g));
  const since = new Date(Date.now() - 90 * 864e5);
  const rows = await db
    .select(playCols)
    .from(schema.plays)
    .where(and(eq(schema.plays.gameId, g.id), eq(schema.plays.stage, "live"), gte(schema.plays.createdAt, since)))
    .orderBy(desc(schema.plays.createdAt))
    .limit(20000);
  const [{ previews }] = await db
    .select({ previews: sql<number>`count(*)::int` })
    .from(schema.plays)
    .where(and(eq(schema.plays.gameId, g.id), eq(schema.plays.stage, "preview")));
  const recent = rows.slice(0, 8).map((r) => ({ day: r.day, score: r.score, maxScore: r.maxScore, summary: r.summary, at: r.createdAt.toISOString() }));
  return { gameId: g.id, title: g.title, allTimePlays: g.plays, last90Days: gameStats(rows, today), testPlays: previews, recent };
}
