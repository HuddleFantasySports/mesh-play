import { and, desc, eq, gte, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { db, schema } from "./db";
import { APP_URL, LIMITS } from "./env";

const id = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);
const slugSuffix = customAlphabet("0123456789abcdefghijkmnpqrstuvwxyz", 5);

export class GameError extends Error {}

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "game";

/**
 * Checks a game's HTML before it is stored. Games run in a sandbox on their own
 * origin, so these checks are about size and fit, not security.
 */
export function validateGameHtml(html: string): string[] {
  const problems: string[] = [];
  const bytes = new TextEncoder().encode(html).length;
  if (bytes > LIMITS.maxGameBytes) problems.push(`Game is ${Math.round(bytes / 1000)} KB; the limit is ${LIMITS.maxGameBytes / 1000} KB.`);
  if (!/<(html|body|div|main|canvas|script)[\s>]/i.test(html)) problems.push("This doesn't look like an HTML game.");
  if (!/MESH\.ready\s*\(/.test(html)) problems.push("Call MESH.ready() once the game has loaded (see the build guide).");
  if (!/MESH\.finish\s*\(/.test(html)) problems.push("Call MESH.finish({ score, maxScore, summary }) when a round ends, so the share card and leaderboard work.");
  const external = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  for (const src of external) {
    if (!/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)\//.test(src) && !/\/kit\/v1\.js$/.test(src)) {
      problems.push(`Script ${src} is not from an allowed CDN (jsdelivr, cdnjs, unpkg).`);
    }
  }
  return problems;
}

export const gameUrls = (g: { id: string; slug: string }) => ({
  play: `${APP_URL}/g/${g.slug}`,
  preview: `${APP_URL}/preview/${g.id}`,
});

export async function createGame(ownerId: string, input: { title: string; description?: string; html: string }) {
  const problems = validateGameHtml(input.html);
  if (problems.length) throw new GameError(problems.join("\n"));

  const since = new Date(Date.now() - 864e5);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.games)
    .where(and(eq(schema.games.ownerId, ownerId), gte(schema.games.createdAt, since)));
  if (count >= LIMITS.maxDraftsPerUserPerDay) throw new GameError("Daily limit for new games reached. Update an existing game instead.");

  const gameId = id();
  const slug = `${slugify(input.title)}-${slugSuffix()}`;
  await db.insert(schema.games).values({ id: gameId, slug, ownerId, title: input.title, description: input.description ?? "" });
  await db.insert(schema.gameVersions).values({ id: id(), gameId, version: 1, html: input.html, note: "first draft" });
  return { id: gameId, slug, version: 1, ...gameUrls({ id: gameId, slug }) };
}

async function ownedGame(ownerId: string, gameId: string) {
  const [g] = await db.select().from(schema.games).where(and(eq(schema.games.id, gameId), eq(schema.games.ownerId, ownerId)));
  if (!g || g.status === "removed") throw new GameError("No game with that id belongs to you.");
  return g;
}

export async function updateGame(ownerId: string, input: { gameId: string; html?: string; title?: string; description?: string; note?: string }) {
  const g = await ownedGame(ownerId, input.gameId);
  let version = g.currentVersion;
  if (input.html) {
    const problems = validateGameHtml(input.html);
    if (problems.length) throw new GameError(problems.join("\n"));
    version += 1;
    await db.insert(schema.gameVersions).values({ id: id(), gameId: g.id, version, html: input.html, note: input.note ?? "" });
  }
  await db
    .update(schema.games)
    .set({ currentVersion: version, title: input.title ?? g.title, description: input.description ?? g.description, updatedAt: new Date() })
    .where(eq(schema.games.id, g.id));
  return { id: g.id, slug: g.slug, version, status: g.status, ...gameUrls(g) };
}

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

/** What publishing would do, without publishing. */
export async function publishTarget(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  return { title: g.title, status: g.status, currentVersion: g.currentVersion, publishedVersion: g.publishedVersion, ...gameUrls(g) };
}

export async function publishGame(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  await db
    .update(schema.games)
    .set({ status: "published", publishedVersion: g.currentVersion, publishedAt: g.publishedAt ?? new Date(), updatedAt: new Date() })
    .where(eq(schema.games.id, g.id));
  return { id: g.id, slug: g.slug, version: g.currentVersion, ...gameUrls(g) };
}

export async function listGames(ownerId: string) {
  const rows = await db.select().from(schema.games).where(eq(schema.games.ownerId, ownerId)).orderBy(desc(schema.games.updatedAt)).limit(50);
  return rows.filter((g) => g.status !== "removed").map((g) => ({ id: g.id, title: g.title, status: g.status, version: g.currentVersion, plays: g.plays, ...gameUrls(g) }));
}

export async function getGameSource(ownerId: string, gameId: string) {
  const g = await ownedGame(ownerId, gameId);
  const [v] = await db.select().from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, g.currentVersion)));
  return { id: g.id, title: g.title, description: g.description, version: g.currentVersion, html: v?.html ?? "" };
}

/** HTML for the play page: the published version by slug, or the latest draft by id (preview). */
export async function loadPlayable(by: { slug: string } | { id: string }) {
  const where = "slug" in by ? eq(schema.games.slug, by.slug) : eq(schema.games.id, by.id);
  const [g] = await db.select().from(schema.games).where(where);
  if (!g || g.status === "removed") return null;
  if ("slug" in by && g.status !== "published") return null;
  const version = "slug" in by ? (g.publishedVersion ?? g.currentVersion) : g.currentVersion;
  const [v] = await db.select().from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, version)));
  return v ? { game: g, html: v.html } : null;
}

export async function feed(limit = 30) {
  return db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, description: schema.games.description, plays: schema.games.plays })
    .from(schema.games)
    .where(eq(schema.games.status, "published"))
    .orderBy(desc(schema.games.plays), desc(schema.games.publishedAt))
    .limit(limit);
}

export async function recordPlay(gameId: string, score?: number, maxScore?: number) {
  await db.insert(schema.plays).values({ id: id(), gameId, score: score ?? null, maxScore: maxScore ?? null });
  await db.update(schema.games).set({ plays: sql`${schema.games.plays} + 1` }).where(eq(schema.games.id, gameId));
}
