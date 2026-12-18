// The age rules for MESH creator accounts. Players never need an account, so they're never asked.
// Apart from the database so the rules can be tested alone. Browser-safe: the sign-up form uses it.

/** Youngest age that can make a creator account (the US children's privacy rule, COPPA, is 13). */
export const MIN_CREATOR_AGE = 13;
/** Youngest age that can get creator payouts (payment providers need an adult). */
export const PAYOUT_AGE = 18;

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * Age in whole years from a birth month and year. In the birth month itself the birthday may not
 * have come yet, so it counts as not yet: never older than the person really is.
 */
export function ageFrom(year: number, month: number, now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  return y - year - (m <= month ? 1 : 0);
}

export type BirthCheck = { ok: true; age: number } | { ok: false; error: string };

/** Whether a birth month (1–12) and year are a real date in the past. */
export function checkBirth(year: unknown, month: unknown, now = new Date()): BirthCheck {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(m) || m < 1 || m > 12) return { ok: false, error: "Pick the month you were born." };
  if (!Number.isInteger(y) || y < now.getUTCFullYear() - 120 || y > now.getUTCFullYear()) return { ok: false, error: "Pick the year you were born." };
  if (y === now.getUTCFullYear() && m > now.getUTCMonth() + 1) return { ok: false, error: "That date hasn't happened yet." };
  return { ok: true, age: ageFrom(y, m, now) };
}

export const UNDER_AGE_MESSAGE = `Sorry, you need to be ${MIN_CREATOR_AGE} or older to make games on MESH. You can still play every game.`;

/** The cookie that stops someone told they're too young from going straight back and trying another date. */
export const AGE_BLOCK_COOKIE = "mesh_age_block";
export const AGE_BLOCK_SECONDS = 7 * 86_400;
