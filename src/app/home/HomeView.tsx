"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { HomeGame } from "@/lib/home";
import { SPORT_LABEL, SPORTS, type Sport } from "@/lib/sport";
import { Cover } from "../Cover";
import { coverTone, GameTile } from "../GameTile";
import { Icon } from "../icons";
import { Deck } from "./Deck";

type Creator = { handle: string; bio: string; games: number; players: number };
type Sections = { top: HomeGame[]; lineup: HomeGame[]; popular: HomeGame[]; fresh: HomeGame[] };

/** The home page, as in V9: what MESH is with a deck of cards, then rows of games filtered by sport. */
export function HomeView({ s, all, creators }: { s: Sections; all: HomeGame[]; creators: Creator[] }) {
  const [sport, setSport] = useState<Sport | "all">("all");
  const present = useMemo(() => ([...SPORTS, "other"] as Sport[]).filter((x) => all.some((g) => (g.sport ?? "other") === x)), [all]);
  const rows = [
    { id: "today", title: "Daily games", games: s.lineup },
    { id: "fresh", title: "New this week", games: s.fresh },
    ...present.filter((x) => x !== "other").map((x) => ({ id: x, title: SPORT_LABEL[x], games: all.filter((g) => g.sport === x) })).filter((r) => r.games.length > 1),
  ].filter((r) => r.games.length > 0);

  return (
    <main className="overflow-x-clip pb-6">
      <section className="intro7">
        <div className="message7">
          <h1>Sports games.<br />Made by you.</h1>
          <p>Play and build with MESH. Describe a sports game to your AI and we host it for you. Invite friends or publish it for everyone to play.</p>
          <div className="buttons7">
            <Link className="btn btn-lime" href="/build"><Icon n="build" size={16} />Build a game</Link>
            <a className="btn btn-soft" href="#play">Play</a>
          </div>
        </div>
        <Deck game={s.lineup[0] ?? s.top[0] ?? null} />
      </section>

      <div className="rows">
        <div className="discover8" id="play"><h2 className="h2">Play</h2><Link href="/play">Browse all games</Link></div>
        {present.length > 1 && (
          <div className="chips2" role="group" aria-label="Filter games">
            {(["all", ...present] as const).map((k) => <button key={k} type="button" className="chip" aria-pressed={sport === k} onClick={() => setSport(k)}>{k === "all" ? "For you" : SPORT_LABEL[k]}</button>)}
          </div>
        )}
        {all.length === 0 ? (
          <div className="empty8 mb-10"><h2 className="h2">No games yet</h2><p>Be the first to put one here.</p><Link href="/build" className="btn btn-lime">Build a game</Link></div>
        ) : sport !== "all" ? (
          <div className="cgrid mb-12">{all.filter((g) => (g.sport ?? "other") === sport).map((g) => <GameTile key={g.id} g={g} />)}</div>
        ) : (
          <>
            <section className="rset">
              <RowHead id="r-top" title={s.top.length >= 10 ? "Top 10 this week" : "Top games this week"} />
              <div className="strip t10" id="r-top">
                {s.top.map((g, i) => (
                  <Link key={g.id} className="t10i" href={`/g/${g.slug}`} aria-label={`${i + 1}. ${g.title}`}>
                    <Rank n={i + 1} />
                    <span className={`pc ${coverTone(g)}`}><Cover id={g.id} title={g.title} cover={g.cover} mini className="art9 !absolute" /><span className="lt-t">{g.title}</span></span>
                  </Link>
                ))}
              </div>
            </section>
            {rows.map((r) => (
              <section key={r.id} className="rset">
                <RowHead id={`r-${r.id}`} title={r.title} />
                <div className="strip" id={`r-${r.id}`}>{r.games.map((g) => <GameTile key={g.id} g={g} />)}</div>
              </section>
            ))}
          </>
        )}

        {creators.length > 0 && (
          <section className="rset">
            <RowHead id="r-creators" title="Creators" />
            <ul className="rowscroll" id="r-creators">
              {creators.map((c) => (
                <li key={c.handle} className="w-[230px] shrink-0">
                  <Link href={`/u/${c.handle}`} className="flex h-full flex-col gap-2 rounded-[20px] bg-card p-5">
                    <span className="flex items-center gap-3"><span aria-hidden="true" className="av9 !h-11 !w-11 !text-[17px]">{c.handle[0]}</span><b className="min-w-0 truncate font-semibold">@{c.handle}</b></span>
                    {c.bio && <span className="line-clamp-2 text-[13.5px] text-ink2">{c.bio}</span>}
                    <span className="mt-auto text-[13px] text-ink2">{c.games} {c.games === 1 ? "game" : "games"}{c.players > 0 ? ` · ${c.players.toLocaleString()} players this week` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="makebar"><div><b>Make your own game</b><p>Tell Claude what you want to play and it builds the game with you. MESH hosts it and keeps score.</p></div><Link className="btn btn-lime" href="/build">Build a game</Link></section>
      </div>
    </main>
  );
}

function RowHead({ id, title }: { id: string; title: string }) {
  const move = (d: number) => { const el = document.getElementById(id); el?.scrollBy({ left: d * el.clientWidth * 0.85, behavior: "smooth" }); };
  return (
    <div className="rh">
      <h2 className="h2">{title}</h2>
      <span className="arr">
        <button type="button" className="ab" onClick={() => move(-1)} aria-label={`Scroll ${title} left`}><Icon n="back" size={15} /></button>
        <button type="button" className="ab" onClick={() => move(1)} aria-label={`Scroll ${title} right`}><Icon n="fwd" size={15} /></button>
      </span>
    </div>
  );
}

/** The big outlined number behind each top-10 poster. */
function Rank({ n }: { n: number }) {
  const w = n > 9 ? 210 : 120;
  return (
    <svg className="rk" viewBox={`0 0 ${w} 200`} aria-hidden="true">
      <defs><linearGradient id={`rk${n}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3aa58f" /><stop offset="1" stopColor="#8f86e8" /></linearGradient></defs>
      <text x={w - 4} y="190" textAnchor="end" fontFamily="ui-rounded,'SF Pro Rounded',-apple-system,Helvetica,Arial" fontWeight="800" fontSize="230" letterSpacing="-14" fill="none" stroke={`url(#rk${n})`} strokeWidth="5">{n}</text>
    </svg>
  );
}
