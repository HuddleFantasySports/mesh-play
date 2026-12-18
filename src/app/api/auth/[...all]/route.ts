import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { clientIp, connectionHash } from "@/lib/moderation-keys";
import { hit } from "@/lib/ratelimit";
import type { LimitName } from "@/lib/limits";

const handler = toNextJsHandler(auth);

/** Says no the way the sign-in page and auth clients expect (better-auth's error shape). */
function tooMany(message: string, retryAfter: number) {
  return Response.json({ message, code: "RATE_LIMITED" }, { status: 429, headers: { "retry-after": String(retryAfter), "cache-control": "no-store" } });
}

// Slows down account spam and password guessing before better-auth sees the request.
export async function POST(req: Request) {
  const path = new URL(req.url).pathname;
  const ip = connectionHash(clientIp(req.headers));
  const checks: [LimitName, string][] = [];
  if (path.endsWith("/sign-up/email")) checks.push(["signUp", ip]);
  else if (path.includes("/sign-in/")) {
    checks.push(["signInIp", ip]);
    const body = (await req.clone().json().catch(() => null)) as { email?: unknown } | null;
    if (typeof body?.email === "string") checks.push(["signInEmail", connectionHash(body.email.trim().toLowerCase())]);
  } else if (path.endsWith("/register")) checks.push(["appRegister", ip]);
  else checks.push(["authOther", ip]);
  for (const [name, who] of checks) {
    const r = await hit(name, who);
    if (!r.ok) return tooMany(r.message, r.retryAfter);
  }
  return handler.POST(req);
}

export const GET = handler.GET;
