import { and, desc, eq, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { checkHandle, cleanBio } from "./handle";
import { GameError } from "./errors";
import { lastLiveDay } from "./puzzles";
import { utcToday } from "./data";

export type Profile = { handle: string; bio: string };

export async function getProfile(userId: string): Promise<Profile | null> {
  const [p] = await db.select({ handle: schema.creatorProfiles.handle, bio: schema.creatorProfiles.bio }).from(schema.creatorProfiles).where(eq(schema.creatorProfiles.userId, userId));
  return p ?? null;
}

/** Sets a creator's public handle and bio. A handle someone else has is refused. */
export async function saveProfile(userId: string, input: { handle: string; bio: string }): Promise<Profile> {
  const checked = checkHandle(input.handle);
  if ("error" in checked) throw new GameError(checked.error);
  const bio = cleanBio(input.bio);
  const [taken] = await db
    .select({ userId: schema.creatorProfiles.userId })
    .from(schema.creatorProfiles)
    .where(and(eq(schema.creatorProfiles.handle, checked.handle), ne(schema.creatorProfiles.userId, userId)));
  if (taken) throw new GameError(`@${checked.handle} is taken. Try another.`);
  try {
    await db
      .insert(schema.creatorProfiles)
      .values({ userId, handle: checked.handle, bio })
      .onConflictDoUpdate({ target: schema.creatorProfiles.userId, set: { handle: checked.handle, bio, updatedAt: new Date() } });
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") throw new GameError(`@${checked.handle} is taken. Try another.`);
    throw e;
  }
  return { handle: checked.handle, bio };
}

/** Takes the creator's name off their games and profile page. */
export async function clearProfile(userId: string) {
  await db.delete(schema.creatorProfiles).where(eq(schema.creatorProfiles.userId, userId));
}

/** Handles for a set of creators (only those who picked one). */
export async function handlesFor(userIds: string[]): Promise<Map<string, string>> {
  if (!userIds.length) return new Map();
  const rows = await db.select({ userId: schema.creatorProfiles.userId, handle: schema.creatorProfiles.handle }).from(schema.creatorProfiles).where(inArray(schema.creatorProfiles.userId, [...new Set(userIds)]));
  return new Map(rows.map((r) => [r.userId, r.handle]));
}

/** A public creator page: their profile and live games, most played first. */
export async function creatorPage(handle: string) {
  const [p] = await db.select().from(schema.creatorProfiles).where(eq(schema.creatorProfiles.handle, handle.toLowerCase()));
  if (!p) return null;
  const [banned] = await db.select({ userId: schema.accountBans.userId }).from(schema.accountBans).where(eq(schema.accountBans.userId, p.userId));
  if (banned) return null;
  const games = await db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, description: schema.games.description, plays: schema.games.plays, plan: schema.games.plan })
    .from(schema.games)
    .where(and(eq(schema.games.ownerId, p.userId), eq(schema.games.status, "published"), or(isNull(schema.games.puzzlesEnd), gte(schema.games.puzzlesEnd, lastLiveDay(utcToday())))))
    .orderBy(desc(schema.games.plays))
    .limit(60);
  return {
    handle: p.handle,
    bio: p.bio,
    since: p.createdAt.toISOString(),
    games: games.map((g) => ({ id: g.id, slug: g.slug, title: g.title, description: g.description, plays: g.plays, cadence: g.plan?.cadence ?? null, playersToday: 0 })),
    totalPlays: games.reduce((a, g) => a + g.plays, 0),
  };
}

/** Creators with a handle and at least one live game, by players this past week. */
export async function topCreators(limit = 8) {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { rows } = await db.execute<{ handle: string; bio: string; games: number; players: number }>(sql`
    select c.handle, c.bio, count(distinct g.id)::int as games, coalesce(sum(p.players), 0)::int as players
    from creator_profiles c
    join games g on g.owner_id = c.user_id and g.status = 'published' and (g.puzzles_end is null or g.puzzles_end >= ${lastLiveDay(utcToday())})
    left join (
      select game_id, count(distinct player_id) as players from plays where stage = 'live' and counted and created_at >= ${since} group by game_id
    ) p on p.game_id = g.id
    group by c.handle, c.bio
    order by players desc, games desc, c.handle
    limit ${limit}`);
  return rows.map((r) => ({ handle: r.handle, bio: r.bio, games: Number(r.games), players: Number(r.players) }));
}
