import { eq, inArray } from "drizzle-orm";
import { db, schema } from "./db";
import { checkBirth, MIN_CREATOR_AGE, PAYOUT_AGE, ageFrom } from "./age";
import { GameError } from "./errors";

/** The creator's recorded age, or null if they haven't been asked yet (accounts from before the question, or Google sign-ups). */
export async function creatorAge(userId: string) {
  const [a] = await db.select().from(schema.creatorAges).where(eq(schema.creatorAges.userId, userId));
  return a ? ageFrom(a.birthYear, a.birthMonth) : null;
}

export async function hasAge(userId: string) {
  return (await creatorAge(userId)) !== null;
}

/** Whether the creator is old enough for payouts (for the creator program). */
export async function canGetPayouts(userId: string) {
  const age = await creatorAge(userId);
  return age !== null && age >= PAYOUT_AGE;
}

/** New games need the age question answered first (accounts that skipped it, like Google sign-ups, get pointed to it). */
export async function requireAge(userId: string, appUrl: string) {
  if (!(await hasAge(userId))) throw new GameError(`Before making a new game, the creator needs to confirm their age on MESH (it takes a second): ${appUrl}/age`);
}

/**
 * Records a signed-in creator's birth month and year. Under the minimum age, the account and
 * everything in it is deleted, as the children's privacy rule requires.
 */
export async function recordAge(userId: string, year: unknown, month: unknown): Promise<"ok" | "under" | { error: string }> {
  const c = checkBirth(year, month);
  if (!c.ok) return { error: c.error };
  if (c.age < MIN_CREATOR_AGE) {
    await deleteAccount(userId);
    return "under";
  }
  await db
    .insert(schema.creatorAges)
    .values({ userId, birthYear: Number(year), birthMonth: Number(month) })
    .onConflictDoNothing();
  return "ok";
}

/** Deletes an account and all it made: games, their versions, data, covers and plays, its profile, then the account itself. */
export async function deleteAccount(userId: string) {
  const games = await db.select({ id: schema.games.id }).from(schema.games).where(eq(schema.games.ownerId, userId));
  const ids = games.map((g) => g.id);
  if (ids.length) {
    await db.delete(schema.plays).where(inArray(schema.plays.gameId, ids));
    await db.delete(schema.gameData).where(inArray(schema.gameData.gameId, ids));
    await db.delete(schema.gameVersions).where(inArray(schema.gameVersions.gameId, ids));
    await db.delete(schema.gameCovers).where(inArray(schema.gameCovers.gameId, ids));
    await db.delete(schema.games).where(inArray(schema.games.id, ids));
  }
  await db.delete(schema.creatorProfiles).where(eq(schema.creatorProfiles.userId, userId));
  await db.delete(schema.studioFeed).where(eq(schema.studioFeed.userId, userId));
  // Sessions, sign-in methods and AI app tokens go with the account.
  await db.delete(schema.user).where(eq(schema.user.id, userId));
}
