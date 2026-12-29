import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { db, schema } from "./db";
import type { GamePlan } from "./db/schema";
import { APP_URL, LIMITS } from "./env";
import { checkGame, failures, type Check } from "./checks";
import { bankIssues, latestData, newestPuzzlesEnd, utcToday } from "./data";
import { takenName } from "./names";
import { puzzleState } from "./puzzles";
import { RIGHTS, RIGHTS_NEEDED } from "./rights";
import { GameError } from "./errors";
import { applyEdits, type Edit } from "./edits";
import { limitCreator } from "./ratelimit";
import { requireAge } from "./ages";
import { takenDownMessage } from "./moderation";

export { GameError };

export const newId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);
const slugSuffix = customAlphabet("0123456789abcdefghijkmnpqrstuvwxyz", 5);
/** The secret in a game's preview link. */
export const newPreviewKey = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 32);

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "game";

// The preview link carries the game's secret preview key, not its id: the id is public on every live game.
export const gameUrls = (g: { id: string; slug: string; previewKey: string }) => ({
  play: `${APP_URL}/g/${g.slug}`,
  preview: `${APP_URL}/preview/${g.previewKey}`,
});

/** The MESH account a connection is signed in to, with a count of its games. */
export async function getAccount(userId: string) {
  const [u] = await db.select({ name: schema.user.name, email: schema.user.email }).from(schema.user).where(eq(schema.user.id, userId));
  if (!u) throw new GameError("This connection isn't linked to a MESH account any more. Disconnect MESH in your AI app and connect again.");
  const [counts] = await db
    .select({
      drafts: sql<number>`count(*) filter (where ${schema.games.status} = 'draft')::int`,
      published: sql<number>`count(*) filter (where ${schema.games.status} = 'published')::int`,
    })
    .from(schema.games)
    .where(eq(schema.games.ownerId, userId));
  return { name: u.name, email: u.email, drafts: counts?.drafts ?? 0, published: counts?.published ?? 0 };
}

/** One of the creator's games, including one MESH took down (null if it isn't theirs). For showing, not changing. */
export async function ownGameAnyState(ownerId: string, gameId: string) {
  const [g] = await db.select().from(schema.games).where(and(eq(schema.games.id, gameId), eq(schema.games.ownerId, ownerId)));
  return g ?? null;
}

export async function ownedGame(ownerId: string, gameId: string) {
  const [g] = await db.select().from(schema.games).where(and(eq(schema.games.id, gameId), eq(schema.games.ownerId, ownerId)));
  if (!g) throw new GameError("No game with that id belongs to you.");
  if (g.status === "removed") throw new GameError(takenDownMessage(g));
  return g;
}

/** A title can't be another game's exact name. */
function checkTitle(title: string | undefined) {
  const taken = title && takenName(title);
  if (taken) throw new GameError(`${taken} is already the name of another game, so this one needs its own. The idea can stay the same: suggest a couple of names to the creator, or pick one that fits.`);
}

async function checkDailyLimit(ownerId: string) {
  await requireAge(ownerId, APP_URL);
  const since = new Date(Date.now() - 864e5);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.games)
    .where(and(eq(schema.games.ownerId, ownerId), gte(schema.games.createdAt, since)));
  if (count >= LIMITS.maxDraftsPerUserPerDay) throw new GameError("Daily limit for new games reached. Update an existing game instead.");
}

/** Start a game from an agreed plan, before any code exists (version 0), or update an existing game's plan. */
export async function planGame(ownerId: string, input: { gameId?: string; title: string; description: string; plan: GamePlan }) {
  checkTitle(input.title);
  if (input.gameId) {
    const g = await ownedGame(ownerId, input.gameId);
    await db.update(schema.games).set({ title: input.title, description: input.description, plan: input.plan, updatedAt: new Date() }).where(eq(schema.games.id, g.id));
    return { id: g.id, slug: g.slug, ...gameUrls(g) };
  }
  await checkDailyLimit(ownerId);
  const gameId = newId();
  const slug = `${slugify(input.title)}-${slugSuffix()}`;
  const previewKey = newPreviewKey();
  await db.insert(schema.games).values({ id: gameId, slug, ownerId, previewKey, title: input.title, description: input.description, plan: input.plan, currentVersion: 0 });
  return { id: gameId, slug, ...gameUrls({ id: gameId, slug, previewKey }) };
}

async function runChecks(gameId: string | null, html: string, cadence?: GamePlan["cadence"]) {
  const datasets = gameId ? Object.keys(await latestData(gameId)) : [];
  const checks = checkGame(html, { datasets, cadence });
  if (gameId) {
    const issues = await bankIssues(gameId);
    checks.push(...issues.map((i, n) => ({ id: `answers-${n}`, label: "Questions and answers fit together", level: i.level, detail: i.text })));
  }
  const failed = failures(checks);
  if (failed.length) throw new GameError(failed.map((c) => c.detail ?? c.label).join("\n"), checks);
  return checks;
}

/** Save a game's first code: a brand-new game, or a planned one (gameId). */
export async function createGame(ownerId: string, input: { gameId?: string; title: string; description?: string; html: string }) {
  if (input.gameId) {
    const g = await ownedGame(ownerId, input.gameId);
    return updateGame(ownerId, { gameId: g.id, html: input.html, title: input.title, description: input.description, note: g.currentVersion ? "" : "first build" });
  }
  checkTitle(input.title);
  await limitCreator("saveCode", ownerId);
  const checks = await runChecks(null, input.html);
  await checkDailyLimit(ownerId);
  const gameId = newId();
  const slug = `${slugify(input.title)}-${slugSuffix()}`;
  const previewKey = newPreviewKey();
  await db.insert(schema.games).values({ id: gameId, slug, ownerId, previewKey, title: input.title, description: input.description ?? "" });
  await db.insert(schema.gameVersions).values({ id: newId(), gameId, version: 1, html: input.html, note: "first build" });
  return { id: gameId, slug, title: input.title, version: 1, status: "draft" as const, checks, ...gameUrls({ id: gameId, slug, previewKey }) };
}

export async function updateGame(ownerId: string, input: { gameId: string; html?: string; edits?: Edit[]; title?: string; description?: string; note?: string }) {
  const g = await ownedGame(ownerId, input.gameId);
  let html = input.html;
  if (input.edits?.length) {
    if (html) throw new GameError("Send either edits or html, not both.");
    const [now] = await db.select({ html: schema.gameVersions.html }).from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, g.currentVersion)));
    if (!now) throw new GameError("This game hasn't been built yet. Build it with create_game first.");
    try { html = applyEdits(now.html, input.edits); } catch (e) { throw new GameError((e as Error).message); }
    if (html === now.html) throw new GameError("Those edits change nothing, so nothing was saved.");
  }
  if (input.title !== g.title) checkTitle(input.title);
  let version = g.currentVersion;
  let checks: Check[] | undefined;
  if (html) {
    await limitCreator("saveCode", ownerId);
    checks = await runChecks(g.id, html, g.plan?.cadence);
    version += 1;
    await db.insert(schema.gameVersions).values({ id: newId(), gameId: g.id, version, html, note: input.note ?? "" });
  }
  const title = input.title ?? g.title;
  await db
    .update(schema.games)
    .set({ currentVersion: version, title, description: input.description ?? g.description, updatedAt: new Date() })
    .where(eq(schema.games.id, g.id));
  return { id: g.id, slug: g.slug, title, version, status: g.status, checks, ...gameUrls(g) };
}

/** What publishing would change: the game's code version and each data set's version. */
export async function pendingChanges(g: typeof schema.games.$inferSelect) {
  const data = await latestData(g.id);
  const live = g.status === "published" ? (g.publishedData ?? {}) : {};
  const dataChanges = Object.values(data)
    .filter((d) => live[d.name] !== d.version)
    .map((d) => ({ name: d.name, version: d.version, live: live[d.name] ?? null, rows: d.rowCount }));
  const codeChanged = g.status !== "published" || g.publishedVersion !== g.currentVersion;
  return { codeChanged, dataChanges, any: codeChanged || dataChanges.length > 0 };
}

/** What publishing would do, without publishing. */
export async function publishTarget(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  if (g.currentVersion === 0) throw new GameError("This game hasn't been built yet. Build it with create_game first.");
  await limitCreator("publish", ownerId);
  return { rightsConfirmed: !!g.rightsConfirmedAt, title: g.title, status: g.status, currentVersion: g.currentVersion, publishedVersion: g.publishedVersion, changes: await pendingChanges(g), ...gameUrls(g) };
}

/**
 * Puts the current code and the latest version of every data set live together.
 * The first time, the creator has to confirm the rights box (`rights`): only the MESH window and the website can send that, never the AI.
 * With `expect` (what the creator was shown: code version and data set versions), nothing goes live if either changed since.
 */
export async function publishGame(ownerId: string, gameId: string, expect?: { version: number; data: Record<string, number> }, rights = false) {
  const g = await ownedGame(ownerId, gameId);
  if (g.currentVersion === 0) throw new GameError("This game hasn't been built yet. Build it with create_game first.");
  if (!g.rightsConfirmedAt && !rights) throw new GameError(RIGHTS_NEEDED);
  checkTitle(g.title);
  const broken = (await bankIssues(g.id)).filter((i) => i.level === "fail");
  if (broken.length) throw new GameError(broken.map((i) => i.text).join("\n"));
  const data = await latestData(g.id);
  const publishedData = Object.fromEntries(Object.values(data).map((d) => [d.name, d.version]));
  if (expect && (expect.version !== g.currentVersion || !sameVersions(expect.data, publishedData))) {
    throw new GameError("This game changed since you looked at it. Check what's new, then go live again.");
  }
  await db
    .update(schema.games)
    .set({
      ...(g.rightsConfirmedAt ? {} : { rightsConfirmedAt: new Date(), rightsVersion: RIGHTS.version }),
      puzzlesEnd: await newestPuzzlesEnd(g.id),
      status: "published", publishedVersion: g.currentVersion, publishedData, publishedAt: g.publishedAt ?? new Date(), updatedAt: new Date() })
    // Never over a takedown that landed after ownedGame read the game.
    .where(and(eq(schema.games.id, g.id), ne(schema.games.status, "removed")));
  return { id: g.id, slug: g.slug, title: g.title, version: g.currentVersion, data: publishedData, ...gameUrls(g) };
}

const sameVersions = (a: Record<string, number>, b: Record<string, number>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);

/**
 * Deletes a game that isn't live: its code versions, data sets, plays and the game itself. Can't be undone.
 * Live games must be taken offline first, so nobody loses a game mid-play by accident.
 */
export async function deleteGame(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  if (g.status === "published") throw new GameError("Take this game offline before deleting it.");
  // No transactions on Neon's HTTP driver: delete the game row last, so a failure part-way leaves it visible to try again.
  await db.delete(schema.plays).where(eq(schema.plays.gameId, g.id));
  await db.delete(schema.gameData).where(eq(schema.gameData.gameId, g.id));
  await db.delete(schema.gameVersions).where(eq(schema.gameVersions.gameId, g.id));
  await db.delete(schema.games).where(and(eq(schema.games.id, g.id), eq(schema.games.ownerId, ownerId)));
  return { id: g.id, title: g.title };
}

/** Takes a game off its public link and out of the feed. Its code, data and plays are kept. */
export async function unpublishGame(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  await db.update(schema.games).set({ status: "draft", updatedAt: new Date() }).where(and(eq(schema.games.id, g.id), ne(schema.games.status, "removed")));
  return { id: g.id, title: g.title, status: "draft" as const };
}

export async function listGames(ownerId: string) {
  const rows = await db.select().from(schema.games).where(eq(schema.games.ownerId, ownerId)).orderBy(desc(schema.games.updatedAt)).limit(200);
  // Taken-down games stay in the list, with MESH's reason, so creators know what happened.
  return Promise.all(
    rows.map(async (g) => ({
      id: g.id,
      title: g.title,
      description: g.description,
      status: g.status,
      built: g.currentVersion > 0,
      version: g.currentVersion,
      publishedVersion: g.publishedVersion,
      cadence: g.plan?.cadence ?? null,
      cover: g.cover ?? null,
      removedReason: g.status === "removed" ? g.removedReason ?? "" : null,
      plays: g.plays,
      puzzles: g.status === "published" ? puzzleState(g.puzzlesEnd, utcToday()) : null,
      unpublishedChanges: g.status === "published" ? (await pendingChanges(g)).any : false,
      updatedAt: g.updatedAt.toISOString(),
      ...gameUrls(g),
    })),
  );
}

export async function getGameSource(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  const [v] = await db.select().from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, g.currentVersion)));
  return { id: g.id, title: g.title, description: g.description, version: g.currentVersion, plan: g.plan, html: v?.html ?? "" };
}

export async function listVersions(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  const rows = await db
    .select({ version: schema.gameVersions.version, note: schema.gameVersions.note, createdAt: schema.gameVersions.createdAt, bytes: sql<number>`octet_length(${schema.gameVersions.html})::int` })
    .from(schema.gameVersions)
    .where(eq(schema.gameVersions.gameId, g.id))
    .orderBy(desc(schema.gameVersions.version))
    .limit(30);
  return rows.map((v) => ({ ...v, createdAt: v.createdAt.toISOString(), live: g.status === "published" && g.publishedVersion === v.version, current: v.version === g.currentVersion }));
}

/** Makes an old version the newest draft again. Players see it once the game is published. */
export async function restoreVersion(ownerId: string, gameId: string, version: number) {
  const g = await ownedGame(ownerId, gameId);
  const [v] = await db.select().from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, version)));
  if (!v) throw new GameError(`This game has no version ${version}.`);
  return updateGame(ownerId, { gameId: g.id, html: v.html, note: `restored version ${version}` });
}

/**
 * HTML for the play page: the published version by slug, or the latest draft (preview).
 * Drafts need the game's secret preview key: by preview key alone (the preview link), or by id plus key (MESH Studio).
 */
export async function loadPlayable(by: { slug: string } | { previewKey: string } | { id: string; previewKey: string }) {
  const where =
    "slug" in by ? eq(schema.games.slug, by.slug)
    : "id" in by ? and(eq(schema.games.id, by.id), eq(schema.games.previewKey, by.previewKey))
    : eq(schema.games.previewKey, by.previewKey);
  const [g] = await db.select().from(schema.games).where(where);
  if (!g || g.status === "removed") return null;
  if ("slug" in by && g.status !== "published") return null;
  const stage = "slug" in by ? ("live" as const) : ("preview" as const);
  const version = stage === "live" ? (g.publishedVersion ?? g.currentVersion) : g.currentVersion;
  if (version === 0) return null;
  const [v] = await db.select().from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, version)));
  return v ? { game: g, html: v.html, version, stage } : null;
}

export async function feed(limit = 30) {
  return db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, description: schema.games.description, plays: schema.games.plays })
    .from(schema.games)
    .where(eq(schema.games.status, "published"))
    .orderBy(desc(schema.games.plays), desc(schema.games.publishedAt))
    .limit(limit);
}

/** The public facts about a live game, for share cards and link previews (no code, no data). */
export async function liveGameInfo(slug: string) {
  const [g] = await db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, description: schema.games.description, plays: schema.games.plays, plan: schema.games.plan, cover: schema.games.cover })
    .from(schema.games)
    .where(and(eq(schema.games.slug, slug), eq(schema.games.status, "published")));
  return g ? { id: g.id, slug: g.slug, title: g.title, description: g.description, plays: g.plays, cadence: g.plan?.cadence ?? null, cover: g.cover ?? null } : null;
}
