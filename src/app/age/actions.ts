"use server";
import { cookies } from "next/headers";
import { AGE_BLOCK_COOKIE, AGE_BLOCK_SECONDS, checkBirth, MIN_CREATOR_AGE, UNDER_AGE_MESSAGE } from "@/lib/age";
import { deleteAccount, hasAge, recordAge } from "@/lib/ages";
import { currentUser } from "@/lib/session";

export type AgeResult = { ok: true } | { ok: false; error: string; blocked?: boolean };

async function block(): Promise<AgeResult> {
  (await cookies()).set(AGE_BLOCK_COOKIE, "1", { maxAge: AGE_BLOCK_SECONDS, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return { ok: false, error: UNDER_AGE_MESSAGE, blocked: true };
}
const blocked = async () => (await cookies()).get(AGE_BLOCK_COOKIE)?.value === "1";

/** Before creating an account: is this birth date old enough? Nothing is stored; too young sets the block cookie. */
export async function checkAgeAction(year: string, month: string): Promise<AgeResult> {
  if (await blocked()) return { ok: false, error: UNDER_AGE_MESSAGE, blocked: true };
  const c = checkBirth(year, month);
  if (!c.ok) return { ok: false, error: c.error };
  return c.age < MIN_CREATOR_AGE ? block() : { ok: true };
}

/** Records the signed-in creator's birth month and year. Too young deletes the account (and signs them out with it). */
export async function saveAgeAction(year: string, month: string): Promise<AgeResult> {
  const u = await currentUser();
  if (!u) return { ok: false, error: "You've been signed out. Sign in again and retry." };
  if (await blocked()) {
    // Told they're too young on this device already: this account can't stay either.
    await deleteAccount(u.id);
    return { ok: false, error: UNDER_AGE_MESSAGE, blocked: true };
  }
  const r = await recordAge(u.id, year, month);
  if (r === "ok") return { ok: true };
  if (r === "under") return block();
  return { ok: false, error: r.error };
}

/** For the AI app connection screen: has the signed-in creator answered the age question? */
export async function ageStatusAction(): Promise<"ok" | "missing" | "signed_out"> {
  const u = await currentUser();
  if (!u) return "signed_out";
  return (await hasAge(u.id)) ? "ok" : "missing";
}
