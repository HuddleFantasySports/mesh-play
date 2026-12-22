"use client";
/* eslint-disable @next/next/no-img-element -- fixed artwork, already sized */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { HomeGame } from "@/lib/home";
import { Cover } from "../Cover";
import { Icon } from "../icons";
import { usePlayerRecord } from "../usePlayerRecord";

const VERBS = ["Play", "Keep score", "Build"];

/** V9's three fanned cards: today's game, this player's streak, and building with an AI. They turn on their own until touched. */
export function Deck({ game }: { game: HomeGame | null }) {
  const router = useRouter();
  const [front, setFront] = useState(0);
  const [auto, setAuto] = useState(false);
  const [still, setStill] = useState(true); // the player asked for less motion
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const rec = usePlayerRecord();
  const o = rec && rec !== "error" ? rec.overall : null;

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(calm);
    setAuto(!calm);
  }, []);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => {
      if (document.hidden || box.current?.matches(":hover, :focus-within")) return;
      setFront((k) => (k + 1) % 3);
    }, 4600);
    return () => clearInterval(t);
  }, [auto]);

  const show = (k: number) => { setAuto(false); setFront((k + 3) % 3); };
  const tap = (k: number, href: string) => (k === front ? router.push(href) : show(k));
  const card = (k: number, cls: string, label: string, href: string) => ({
    type: "button" as const,
    className: `panel9 ${cls}`,
    "data-pos": [0, 1, -1][(k - front + 3) % 3],
    "aria-label": label,
    onClick: () => tap(k, href),
  });

  return (
    <div className="showroom7" role="group" aria-label="How MESH works">
      <div
        ref={box}
        className="deck7"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const s = touch.current, t = e.changedTouches[0];
          if (s && Math.abs(s.x - t.clientX) > 45 && Math.abs(s.x - t.clientX) > Math.abs(s.y - t.clientY)) show(front + Math.sign(s.x - t.clientX));
        }}
      >
        <button {...card(0, "play9", game ? `Play ${game.title}` : "Play games on MESH", game ? `/g/${game.slug}` : "/play")}>
          {game ? <Cover id={game.id} title={game.title} cover={game.cover} mini className="art9 !absolute" /> : <img alt="" className="art9" src="/art/coast.webp" />}
          <span className="game9 block">
            <small>{game?.cadence === "daily" ? "New today" : "Play now"}</small>
            <strong>{game?.title ?? "Sports games for every day"}</strong>
            <span className="say9">{game?.description || "Play in seconds. No account needed."}</span>
            <b><Icon n="play" size={14} />Play</b>
          </span>
        </button>
        <button {...card(1, "keep9", "See your games and streaks", "/me")}>
          <small>Your MESH streak</small>
          <strong>{o && o.streak.current > 0 ? `${o.streak.current} ${o.streak.current === 1 ? "day" : "days"}` : "Start today"}</strong>
          <span className="week9">{week(o?.week).map((d) => <span key={d.key}><i className={d.played ? "on9" : ""} />{d.label}</span>)}</span>
          <span className="read9"><span>{o ? `${o.playsThisWeek} ${o.playsThisWeek === 1 ? "round" : "rounds"} this week` : "Scores save on this device"}</span><b>My games ›</b></span>
        </button>
        <button {...card(2, "build9", "Build a game with your AI", "/build")}>
          <span className="chat9">“Build a daily golf game. Show one famous hole, three guesses to name the course.”</span>
          <span className="signal9"><img src="/art/logo.webp" alt="MESH" /><span>Hosting</span><span>Scores and streaks</span></span>
          <span className="created9"><img src="/art/coast.webp" alt="" /><span><small>Ready to share</small><strong>Name That Hole</strong></span></span>
        </button>
      </div>
      <div className="tabs9">
        {[2, 0, 1].map((k) => <button key={k} type="button" aria-pressed={k === front} onClick={() => show(k)}>{VERBS[k]}</button>)}
        {!still && <button type="button" className="cycle9" aria-label={auto ? "Pause cards" : "Play cards"} onClick={() => setAuto(!auto)}><Icon n={auto ? "pause" : "play"} size={13} /></button>}
      </div>
    </div>
  );
}

/** The last seven days as letters and squares; blank squares until this device has a record. */
function week(days?: { day: string; played: boolean }[]) {
  if (!days) return [..."SMTWTFS"].map((label, i) => ({ key: String(i), label, played: false }));
  return days.map((d) => ({ key: d.day, label: "SMTWTFS"[new Date(`${d.day}T12:00:00`).getDay()], played: d.played }));
}
