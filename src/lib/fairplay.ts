import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Which plays count: toward a game's play count, its creator's numbers and, later, payouts.
// Every play is still saved (players keep their history and streaks); only counting changes.
// Apart from the database so the rules can be tested alone. Server only.

export const FAIR_PLAY = {
  /** A round shorter than this, from ticket to finish, isn't a real play. */
  minRoundMs: 3_000,
  /** Tickets are for a round about to start; an old one isn't. */
  ticketMaxAgeMs: 12 * 3600_000,
  /** Unlimited games: plays per player per game per day that count. */
  unlimitedPerPlayerPerDay: 10,
  /** Counted plays of one game from one connection in a day (shared wifi has many players, so this is generous). */
  perConnectionPerGamePerDay: 30,
  /** Days before a counted play can be paid out, so MESH can look into anything odd first. */
  payoutDelayDays: 7,
};

export type NotCounted = "bad_day" | "no_ticket" | "bad_ticket" | "reused_ticket" | "too_fast" | "creator" | "no_player" | "repeat" | "player_cap" | "connection_cap";

/** What a creator is told about plays that didn't count. */
export const NOT_COUNTED_LABEL: Record<NotCounted, string> = {
  bad_day: "Dated a different day than today",
  no_ticket: "Played without loading the game page",
  bad_ticket: "Couldn't be checked",
  reused_ticket: "Sent more than once",
  too_fast: "Finished too fast to be a real round",
  creator: "Your own plays",
  no_player: "Player couldn't be identified",
  repeat: "Repeat plays of a daily game",
  player_cap: "Past the daily limit for one player",
  connection_cap: "Too many from one connection",
};

function secret() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET is not set");
  return s;
}

const sign = (body: string, salt: string) => createHmac("sha256", salt).update(`play-ticket:${body}`).digest("base64url").slice(0, 32);

/** A single-use ticket for one round of one live game, by one player. The game page asks for it as the game loads. */
export function issueTicket(gameId: string, playerId: string, now = Date.now(), salt = secret()) {
  const body = `${gameId}.${playerId}.${now.toString(36)}.${randomBytes(9).toString("base64url")}`;
  return `${body}.${sign(body, salt)}`;
}

export type TicketCheck = { ok: true; issuedAt: number } | { ok: false; reason: "bad_ticket" | "too_fast" };

/** Whether a ticket is genuine, for this game and player, and old enough for a real round. */
export function checkTicket(ticket: string, gameId: string, playerId: string, now = Date.now(), salt = secret()): TicketCheck {
  const parts = ticket.split(".");
  if (parts.length !== 5) return { ok: false, reason: "bad_ticket" };
  const [g, p, t, , mac] = parts;
  const expected = Buffer.from(sign(parts.slice(0, 4).join("."), salt));
  const given = Buffer.from(mac);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "bad_ticket" };
  if (g !== gameId || p !== playerId) return { ok: false, reason: "bad_ticket" };
  const issuedAt = parseInt(t, 36);
  if (!Number.isFinite(issuedAt) || issuedAt > now + 60_000 || now - issuedAt > FAIR_PLAY.ticketMaxAgeMs) return { ok: false, reason: "bad_ticket" };
  if (now - issuedAt < FAIR_PLAY.minRoundMs) return { ok: false, reason: "too_fast" };
  return { ok: true, issuedAt };
}

export type CountInput = {
  ticket: TicketCheck | null;
  isCreator: boolean;
  hasPlayer: boolean;
  /** The play's day is within a day of today (the player's local day can be a day either side of UTC). */
  dayOk: boolean;
  cadence: "daily" | "unlimited" | null;
  /** Counted plays this player already has in this game on this day. */
  playerToday: number;
  /** Counted plays of this game from this connection in the last day. */
  connectionToday: number;
};

/** Whether a live play counts, and if not, why. The first rule that fails wins. */
export function countDecision(i: CountInput): { counted: true } | { counted: false; reason: NotCounted } {
  if (!i.ticket) return { counted: false, reason: "no_ticket" };
  if (!i.ticket.ok) return { counted: false, reason: i.ticket.reason };
  if (i.isCreator) return { counted: false, reason: "creator" };
  if (!i.hasPlayer) return { counted: false, reason: "no_player" };
  if (!i.dayOk) return { counted: false, reason: "bad_day" };
  if ((i.cadence ?? "daily") === "daily" ? i.playerToday >= 1 : i.playerToday >= FAIR_PLAY.unlimitedPerPlayerPerDay) {
    return { counted: false, reason: (i.cadence ?? "daily") === "daily" ? "repeat" : "player_cap" };
  }
  if (i.connectionToday >= FAIR_PLAY.perConnectionPerGamePerDay) return { counted: false, reason: "connection_cap" };
  return { counted: true };
}

export type DayStats = { day: string; plays: number; counted: number; connections: number; topConnection: number };
export type Flag = { kind: "uncounted" | "one_connection" | "spike"; detail: string };

/**
 * Patterns in a game's live plays worth an admin's look. Uses the last day against the days before it.
 * Only for games with enough plays that a pattern means something.
 */
export function playFlags(days: DayStats[]): Flag[] {
  const sorted = [...days].sort((a, b) => b.day.localeCompare(a.day));
  const [today, ...before] = sorted;
  if (!today || today.plays < 50) return [];
  const flags: Flag[] = [];
  const uncounted = 1 - today.counted / today.plays;
  if (uncounted >= 0.5) flags.push({ kind: "uncounted", detail: `${Math.round(uncounted * 100)}% of ${today.plays} plays didn't count` });
  if (today.topConnection / today.plays >= 0.4) flags.push({ kind: "one_connection", detail: `${Math.round((today.topConnection / today.plays) * 100)}% of plays came from one connection` });
  const base = before.slice(0, 7);
  const avg = base.length ? base.reduce((a, d) => a + d.counted, 0) / base.length : 0;
  if (today.counted >= 100 && today.counted > Math.max(5 * avg, 20)) flags.push({ kind: "spike", detail: `${today.counted} counted plays, against ${Math.round(avg)} a day before` });
  return flags;
}

/** Whether a play's local day (YYYY-MM-DD) is today, yesterday or tomorrow in UTC: every time zone's today is one of those. */
export function dayNear(day: string | undefined, now = Date.now()) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const t = Date.parse(`${day}T00:00:00Z`);
  if (!Number.isFinite(t)) return false;
  const today = Date.parse(new Date(now).toISOString().slice(0, 10) + "T00:00:00Z");
  return Math.abs(t - today) <= 86_400_000;
}
