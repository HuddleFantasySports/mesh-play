import Link from "next/link";
import { creatorsForPages, homeForPages } from "@/lib/home";
import { GameTile } from "./GameTile";
import { LineupCard, StreakBox, TodayLabel, WeekCard } from "./home/Today";
import { SiteFooter, SiteHeader } from "./SiteHeader";

export const revalidate = 60;

export default async function Home() {
  const [s, creators] = await Promise.all([
    homeForPages().catch(() => ({ lineup: [], popular: [], fresh: [] })),
    creatorsForPages().catch(() => []),
  ]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-12 px-4 pb-4 pt-6">
        {s.lineup.length === 0 ? (
          <header className="flex flex-col gap-4">
            <h1 className="d text-[clamp(44px,7vw,88px)]">Sports games anyone can build</h1>
            <p className="max-w-xl text-lg text-ink2">Play in seconds, no account needed. Have an idea? Describe it to your AI and it builds the game on MESH.</p>
            <div className="card text-ink2">No games published yet. <Link href="/build" className="font-extrabold text-ink">Build the first one</Link>.</div>
          </header>
        ) : (
          <section aria-labelledby="lineup" className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div className="flex flex-col gap-3">
                <TodayLabel />
                <h1 id="lineup" className="d text-[clamp(44px,7vw,88px)]">Today’s lineup</h1>
                <p className="max-w-xl text-ink2">Fresh sports games every day. Play in seconds, no account needed.</p>
              </div>
              <StreakBox />
            </div>
            <ul className={`grid grid-cols-1 gap-5 ${s.lineup.length >= 3 ? "md:grid-cols-3" : s.lineup.length === 2 ? "md:grid-cols-2" : ""}`}>
              {s.lineup.map((g, i) => (
                <li key={g.id} className="flex flex-col [&>a]:flex-1"><LineupCard g={g} index={i} total={s.lineup.length} /></li>
              ))}
            </ul>
          </section>
        )}

        {s.popular.length > 0 && (
          <section aria-labelledby="popular">
            <div className="mb-5 flex flex-col">
              <h2 id="popular" className="d text-[clamp(26px,3vw,34px)]">Everyone is playing</h2>
              <span className="text-ink2">The games with the most players this week.</span>
            </div>
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {s.popular.map((g, i) => <li key={g.id}><GameTile g={g} rank={i < 3 ? i + 1 : undefined} /></li>)}
            </ul>
          </section>
        )}

        {s.fresh.length > 0 && (
          <section aria-labelledby="fresh">
            <div className="mb-5 flex flex-col">
              <h2 id="fresh" className="d text-[clamp(26px,3vw,34px)]">New on MESH</h2>
              <span className="text-ink2">Published in the last two weeks.</span>
            </div>
            <ul className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {s.fresh.map((g) => <li key={g.id}><GameTile g={g} height={180} size={22} /></li>)}
            </ul>
          </section>
        )}

        {creators.length > 0 && (
          <section aria-labelledby="creators">
            <div className="mb-5 flex flex-col">
              <h2 id="creators" className="d text-[clamp(26px,3vw,34px)]">Creators</h2>
              <span className="text-ink2">The people making the games everyone is playing.</span>
            </div>
            <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
              {creators.map((c) => (
                <li key={c.handle} className="w-[220px] shrink-0 snap-start">
                  <Link href={`/u/${c.handle}`} className="card flex h-full flex-col gap-2 !p-5 no-underline">
                    <span aria-hidden="true" className="d grid h-12 w-12 place-items-center rounded-full bg-lime text-xl uppercase">{c.handle[0]}</span>
                    <b className="truncate">@{c.handle}</b>
                    {c.bio && <span className="line-clamp-2 text-[13px] text-ink2">{c.bio}</span>}
                    <span className="mt-auto text-[13px] font-bold">{c.games} {c.games === 1 ? "game" : "games"}{c.players > 0 ? ` · ${c.players.toLocaleString()} players this week` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-4 rounded-[28px] bg-lime p-8">
            <b className="text-sm">For creators</b>
            <span className="d text-[clamp(36px,4.2vw,52px)]">Got a game in your head?</span>
            <span className="max-w-md text-[17px] font-medium">Describe it to your AI. MESH hosts it, keeps score and gives you a link your group chat won’t stop playing.</span>
            <span className="mt-auto"><Link href="/build" className="btn">Start building</Link></span>
          </div>
          <WeekCard />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
