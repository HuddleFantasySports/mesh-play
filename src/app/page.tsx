import Link from "next/link";
import { feed } from "@/lib/games";
import { coverColors } from "@/lib/cover";
import { SiteFooter, SiteHeader } from "./SiteHeader";

export const revalidate = 60;

const plays = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "")}K plays` : n === 0 ? "New" : `${n} ${n === 1 ? "play" : "plays"}`);

export default async function Home() {
  const games = await feed().catch(() => []);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-4 pt-6">
        <header className="flex flex-col gap-4">
          <h1 className="d text-[clamp(44px,7vw,88px)]">Sports games anyone can build</h1>
          <p className="max-w-xl text-lg text-ink2">Play in seconds, no account needed. Have an idea? Describe it to your AI and it builds the game on MESH.</p>
        </header>

        <section aria-labelledby="popular">
          <div className="mb-5 flex flex-col">
            <h2 id="popular" className="d text-[clamp(26px,3vw,34px)]">Everyone is playing</h2>
            <span className="text-ink2">The most-played games on MESH.</span>
          </div>
          {games.length === 0 ? (
            <div className="card text-ink2">No games published yet. <Link href="/build" className="font-extrabold text-ink">Build the first one</Link>.</div>
          ) : (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((g) => {
                const c = coverColors(g.id);
                return (
                  <li key={g.id}>
                    <Link href={`/g/${g.slug}`} className="group flex flex-col gap-3 no-underline">
                      <div className={`cover ${c.light ? "cover-light" : ""} flex h-[220px] items-end p-5 transition-transform duration-200 group-hover:-translate-y-[3px]`} style={{ backgroundColor: c.bg, color: c.fg }}>
                        <span className="d text-[28px]">{g.title}</span>
                      </div>
                      <span className="flex flex-col gap-0.5 px-0.5">
                        {g.description && <span className="line-clamp-1 text-[13px] text-ink2">{g.description}</span>}
                        <span className="text-[13px] font-bold">{plays(g.plays)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-4 rounded-[28px] bg-lime p-8">
            <b className="text-sm">For creators</b>
            <span className="d text-[clamp(36px,4.2vw,52px)]">Got a game in your head?</span>
            <span className="max-w-md text-[17px] font-medium">Describe it to your AI. MESH hosts it, keeps score and gives you a link your group chat won’t stop playing.</span>
            <span className="mt-auto"><Link href="/build" className="btn">Start building</Link></span>
          </div>
          <div className="flex flex-col gap-4 rounded-[28px] bg-lilac p-8">
            <b className="text-sm">Your games</b>
            <span className="d text-[clamp(36px,4.2vw,52px)]">Streaks, scores, history.</span>
            <span className="max-w-md text-[17px] font-medium">Every MESH game you play on this device keeps your streak and your best results. No account needed.</span>
            <span className="mt-auto"><Link href="/me" className="btn">See your games</Link></span>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
