import { and, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { servedPuzzlesEnd, utcToday } from "./data";
import { APP_URL } from "./env";
import { mailReady, sendMail } from "./mail";
import { puzzleWarning } from "./puzzle-mail";
import { addDays, daysBetween, warningDue } from "./puzzles";

/** Games published before MESH tracked when puzzles end: work it out from their live data, once. */
async function fillMissingEnds() {
  const games = await db
    .select({ id: schema.games.id, publishedData: schema.games.publishedData })
    .from(schema.games)
    .where(and(eq(schema.games.status, "published"), isNull(schema.games.puzzlesEnd), sql`${schema.games.plan}->>'cadence' = 'daily'`))
    .limit(100);
  for (const g of games) {
    const end = await servedPuzzlesEnd(g.id, g.publishedData);
    if (end) await db.update(schema.games).set({ puzzlesEnd: end }).where(and(eq(schema.games.id, g.id), isNull(schema.games.puzzlesEnd)));
  }
}

/** Emails creators whose live daily games are running out: at 14 days left, then every day of the last week. */
export async function sendPuzzleWarnings() {
  await fillMissingEnds();
  const today = utcToday();
  const games = await db
    .select({ id: schema.games.id, title: schema.games.title, end: schema.games.puzzlesEnd, email: schema.user.email })
    .from(schema.games)
    .innerJoin(schema.user, eq(schema.user.id, schema.games.ownerId))
    .where(and(eq(schema.games.status, "published"), gte(schema.games.puzzlesEnd, today), lte(schema.games.puzzlesEnd, addDays(today, 14))));
  const result = { due: 0, sent: 0, failed: 0, emailSetUp: mailReady() };
  for (const g of games) {
    const end = g.end!;
    const before = await db.select({ daysLeft: schema.puzzleAlerts.daysLeft }).from(schema.puzzleAlerts).where(and(eq(schema.puzzleAlerts.gameId, g.id), eq(schema.puzzleAlerts.puzzlesEnd, end)));
    if (warningDue(end, today, before.map((b) => b.daysLeft)) === null) continue;
    result.due++;
    if (!result.emailSetUp) continue;
    const daysLeft = daysBetween(today, end);
    // Claim it first, so two runs at once can't both send.
    const claimed = await db.insert(schema.puzzleAlerts).values({ gameId: g.id, puzzlesEnd: end, daysLeft }).onConflictDoNothing().returning({ gameId: schema.puzzleAlerts.gameId });
    if (!claimed.length) continue;
    try {
      await sendMail({ to: g.email, ...puzzleWarning({ title: g.title, end, daysLeft, link: `${APP_URL}/studio/${g.id}#puzzles` }) });
      result.sent++;
    } catch (e) {
      console.error("puzzle warning failed", g.id, e);
      result.failed++;
      await db.delete(schema.puzzleAlerts).where(and(eq(schema.puzzleAlerts.gameId, g.id), eq(schema.puzzleAlerts.puzzlesEnd, end), eq(schema.puzzleAlerts.daysLeft, daysLeft)));
    }
  }
  return result;
}
