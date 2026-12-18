import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { isAdmin, isBanned } from "./admin";
import { hasAge } from "./ages";

/** The signed-in MESH account, or null. Reads cookies, so pages that call it are rendered per request. */
export async function currentUser() {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  // Suspending an account ends its sessions; this covers any that were still in flight.
  if (await isBanned(s.user.id)) return null;
  return s.user;
}

/** The signed-in creator; anyone else goes to sign in and comes back to `back`. */
export async function requireCreator(back: string) {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(back)}`);
  // Every creator answers the age question once (Google sign-ups and older accounts get it here).
  if (!(await hasAge(u.id))) redirect(`/age?next=${encodeURIComponent(back)}`);
  return u;
}

/** For MESH admin pages: signs people in, then says whether they're an admin (pages show non-admins how to become one). */
export async function requireAdmin(back: string) {
  const user = await requireCreator(back);
  return { user, admin: isAdmin(user.id) };
}
