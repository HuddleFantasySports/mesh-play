"use client";
import Link from "next/link";
import { coverColors } from "@/lib/cover";
import type { HomeGame } from "@/lib/home";
import type { PlayerRecord } from "@/lib/player";
import { Streak } from "../home/Today";
import { usePlayerRecord } from "../usePlayerRecord";

export function MyGames({ lineup }: { lineup: HomeGame[] }) {
  const rec = usePlayerRecord();
  if (rec === "error") return <p className="card text-ink2">Couldn’t load your games. Try again in a moment.</p>;
  if (rec === undefined) return <p className="card text-ink2">Loading…</p>;
  if (!rec)
    return (
      <>
        <div className="card flex flex-col items-start gap-3">
          <span className="d text-[26px]">Nothing played yet</span>
          <span className="text-ink2">Play any MESH game and your streak and scores show up here.</span>
          <Link href="/" className="btn">Find a game</Link>
        </div>
        <LineupProgress lineup={lineup} rec={null} />
      </>
    );
  const o = rec.overall;
  return (
    <>
      <section className="grid gap-4 md:grid-cols-[auto_1fr]" aria-label="Your record on MESH">
        <Streak overall={o} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["This week", o.playsThisWeek, o.playsThisWeek === 1 ? "round" : "rounds"],
            ["Games", o.gamesPlayed, "played here"],
            ["Best streak", o.streak.best, o.streak.best === 1 ? "day" : "days"],
            ["Days played", o.daysPlayed, "all time"],
          ].map(([l, v, u]) => (
            <span key={l} className="card flex flex-col !px-4 !py-3">
              <span className="text-xs font-bold text-ink2">{l}</span>
              <b className="d text-[28px] tabular-nums">{v}</b>
              <span className="text-xs font-semibold text-ink2">{u}</span>
            </span>
          ))}
        </div>
      </section>
      <LineupProgress lineup={lineup} rec={rec} />
      <section aria-labelledby="every" className="flex flex-col gap-4">
        <h2 id="every" className="d text-[clamp(24px,3vw,30px)]">Every game you’ve played</h2>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rec.games.map((g) => {
            const c = coverColors(g.id);
            return (
              <li key={g.slug}>
                <Link href={`/g/${g.slug}`} className="card flex flex-col gap-4 no-underline transition-transform duration-200 hover:-translate-y-[2px]">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="cover h-[52px] w-[52px] shrink-0 !rounded-[14px]" style={{ backgroundColor: c.bg }} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="d truncate text-[22px]">{g.title}</span>
                      <span className="text-xs font-bold text-ink2">{g.today ? "Played today" : g.lastPlayed ? `Last played ${ago(g.lastPlayed)}` : ""}</span>
                    </span>
                    {g.streak.current > 0 && <span className="pill shrink-0 bg-lime">{g.streak.current}-day streak</span>}
                  </div>
                  <Days days={g.days} week={o.week.map((d) => d.day)} />
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      ["Played", g.played],
                      ["Best", g.best ?? "–"],
                      ["Avg", g.average === null ? "–" : `${g.average}%`],
                      ["Longest", g.streak.best],
                    ].map(([l, v]) => (
                      <span key={l} className="rounded-[14px] bg-surf px-3 py-2">
                        <b className="d block text-xl tabular-nums">{v}</b>
                        <span className="text-xs font-bold text-ink2">{l}</span>
                      </span>
                    ))}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/** Today's lineup: which of the three this device has played. */
function LineupProgress({ lineup, rec }: { lineup: HomeGame[]; rec: PlayerRecord | null }) {
  if (!lineup.length) return null;
  const done = lineup.filter((g) => rec?.games.some((x) => x.id === g.id && x.today));
  return (
    <section aria-labelledby="todays" className="card flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="todays" className="d text-[24px]">Today’s lineup</h2>
        <span className="text-sm font-bold text-ink2">{done.length === lineup.length ? "All done. Back tomorrow." : `${done.length} of ${lineup.length} played`}</span>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {lineup.map((g) => {
          const c = coverColors(g.id);
          const played = done.includes(g);
          return (
            <li key={g.id}>
              <Link href={`/g/${g.slug}`} className="flex items-center gap-3 rounded-[16px] bg-surf p-2.5 pr-4 no-underline">
                <span aria-hidden="true" className="cover h-11 w-11 shrink-0 !rounded-[12px]" style={{ backgroundColor: c.bg }} />
                <span className="min-w-0 flex-1 truncate font-bold">{g.title}</span>
                <span className={`pill shrink-0 ${played ? "bg-lime" : "!bg-ink text-white"}`}>{played ? "Played" : "Play"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The last 14 days in one game, oldest first, as squares. */
function Days({ days, week }: { days: string[]; week: string[] }) {
  const today = week[week.length - 1];
  const list: string[] = [];
  const d = new Date(`${today}T12:00:00Z`);
  for (let i = 0; i < 14; i++) {
    list.unshift(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  const set = new Set(days);
  return (
    <span className="flex gap-1" role="img" aria-label={`Played on ${list.filter((x) => set.has(x)).length} of the last 14 days`}>
      {list.map((x) => <i key={x} className={`block h-3 flex-1 rounded-[3px] ${set.has(x) ? "bg-green" : "bg-surf"}`} />)}
    </span>
  );
}

function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 30 ? `${days} days ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
