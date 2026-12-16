"use client";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";

/** "Your studio" for a signed-in creator, "Sign in" for anyone else. */
export function StudioLink() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className="btn btn-white btn-sm invisible" aria-hidden="true">Sign in</span>;
  return data ? <Link href="/studio" className="btn btn-lime btn-sm">Your studio</Link> : <Link href="/login?next=/studio" className="btn btn-white btn-sm">Sign in</Link>;
}
