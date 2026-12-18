// How much one person or connection can do, per window. Apart from the database so it can be tested alone.
// Windows are fixed (each hour, each 10 minutes...), counted in the database so every server sees the same count.

export type Rule = { limit: number; windowSec: number; message: string };

const TEN_MIN = 600;
const HOUR = 3600;

export const RATE_LIMITS = {
  // Accounts, by connection (and by email for sign-in, so guessing a password from many places is slow too).
  signUp: { limit: 5, windowSec: HOUR, message: "Too many new accounts from here. Try again in an hour." },
  signInIp: { limit: 20, windowSec: TEN_MIN, message: "Too many sign-in attempts. Wait a few minutes and try again." },
  signInEmail: { limit: 10, windowSec: TEN_MIN, message: "Too many sign-in attempts for this email. Wait a few minutes and try again." },
  appRegister: { limit: 30, windowSec: HOUR, message: "Too many app connections from here. Try again later." },
  authOther: { limit: 300, windowSec: TEN_MIN, message: "Too many requests. Wait a minute and try again." },
  // Creators' work, by account. Generous for real building, low enough to stop a runaway AI loop.
  mcp: { limit: 3000, windowSec: TEN_MIN, message: "MESH is getting a lot of requests from this account. Wait a minute, then carry on." },
  saveCode: { limit: 300, windowSec: HOUR, message: "That's a lot of game updates in an hour. Wait a bit, then carry on." },
  saveData: { limit: 300, windowSec: HOUR, message: "That's a lot of data uploads in an hour. Wait a bit, then carry on." },
  coverImage: { limit: 30, windowSec: HOUR, message: "That's a lot of cover uploads in an hour. Wait a bit, or pick a colour and pattern." },
  designRound: { limit: 60, windowSec: HOUR, message: "That's a lot of design rounds in an hour. Pick a favourite, or wait a bit and carry on." },
  publish: { limit: 60, windowSec: HOUR, message: "That's a lot of publishing in an hour. Wait a bit, then publish again." },
  // Players, by connection. Shared wifi (a school, a bar) puts many players behind one connection, so these are high.
  playIp: { limit: 600, windowSec: TEN_MIN, message: "Too many plays from here. Wait a few minutes." },
  ticketIp: { limit: 600, windowSec: TEN_MIN, message: "Too many games started from here. Wait a few minutes." },
  playPlayer: { limit: 40, windowSec: TEN_MIN, message: "Too many plays of this game. Wait a few minutes." },
  readIp: { limit: 1500, windowSec: TEN_MIN, message: "Too many requests from here. Wait a minute." },
} satisfies Record<string, Rule>;
export type LimitName = keyof typeof RATE_LIMITS;

/** The counter a hit goes to: the rule, who, and which window it falls in. */
export function windowKey(name: string, who: string, windowSec: number, now = Date.now()) {
  return `${name}:${who}:${Math.floor(now / 1000 / windowSec)}`;
}

/** When the current window ends, in seconds from now (at least 1), for Retry-After. */
export function retryAfter(windowSec: number, now = Date.now()) {
  const s = now / 1000;
  return Math.max(1, Math.ceil((Math.floor(s / windowSec) + 1) * windowSec - s));
}

/** When a window's counter can be thrown away. */
export function windowEnd(windowSec: number, now = Date.now()) {
  return new Date((Math.floor(now / 1000 / windowSec) + 1) * windowSec * 1000);
}
