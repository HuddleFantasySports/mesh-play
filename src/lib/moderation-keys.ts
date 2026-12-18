import { createHash, createHmac } from "node:crypto";

// Server-only hashes and keys for reports and admin review. Apart from the database so they can be tested alone.

function secret() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET is not set");
  return s;
}

/** A connection's address as a salted hash, so MESH can limit and count reporters without storing addresses. */
export function connectionHash(ip: string, salt = secret()) {
  return createHash("sha256").update(`${salt}:report:${ip.trim().toLowerCase()}`).digest("hex").slice(0, 32);
}

/** The connection's address from the request (Vercel puts the client first in x-forwarded-for). */
export function clientIp(headers: Headers) {
  return (headers.get("x-forwarded-for")?.split(",")[0] ?? headers.get("x-real-ip") ?? "unknown").trim();
}

/**
 * A key that lets an admin review any game, even a taken-down one: its play frame, data and cover.
 * Derived from the game id with the server secret, so it can't be guessed and is never stored.
 */
export function reviewKey(gameId: string, salt = secret()) {
  return createHmac("sha256", salt).update(`review:${gameId}`).digest("hex").slice(0, 40);
}
