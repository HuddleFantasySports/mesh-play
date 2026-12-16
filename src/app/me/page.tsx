import { homeForPages } from "@/lib/home";
import { SiteFooter, SiteHeader } from "../SiteHeader";
import { MyGames } from "./MyGames";

export const metadata = { title: "Your games · MESH", robots: { index: false } };
export const revalidate = 60;

export default async function MePage() {
  const lineup = (await homeForPages().catch(() => null))?.lineup ?? [];
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pt-6">
        <header className="flex flex-col gap-3">
          <span className="font-bold text-ink2">On this device</span>
          <h1 className="d text-[clamp(44px,6.6vw,84px)]">Your games</h1>
          <p className="max-w-xl text-ink2">Every MESH game you’ve played here, with your streaks and scores. No account needed: they live with this browser.</p>
        </header>
        <MyGames lineup={lineup} />
      </main>
      <SiteFooter />
    </>
  );
}
