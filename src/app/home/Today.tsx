"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Overall } from "@/lib/player";
import { usePlayerRecord } from "../usePlayerRecord";

/** Today's date in the player's own time zone, short. Rendered after load so server and browser agree. */
export function TodayLabel() {
  const [s, setS] = useState("\u00a0");
  useEffect(() => setS(new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })), []);
  return <span>{s}</span>;
}

const Flame = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9z" fill="#FF6B2C" /></svg>
);

/** The MESH streak: days in a row this device played any game, and the last seven days. */
export function StreakBox() {
  const rec = usePlayerRecord();
  if (!rec || rec === "error") return null;
  return <Streak overall={rec.overall} />;
}

export function Streak({ overall }: { overall: Overall }) {
  return (
    <Link href="/me" className="inline-flex items-center gap-4 rounded-[12px] border border-line bg-card px-4 py-3 no-underline" aria-label={`${overall.streak.current}-day MESH streak. See your games.`}>
      <span className="flex flex-col">
        <span className="num flex items-center gap-1 text-[22px] font-semibold"><Flame />{overall.streak.current}</span>
        <span className="text-[12px] text-ink2">day streak</span>
      </span>
      <span className="flex gap-1.5" aria-hidden="true">
        {overall.week.map((d, i) => (
          <span key={d.day} className="num flex flex-col items-center gap-1 text-[10.5px] text-ink2">
            <i className={`block h-4 w-4 rounded-[4px] ${d.played ? "bg-lime" : "bg-surf"} ${i === 6 ? "outline outline-2 outline-offset-1 outline-ink" : ""}`} />
            {"SMTWTFS"[new Date(`${d.day}T12:00:00`).getDay()]}
          </span>
        ))}
      </span>
    </Link>
  );
}

/** Your week on MESH, once this device has played something; otherwise what keeping score means. */
export function WeekCard() {
  const rec = usePlayerRecord();
  const o = rec && rec !== "error" ? rec.overall : null;
  return (
    <div className="card flex flex-col gap-4 !p-7">
      <span className="eyebrow">Your week on MESH</span>
      {o ? (
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {[
            [o.playsThisWeek, o.playsThisWeek === 1 ? "round played" : "rounds played"],
            [o.gamesThisWeek, o.gamesThisWeek === 1 ? "game" : "different games"],
            [o.streak.current, "day streak"],
            [o.streak.best, "best streak"],
          ].map(([v, l]) => (
            <span key={String(l)} className="flex flex-col">
              <b className="num text-[clamp(30px,3.4vw,40px)] font-semibold leading-none">{v}</b>
              <span className="text-[14px] text-ink2">{l}</span>
            </span>
          ))}
        </div>
      ) : (
        <>
          <span className="d text-[clamp(34px,4vw,48px)]">Streaks, scores, history.</span>
          <span className="max-w-md text-[16px] text-ink2">Every MESH game you play on this device keeps your streak and your best results. No account needed.</span>
        </>
      )}
      <span className="mt-auto"><Link href="/me" className="btn btn-white">See your games</Link></span>
    </div>
  );
}
