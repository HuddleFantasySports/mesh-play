import Link from "next/link";
import { getProfile } from "@/lib/creators";
import { APP_URL } from "@/lib/env";
import { requireCreator } from "@/lib/session";
import { ProfileForm } from "./ProfileForm";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireCreator("/studio/profile");
  const p = await getProfile(user.id);
  return (
    <>
      <header className="flex flex-col gap-3">
        <span className="font-bold text-ink2">Signed in as {user.email}</span>
        <h1 className="d text-[clamp(40px,6vw,72px)]">Profile</h1>
        <p className="max-w-xl text-ink2">Pick a handle and players see “by @you” on your games, with a page listing all of them. {p && <Link href={`/u/${p.handle}`} className="font-bold text-ink">See your page</Link>}</p>
      </header>
      <ProfileForm handle={p?.handle ?? ""} bio={p?.bio ?? ""} origin={APP_URL.replace(/^https?:\/\//, "")} />
      <div className="h-6" />
    </>
  );
}
