import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AGE_BLOCK_COOKIE, UNDER_AGE_MESSAGE } from "@/lib/age";
import { hasAge } from "@/lib/ages";
import { currentUser } from "@/lib/session";
import { Logo } from "../SiteHeader";
import { AgeForm } from "./AgeForm";

export const metadata = { title: "One more thing · MESH", robots: { index: false } };
export const dynamic = "force-dynamic";

const safeNext = (n: string | undefined) => (n && /^\/(?!\/)/.test(n) && !n.includes("\\") ? n : "/studio");

export default async function AgePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const u = await currentUser();
  // Just told they're too young (their account is gone): say so here instead of sending them to sign in.
  if (!u && (await cookies()).get(AGE_BLOCK_COOKIE)?.value === "1") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
        <Logo />
        <div className="card flex flex-col gap-4 !rounded-[28px] !p-7" role="status">
          <h1 className="d text-[30px]">Thanks for checking</h1>
          <p className="text-ink2">{UNDER_AGE_MESSAGE}</p>
          <Link href="/" className="btn self-start">Play games</Link>
        </div>
      </main>
    );
  }
  if (!u) redirect(`/login?next=${encodeURIComponent(`/age?next=${encodeURIComponent(next)}`)}`);
  if (await hasAge(u.id)) redirect(next);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
      <Logo />
      <div className="card flex flex-col gap-5 !rounded-[28px] !p-7">
        <div className="flex flex-col gap-2">
          <h1 className="d text-[34px]">One more thing</h1>
          <p className="text-ink2">MESH asks every creator for their birth month and year. It&rsquo;s only used to check age, and nobody else sees it.</p>
        </div>
        <AgeForm next={next} />
        <p className="text-[13px] text-ink2">Signed in as {u.email}. <Link href="/rules" className="font-semibold text-ink">What&rsquo;s allowed on MESH</Link></p>
      </div>
    </main>
  );
}
