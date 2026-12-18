import { and, desc, eq, gte, ilike, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db, schema } from "./db";
import { GameError } from "./errors";
import { newId } from "./games";
import { type DayStats, NOT_COUNTED_LABEL, type NotCounted, playFlags } from "./fairplay";
import { adminIds, REASON_MAX, shouldAutoHide, urgency } from "./moderation";

// What MESH admins can do: take games down and restore them, remove cover images, ban and unban
// creators, and work through player reports. Every action is logged with who did it and why.
// Callers check the admin first (requireAdmin / isAdmin); these functions trust their adminId.

export const SYSTEM = "system";

export const isAdmin = (userId: string | null | undefined) => !!userId && adminIds().has(userId);

function cleanReason(reason: string) {
  const r = reason.replace(/\s+/g, " ").trim().slice(0, REASON_MAX);
  if (r.length < 4) throw new GameError("Give a short reason. The creator sees it.");
  return r;
}

async function log(adminId: string, action: string, target: { gameId?: string; userId?: string }, reason = "") {
  await db.insert(schema.adminActions).values({ id: newId(), adminId, action, gameId: target.gameId ?? null, userId: target.userId ?? null, reason });
}

/** Pages that show games: refreshed after a takedown so it shows everywhere within moments. */
function refreshPublic(g?: { slug: string }, handle?: string | null) {
  revalidateTag("home");
  revalidatePath("/");
  if (g) revalidatePath(`/g/${g.slug}`);
  if (handle) revalidatePath(`/u/${handle}`);
}

async function gameRow(gameId: string) {
  const [g] = await db.select().from(schema.games).where(eq(schema.games.id, gameId));
  if (!g) throw new GameError("No game with that id.");
  return g;
}

async function handleOf(userId: string) {
  const [p] = await db.select({ handle: schema.creatorProfiles.handle }).from(schema.creatorProfiles).where(eq(schema.creatorProfiles.userId, userId));
  return p?.handle ?? null;
}

/** Takes a game down: off its link, the feed, previews and its data, and locked for its creator. */
export async function takeDown(adminId: string, gameId: string, reason: string, source: "admin" | "ban" | "reports" = "admin") {
  const why = source === "admin" ? cleanReason(reason) : reason;
  const g = await gameRow(gameId);
  if (g.status === "removed") return { id: g.id, title: g.title, already: true };
  await db
    .update(schema.games)
    .set({ status: "removed", removedAt: new Date(), removedReason: why, removedBy: adminId, removedSource: source, removedFrom: g.status, updatedAt: new Date() })
    .where(and(eq(schema.games.id, g.id), ne(schema.games.status, "removed")));
  // An automatic hide leaves the reports open: an admin still has to look.
  if (source !== "reports") {
    await db.update(schema.reports).set({ status: "actioned", resolvedAt: new Date(), resolvedBy: adminId }).where(and(eq(schema.reports.gameId, g.id), eq(schema.reports.status, "open")));
  }
  await log(adminId, source === "reports" ? "auto_hide" : source === "ban" ? "take_down_ban" : "take_down", { gameId: g.id, userId: g.ownerId }, why);
  refreshPublic(g, await handleOf(g.ownerId));
  return { id: g.id, title: g.title, already: false };
}

/** Puts a taken-down game back how it was (live or draft) and marks it reviewed. */
export async function restore(adminId: string, gameId: string, note = "") {
  const g = await gameRow(gameId);
  if (g.status !== "removed") throw new GameError("This game isn't taken down.");
  const [ban] = await db.select().from(schema.accountBans).where(eq(schema.accountBans.userId, g.ownerId));
  if (ban) throw new GameError("Its creator is banned. Unban them first.");
  const back = g.removedFrom ?? "draft";
  await db
    .update(schema.games)
    .set({ status: back, removedAt: null, removedReason: null, removedBy: null, removedSource: null, removedFrom: null, reviewedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(schema.games.id, g.id), eq(schema.games.status, "removed")));
  await db.update(schema.reports).set({ status: "dismissed", resolvedAt: new Date(), resolvedBy: adminId }).where(and(eq(schema.reports.gameId, g.id), eq(schema.reports.status, "open")));
  await log(adminId, "restore", { gameId: g.id, userId: g.ownerId }, note.trim().slice(0, REASON_MAX));
  refreshPublic(g, await handleOf(g.ownerId));
  return { id: g.id, title: g.title, status: back };
}

/** Closes a game's open reports without action and marks it reviewed, so only newer reports can hide it. */
export async function dismissReports(adminId: string, gameId: string, note = "") {
  const g = await gameRow(gameId);
  const closed = await db
    .update(schema.reports)
    .set({ status: "dismissed", resolvedAt: new Date(), resolvedBy: adminId })
    .where(and(eq(schema.reports.gameId, g.id), eq(schema.reports.status, "open")))
    .returning({ id: schema.reports.id });
  await db.update(schema.games).set({ reviewedAt: new Date() }).where(eq(schema.games.id, g.id));
  await log(adminId, "dismiss_reports", { gameId: g.id, userId: g.ownerId }, note.trim().slice(0, REASON_MAX) || `${closed.length} report${closed.length === 1 ? "" : "s"}`);
  return { id: g.id, title: g.title, closed: closed.length };
}

/** Removes a game's uploaded cover image (it goes back to drawn art) and stops further uploads for it. */
export async function removeCoverImage(adminId: string, gameId: string, reason: string) {
  const why = cleanReason(reason);
  const g = await gameRow(gameId);
  // Stop pages pointing at the image first, then delete it.
  await db.update(schema.games).set({ cover: null, coverUploadsBlocked: true, updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  await db.delete(schema.gameCovers).where(eq(schema.gameCovers.gameId, g.id));
  await log(adminId, "remove_cover", { gameId: g.id, userId: g.ownerId }, why);
  refreshPublic(g, await handleOf(g.ownerId));
  return { id: g.id, title: g.title };
}

export async function allowCoverUploads(adminId: string, gameId: string) {
  const g = await gameRow(gameId);
  await db.update(schema.games).set({ coverUploadsBlocked: false }).where(eq(schema.games.id, g.id));
  await log(adminId, "allow_cover_uploads", { gameId: g.id, userId: g.ownerId });
  return { id: g.id, title: g.title };
}

export async function isBanned(userId: string) {
  const [b] = await db.select({ userId: schema.accountBans.userId }).from(schema.accountBans).where(eq(schema.accountBans.userId, userId));
  return !!b;
}

/**
 * Bans a creator: records the ban (which blocks signing in, Studio and their AI app's MESH
 * connection), signs them out everywhere, revokes their AI app tokens and takes down their games.
 */
export async function ban(adminId: string, userId: string, reason: string) {
  const why = cleanReason(reason);
  if (isAdmin(userId)) throw new GameError("Admins can't be banned here. Remove them from ADMIN_USER_IDS first.");
  const [u] = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(eq(schema.user.id, userId));
  if (!u) throw new GameError("No account with that id.");
  await db.insert(schema.accountBans).values({ userId, reason: why, bannedBy: adminId }).onConflictDoNothing();
  await db.delete(schema.session).where(eq(schema.session.userId, userId));
  await db.delete(schema.oauthAccessToken).where(eq(schema.oauthAccessToken.userId, userId));
  await db.delete(schema.oauthRefreshToken).where(eq(schema.oauthRefreshToken.userId, userId));
  await db.delete(schema.studioFeed).where(eq(schema.studioFeed.userId, userId));
  const games = await db.select({ id: schema.games.id }).from(schema.games).where(and(eq(schema.games.ownerId, userId), ne(schema.games.status, "removed")));
  for (const g of games) await takeDown(adminId, g.id, "The creator's account was banned.", "ban");
  await log(adminId, "ban", { userId }, why);
  refreshPublic(undefined, await handleOf(userId));
  return { id: userId, email: u.email, games: games.length };
}

/** Lifts a ban and restores the games that were taken down because of it (not ones taken down on their own). */
export async function unban(adminId: string, userId: string, note = "") {
  await db.delete(schema.accountBans).where(eq(schema.accountBans.userId, userId));
  const games = await db.select({ id: schema.games.id }).from(schema.games).where(and(eq(schema.games.ownerId, userId), eq(schema.games.status, "removed"), eq(schema.games.removedSource, "ban")));
  for (const g of games) await restore(adminId, g.id, "Creator unbanned.");
  await log(adminId, "unban", { userId }, note.trim().slice(0, REASON_MAX));
  return { id: userId, games: games.length };
}

/** After a new report: hides the game for review if enough people reported something severe. */
export async function checkAutoHide(gameId: string) {
  const g = await gameRow(gameId);
  if (g.status !== "published") return false;
  const since = new Date(Date.now() - 24 * 3600_000);
  const recent = await db
    .select({ reason: schema.reports.reason, ipHash: schema.reports.ipHash, createdAt: schema.reports.createdAt, status: schema.reports.status })
    .from(schema.reports)
    .where(and(eq(schema.reports.gameId, g.id), eq(schema.reports.status, "open"), gte(schema.reports.createdAt, since)));
  if (!shouldAutoHide(recent, { reviewedAt: g.reviewedAt })) return false;
  await takeDown(SYSTEM, g.id, "Hidden automatically after several reports, while MESH reviews it.", "reports");
  return true;
}

// ---------- what the admin pages show ----------

const ownerCols = { ownerEmail: schema.user.email, ownerName: schema.user.name, ownerHandle: schema.creatorProfiles.handle };

/** Games with open reports, most urgent first, with each game's reports. */
export async function reportQueue() {
  const open = await db
    .select({ id: schema.reports.id, gameId: schema.reports.gameId, reason: schema.reports.reason, details: schema.reports.details, ipHash: schema.reports.ipHash, createdAt: schema.reports.createdAt })
    .from(schema.reports)
    .where(eq(schema.reports.status, "open"))
    .orderBy(desc(schema.reports.createdAt))
    .limit(2000);
  const ids = [...new Set(open.map((r) => r.gameId))];
  if (!ids.length) return [];
  const games = await db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, status: schema.games.status, cover: schema.games.cover, plays: schema.games.plays, ownerId: schema.games.ownerId, removedSource: schema.games.removedSource, ...ownerCols })
    .from(schema.games)
    .leftJoin(schema.user, eq(schema.user.id, schema.games.ownerId))
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.games.ownerId))
    .where(inArray(schema.games.id, ids));
  return games
    .map((g) => {
      const reports = open.filter((r) => r.gameId === g.id);
      return { ...g, reports, urgency: urgency(reports), people: new Set(reports.map((r) => r.ipHash)).size, latest: reports[0]?.createdAt ?? null };
    })
    .sort((a, b) => b.urgency - a.urgency || (b.latest?.getTime() ?? 0) - (a.latest?.getTime() ?? 0));
}

export async function searchAdmin(q: string) {
  const term = q.trim();
  if (term.length < 2) return { games: [], creators: [] };
  const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const games = await db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, status: schema.games.status, cover: schema.games.cover, plays: schema.games.plays, ...ownerCols })
    .from(schema.games)
    .leftJoin(schema.user, eq(schema.user.id, schema.games.ownerId))
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.games.ownerId))
    .where(or(ilike(schema.games.title, like), eq(schema.games.id, term), eq(schema.games.slug, term), ilike(schema.user.email, like), ilike(schema.creatorProfiles.handle, like)))
    .orderBy(desc(schema.games.plays))
    .limit(30);
  const creators = await db
    .select({ id: schema.user.id, email: schema.user.email, name: schema.user.name, handle: schema.creatorProfiles.handle, banned: schema.accountBans.userId })
    .from(schema.user)
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.user.id))
    .leftJoin(schema.accountBans, eq(schema.accountBans.userId, schema.user.id))
    .where(or(ilike(schema.user.email, like), ilike(schema.user.name, like), ilike(schema.creatorProfiles.handle, like), eq(schema.user.id, term)))
    .limit(20);
  return { games, creators };
}

export async function takenDownGames(limit = 100) {
  return db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, cover: schema.games.cover, removedAt: schema.games.removedAt, removedReason: schema.games.removedReason, removedSource: schema.games.removedSource, ...ownerCols })
    .from(schema.games)
    .leftJoin(schema.user, eq(schema.user.id, schema.games.ownerId))
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.games.ownerId))
    .where(eq(schema.games.status, "removed"))
    .orderBy(desc(schema.games.removedAt))
    .limit(limit);
}

export async function recentActions(limit = 100, by: { gameId?: string; userId?: string } = {}) {
  const where = by.gameId ? eq(schema.adminActions.gameId, by.gameId) : by.userId ? eq(schema.adminActions.userId, by.userId) : undefined;
  return db
    .select({ id: schema.adminActions.id, adminId: schema.adminActions.adminId, adminEmail: schema.user.email, action: schema.adminActions.action, gameId: schema.adminActions.gameId, userId: schema.adminActions.userId, reason: schema.adminActions.reason, createdAt: schema.adminActions.createdAt, gameTitle: schema.games.title })
    .from(schema.adminActions)
    .leftJoin(schema.user, eq(schema.user.id, schema.adminActions.adminId))
    .leftJoin(schema.games, eq(schema.games.id, schema.adminActions.gameId))
    .where(where)
    .orderBy(desc(schema.adminActions.createdAt))
    .limit(limit);
}

export async function gameForReview(gameId: string) {
  const [g] = await db
    .select({ game: schema.games, ...ownerCols, banned: schema.accountBans.userId })
    .from(schema.games)
    .leftJoin(schema.user, eq(schema.user.id, schema.games.ownerId))
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.games.ownerId))
    .leftJoin(schema.accountBans, eq(schema.accountBans.userId, schema.games.ownerId))
    .where(eq(schema.games.id, gameId));
  if (!g) return null;
  const reports = await db.select().from(schema.reports).where(eq(schema.reports.gameId, gameId)).orderBy(desc(schema.reports.createdAt)).limit(200);
  const actions = await recentActions(50, { gameId });
  return { ...g, reports, actions };
}

export async function creatorForReview(userId: string) {
  const [u] = await db
    .select({ id: schema.user.id, email: schema.user.email, name: schema.user.name, createdAt: schema.user.createdAt, handle: schema.creatorProfiles.handle, bio: schema.creatorProfiles.bio, ban: schema.accountBans })
    .from(schema.user)
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.user.id))
    .leftJoin(schema.accountBans, eq(schema.accountBans.userId, schema.user.id))
    .where(eq(schema.user.id, userId));
  if (!u) return null;
  const games = await db
    .select({ id: schema.games.id, slug: schema.games.slug, title: schema.games.title, status: schema.games.status, cover: schema.games.cover, plays: schema.games.plays, removedReason: schema.games.removedReason, openReports: sql<number>`(select count(*)::int from reports r where r.game_id = ${schema.games.id} and r.status = 'open')` })
    .from(schema.games)
    .where(eq(schema.games.ownerId, userId))
    .orderBy(desc(schema.games.updatedAt))
    .limit(200);
  const actions = await recentActions(50, { userId });
  return { ...u, isAdmin: isAdmin(u.id), games, actions };
}

export async function adminCounts() {
  const [r] = await db.select({ n: sql<number>`count(distinct ${schema.reports.gameId})::int` }).from(schema.reports).where(eq(schema.reports.status, "open"));
  const [d] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.games).where(eq(schema.games.status, "removed"));
  const [h] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.games).where(isNotNull(schema.games.payoutHoldAt));
  return { reportedGames: r?.n ?? 0, takenDown: d?.n ?? 0, held: h?.n ?? 0 };
}

/** A game's code for an admin to play: the live version if it was ever published, else the newest draft. Any status. */
export async function loadForReview(gameId: string) {
  const g = await gameRow(gameId).catch(() => null);
  if (!g) return null;
  const version = g.publishedVersion ?? g.currentVersion;
  if (!version) return null;
  const [v] = await db.select({ html: schema.gameVersions.html }).from(schema.gameVersions).where(and(eq(schema.gameVersions.gameId, g.id), eq(schema.gameVersions.version, version)));
  return v ? { game: g, html: v.html, version } : null;
}

// ---------- fair play: flagged games and payout holds ----------

type DayRow = { game_id: string; day: string; plays: number; counted: number; connections: number; top: number };

/** Each game's live plays per UTC day over the last 8 days: how many, how many counted, and how spread across connections. */
async function playDays(gameId?: string) {
  const since = new Date(Date.now() - 8 * 864e5).toISOString();
  const { rows } = await db.execute<DayRow>(sql`
    with d as (
      select game_id, to_char(created_at, 'YYYY-MM-DD') as day, coalesce(ip_hash, '') as ip, count(*) as n, count(*) filter (where counted) as c
      from plays
      where stage = 'live' and created_at >= ${since} ${gameId ? sql`and game_id = ${gameId}` : sql``}
      group by 1, 2, 3
    )
    select game_id, day, sum(n)::int as plays, sum(c)::int as counted, count(*)::int as connections, max(n)::int as top
    from d group by 1, 2`);
  const byGame = new Map<string, DayStats[]>();
  for (const r of rows) {
    const list = byGame.get(r.game_id) ?? [];
    list.push({ day: r.day, plays: Number(r.plays), counted: Number(r.counted), connections: Number(r.connections), topConnection: Number(r.top) });
    byGame.set(r.game_id, list);
  }
  for (const list of byGame.values()) list.sort((a, b) => b.day.localeCompare(a.day));
  return byGame;
}

const recentDay = (day: string | undefined) => !!day && Date.now() - Date.parse(`${day}T00:00:00Z`) < 2 * 864e5;

/** Live games whose plays look off today (lib/fairplay.ts playFlags), and every game with payouts on hold. */
export async function flaggedGames() {
  const days = await playDays();
  const flagged = [...days].map(([id, list]) => ({ id, days: list, flags: recentDay(list[0]?.day) ? playFlags(list) : [] })).filter((x) => x.flags.length);
  const held = await db.select({ id: schema.games.id }).from(schema.games).where(isNotNull(schema.games.payoutHoldAt));
  const ids = [...new Set([...flagged.map((f) => f.id), ...held.map((h) => h.id)])];
  if (!ids.length) return [];
  const games = await db
    .select({ id: schema.games.id, title: schema.games.title, status: schema.games.status, cover: schema.games.cover, payoutHoldAt: schema.games.payoutHoldAt, payoutHoldReason: schema.games.payoutHoldReason, ...ownerCols })
    .from(schema.games)
    .leftJoin(schema.user, eq(schema.user.id, schema.games.ownerId))
    .leftJoin(schema.creatorProfiles, eq(schema.creatorProfiles.userId, schema.games.ownerId))
    .where(inArray(schema.games.id, ids));
  return games
    .map((g) => {
      const f = flagged.find((x) => x.id === g.id);
      return { ...g, flags: f?.flags ?? [], today: (days.get(g.id) ?? [])[0] ?? null };
    })
    .sort((a, b) => b.flags.length - a.flags.length || (b.today?.plays ?? 0) - (a.today?.plays ?? 0));
}

/** One game's plays over the last 8 days, its flags, and why plays didn't count, for its review page. */
export async function playIntegrity(gameId: string) {
  const list = (await playDays(gameId)).get(gameId) ?? [];
  const since = new Date(Date.now() - 8 * 864e5);
  const skipped = await db
    .select({ reason: schema.plays.notCounted, plays: sql<number>`count(*)::int` })
    .from(schema.plays)
    .where(and(eq(schema.plays.gameId, gameId), eq(schema.plays.stage, "live"), eq(schema.plays.counted, false), gte(schema.plays.createdAt, since)))
    .groupBy(schema.plays.notCounted);
  return {
    days: list,
    flags: recentDay(list[0]?.day) ? playFlags(list) : [],
    notCounted: skipped.map((r) => ({ reason: r.reason ?? "no_ticket", label: NOT_COUNTED_LABEL[(r.reason ?? "no_ticket") as NotCounted] ?? r.reason ?? "", plays: Number(r.plays) })).sort((a, b) => b.plays - a.plays),
  };
}

/** Holds a game's payouts while MESH looks into its plays. Plays keep counting; nothing is paid for them until released. */
export async function holdPayouts(adminId: string, gameId: string, reason: string) {
  const why = cleanReason(reason);
  const g = await gameRow(gameId);
  await db.update(schema.games).set({ payoutHoldAt: new Date(), payoutHoldReason: why }).where(eq(schema.games.id, g.id));
  await log(adminId, "payout_hold", { gameId: g.id, userId: g.ownerId }, why);
  return { id: g.id, title: g.title };
}

export async function releasePayouts(adminId: string, gameId: string, note = "") {
  const g = await gameRow(gameId);
  await db.update(schema.games).set({ payoutHoldAt: null, payoutHoldReason: null }).where(eq(schema.games.id, g.id));
  await log(adminId, "payout_release", { gameId: g.id, userId: g.ownerId }, note.trim().slice(0, REASON_MAX));
  return { id: g.id, title: g.title };
}
