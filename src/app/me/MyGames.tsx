"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { localDay, playerId } from "@/lib/player";
import { coverColors } from "@/lib/cover";

type Game = {
  id?: string;
  slug: string;
  title: string;
  played: number;
  best: number | null;
  average: number | null;
  streak: { current: number; best: number };
  lastPlayed: string | null;
  recent: { day: string; score: number | null; maxScore: number | null }[];
};

export function MyGames() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const id = playerId();
    if (!id) return setGames([]);
    fetch(`/api/players/${id}/games?today=${localDay()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { games: Game[] }) => setGames(d.games))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="card text-ink2">Couldn’t load your games. Try again in a moment.</p>;
  if (!games) return <p className="card text-ink2">Loading…</p>;
  if (!games.length)
    return (
      <div className="card flex flex-col items-start gap-3">
        <span className="d text-[26px]">Nothing played yet</span>
        <span className="text-ink2">Play any MESH game and your streak and scores show up here.</span>
        <Link href="/" className="btn">Find a game</Link>
      </div>
    );

  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {games.map((g) => {
        const c = coverColors(g.id ?? g.slug);
        return (
          <li key={g.slug}>
            <Link href={`/g/${g.slug}`} className="card flex flex-col gap-4 no-underline transition-transform duration-200 hover:-translate-y-[2px]">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="cover h-[52px] w-[52px] shrink-0 !rounded-[14px]" style={{ backgroundColor: c.bg }} />
                <span className="d min-w-0 flex-1 truncate text-[22px]">{g.title}</span>
                {g.streak.current > 0 && <span className="pill shrink-0 bg-lime">{g.streak.current}-day streak</span>}
              </div>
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
  );
}
