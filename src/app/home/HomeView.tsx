"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { HomeGame } from "@/lib/home";
import { SPORT_LABEL, SPORTS, type Sport } from "@/lib/sport";
import { Cover } from "../Cover";
import { GameTile, tileLine } from "../GameTile";
import { SiteHeader } from "../SiteHeader";
import { StreakBox, TodayLabel, WeekCard } from "./Today";

type Creator = { handle: string; bio: string; games: number; players: number };
type Sections = { lineup: HomeGame[]; popular: HomeGame[]; fresh: HomeGame[] };

/** The home page: sport tabs, today's featured game, then rows of covers. Tabs filter every row. */
export function HomeView({ s, creators }: { s: Sections; creators: Creator[] }) {
  const [sport, setSport] = useState<Sport | "all">("all");
  const all = useMemo(() => [...s.lineup, ...s.popular, ...s.fresh], [s]);
  const present = SPORTS.filter((x) => all.some((g) => g.sport === x));
  const tabs: (Sport | "all")[] = present.length ? ["all", ...present, ...(all.some((g) => !g.sport || g.sport === "other") ? (["other"] as const) : [])] : [];
  const keep = (list: HomeGame[]) => (sport === "all" ? list : list.filter((g) => (g.sport ?? "other") === sport));
  const lineup = keep(s.lineup);
  const popular = keep(s.popular);
  const fresh = keep(s.fresh);
  const hero = lineup[0] ?? popular[0] ?? null;
  const rows = [
    { id: "today", title: sport === "all" ? "Today" : `${SPORT_LABEL[sport]} today`, games: lineup.filter((g) => g !== hero) },
    { id: "popular", title: "Everyone is playing", games: popular.filter((g) => g !== hero), ranked: true },
    { id: "fresh", title: "New this week", games: fresh.filter((g) => g !== hero) },
  ].filter((r) => r.games.length > 0);

  const tabBar = tabs.length > 1 && (
    <div role="tablist" aria-label="Sport" className="flex h-full gap-5">
      {tabs.map((t) => (
        <button key={t} type="button" role="tab" aria-selected={sport === t} onClick={() => setSport(t)}
          className={`h-full shrink-0 text-[15px] font-semibold ${sport === t ? "text-ink shadow-[inset_0_-2px_0_var(--color-ink)]" : "text-ink2 hover:text-ink"}`}>
          {t === "all" ? "All" : SPORT_LABEL[t]}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <SiteHeader tabs={tabBar || undefined} />
      <main className="mx-auto flex max-w-[1280px] flex-col gap-12 px-4 pb-4 pt-7 md:px-7">
        {!hero ? (
          <section className="flex flex-col gap-5 border-b border-line pb-10">
            <span className="eyebrow"><TodayLabel /></span>
            <h1 className="d text-[clamp(56px,9vw,120px)]">{all.length ? "Nothing here yet" : "Sports games anyone can build"}</h1>
            <p className="max-w-xl text-lg text-ink2">{all.length ? "No games for this sport today. Try another tab." : "Play in seconds, no account needed. Have an idea? Describe it to your AI and it builds the game on MESH."}</p>
            {!all.length && <span><Link href="/build" className="btn btn-lime">Build the first one</Link></span>}
          </section>
        ) : (
          <section aria-labelledby="hero" className="grid items-end gap-8 border-b border-line pb-10 md:grid-cols-2 md:gap-10">
            <div className="flex flex-col gap-4">
              <span className="eyebrow flex flex-wrap gap-3">
                <TodayLabel />
                <span>{hero.cadence === "daily" ? "New today" : "Play any time"}</span>
                {hero.sport && hero.sport !== "other" && <span>{SPORT_LABEL[hero.sport]}</span>}
              </span>
              <h1 id="hero" className="d text-[clamp(56px,8.4vw,120px)]">{hero.title}</h1>
              {hero.description && <p className="max-w-md text-[18px] leading-snug text-ink2">{hero.description}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <Link href={`/g/${hero.slug}`} className="btn btn-lime h-12 px-6 text-[16px]">Play now</Link>
                <span className="text-[14px] text-ink2">{tileLine(hero)}</span>
              </div>
              <div className="pt-2"><StreakBox /></div>
            </div>
            <Link href={`/g/${hero.slug}`} aria-label={`Play ${hero.title}`} className="hidden no-underline md:block md:justify-self-end md:w-full md:max-w-[440px]">
              <Cover id={hero.id} title={hero.title} cover={hero.cover} mini className="aspect-square w-full rounded-[16px]" />
            </Link>
          </section>
        )}

        {rows.map((r) => (
          <section key={r.id} aria-labelledby={`row-${r.id}`} className="flex flex-col gap-4">
            <h2 id={`row-${r.id}`} className="d text-[clamp(28px,3vw,34px)]">{r.title}</h2>
            <ul className="rowscroll -mx-4 px-4 scroll-px-4 md:mx-0 md:px-0 md:scroll-px-0">
              {r.games.map((g, i) => (
                <li key={g.id} className="w-[46vw] max-w-[220px] shrink-0 sm:w-[200px] lg:w-[220px]"><GameTile g={g} rank={r.ranked && i < 3 ? i + 1 : undefined} /></li>
              ))}
            </ul>
          </section>
        ))}

        {creators.length > 0 && (
          <section aria-labelledby="creators" className="flex flex-col gap-4">
            <h2 id="creators" className="d text-[clamp(28px,3vw,34px)]">Creators</h2>
            <ul className="rowscroll -mx-4 px-4 scroll-px-4 md:mx-0 md:px-0 md:scroll-px-0">
              {creators.map((c) => (
                <li key={c.handle} className="w-[220px] shrink-0">
                  <Link href={`/u/${c.handle}`} className="card flex h-full flex-col gap-2 !p-4 no-underline hover:border-line2">
                    <span aria-hidden="true" className="d grid h-11 w-11 place-items-center rounded-full bg-lime text-[22px] text-[#0b0c0e]">{c.handle[0]}</span>
                    <b className="truncate font-semibold">@{c.handle}</b>
                    {c.bio && <span className="line-clamp-2 text-[13px] text-ink2">{c.bio}</span>}
                    <span className="num mt-auto text-[12.5px] text-ink2">{c.games} {c.games === 1 ? "game" : "games"}{c.players > 0 ? ` · ${c.players.toLocaleString()} players this week` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4 rounded-[14px] bg-lime p-7 text-[#0b0c0e]">
            <span className="eyebrow !text-[#3d4a12]">For creators</span>
            <span className="d text-[clamp(34px,4vw,48px)]">Got a game in your head?</span>
            <span className="max-w-md text-[16px] font-medium">Describe it to Claude. MESH builds it, hosts it, keeps score and gives you a link your group chat won’t stop playing.</span>
            <span className="mt-auto"><Link href="/build" className="btn !bg-[#0b0c0e] !text-white">Start building</Link></span>
          </div>
          <WeekCard />
        </section>
      </main>
    </>
  );
}
