import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** The signed-in MESH account, or null. Reads cookies, so pages that call it are rendered per request. */
export async function currentUser() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s?.user ?? null;
}

/** The signed-in creator; anyone else goes to sign in and comes back to `back`. */
export async function requireCreator(back: string) {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(back)}`);
  return u;
}
