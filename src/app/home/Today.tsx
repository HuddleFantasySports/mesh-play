"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { coverColors } from "@/lib/cover";
import type { HomeGame } from "@/lib/home";
import type { Overall } from "@/lib/player";
import { usePlayerRecord } from "../usePlayerRecord";
import { playsLabel } from "../GameTile";

/** Today's date in the player's own time zone. Rendered after load so server and browser agree. */
export function TodayLabel() {
  const [s, setS] = useState("\u00a0");
  useEffect(() => setS(new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })), []);
  return <span className="font-bold text-ink2">{s}</span>;
}

const Flame = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9z" fill="#FF6B2C" /></svg>
);

/** The MESH streak: days in a row this device played any game, and the last seven days. */
export function StreakBox() {
  const rec = usePlayerRecord();
  if (!rec || rec === "error") return null;
  return <Streak overall={rec.overall} />;
}

export function Streak({ overall }: { overall: Overall }) {
  return (
    <Link href="/me" className="flex items-center gap-5 rounded-[22px] bg-white px-5 py-4 no-underline" aria-label={`${overall.streak.current}-day MESH streak. See your games.`}>
      <span className="flex flex-col">
        <span className="d flex items-center gap-1.5 text-[28px] tabular-nums"><Flame />{overall.streak.current}</span>
        <span className="text-[13px] font-semibold text-ink2">day streak</span>
      </span>
      <span className="flex gap-1.5" aria-hidden="true">
        {overall.week.map((d, i) => (
          <span key={d.day} className="flex flex-col items-center gap-1 text-[11px] font-bold text-ink2">
            <i className={`block h-5 w-5 rounded-full ${d.played ? "bg-lime shadow-[inset_0_0_0_1.5px_#0e0f12]" : "bg-surf"} ${i === 6 ? "outline outline-2 outline-offset-1 outline-ink" : ""}`} />
            {"SMTWTFS"[new Date(`${d.day}T12:00:00`).getDay()]}
          </span>
        ))}
      </span>
    </Link>
  );
}

/** One of today's three games. Shows "Played" and your result once this device has played it today. */
export function LineupCard({ g, index, total }: { g: HomeGame; index: number; total: number }) {
  const rec = usePlayerRecord();
  const mine = rec && rec !== "error" ? rec.games.find((x) => x.id === g.id)?.today ?? null : null;
  const c = coverColors(g.id);
  const line = mine
    ? mine.summary?.split("\n").find((l) => l.trim())?.trim() || `You scored ${mine.score ?? 0}${mine.maxScore ? `/${mine.maxScore}` : ""}`
    : g.description;
  return (
    <Link href={`/g/${g.slug}`} className={`cover ${c.light ? "cover-light" : ""} group flex min-h-[300px] flex-col p-6 no-underline transition-transform duration-200 hover:-translate-y-[3px]`} style={{ backgroundColor: c.bg, color: c.fg }}>
      <span className="flex items-center justify-between gap-3">
        <b className="text-sm">Game {index + 1} of {total}</b>
        <span className="pill" style={mine ? { background: "rgba(127,127,127,.22)", color: c.fg } : { background: "#0E0F12", color: "#fff" }}>
          {mine ? "Played" : g.cadence === "daily" ? "New today" : "Play any time"}
        </span>
      </span>
      <span className="d mt-auto pt-10 text-[clamp(32px,3.4vw,44px)]">{g.title}</span>
      {line && <span className="mt-3 line-clamp-2 font-semibold">{line}</span>}
      <span className="mt-1 text-sm opacity-85">{g.playersToday > 0 ? `${g.playersToday.toLocaleString()} playing today` : playsLabel(g.plays)}</span>
      <span className="mt-5 flex items-center gap-3">
        <span className={`btn ${c.light ? "" : "btn-white"}`}>{mine ? "See your result" : "Play now"}</span>
      </span>
    </Link>
  );
}

/** Your week on MESH, once this device has played something; otherwise what keeping score means. */
export function WeekCard() {
  const rec = usePlayerRecord();
  const o = rec && rec !== "error" ? rec.overall : null;
  return (
    <div className="flex flex-col gap-4 rounded-[28px] bg-lilac p-8">
      <b className="text-sm">Your week on MESH</b>
      {o ? (
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {[
            [o.playsThisWeek, o.playsThisWeek === 1 ? "round played" : "rounds played"],
            [o.gamesThisWeek, o.gamesThisWeek === 1 ? "game" : "different games"],
            [o.streak.current, "day streak"],
            [o.streak.best, "best streak"],
          ].map(([v, l]) => (
            <span key={String(l)} className="flex flex-col">
              <b className="d text-[clamp(36px,4vw,48px)] tabular-nums">{v}</b>
              <span className="font-semibold">{l}</span>
            </span>
          ))}
        </div>
      ) : (
        <>
          <span className="d text-[clamp(36px,4.2vw,52px)]">Streaks, scores, history.</span>
          <span className="max-w-md text-[17px] font-medium">Every MESH game you play on this device keeps your streak and your best results. No account needed.</span>
        </>
      )}
      <span className="mt-auto"><Link href="/me" className="btn">See your games</Link></span>
    </div>
  );
}
