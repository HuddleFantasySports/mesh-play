"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { localDay, playerId } from "@/lib/player";

type Game = {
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

  if (failed) return <p className="rounded-2xl bg-white/5 p-4 text-white/60">Couldn’t load your games. Try again in a moment.</p>;
  if (!games) return <p className="rounded-2xl bg-white/5 p-4 text-white/60">Loading…</p>;
  if (!games.length)
    return (
      <p className="rounded-2xl bg-white/5 p-4 text-white/60">
        No games yet. <Link href="/" className="font-semibold text-white underline-offset-4 hover:underline">Find one to play</Link>.
      </p>
    );

  return (
    <ul className="flex flex-col gap-2">
      {games.map((g) => (
        <li key={g.slug}>
          <Link href={`/g/${g.slug}`} className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4 hover:bg-white/10">
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 truncate font-semibold">{g.title}</p>
              {g.streak.current > 0 && <span className="shrink-0 rounded-full bg-[#c9b8ff] px-2 py-0.5 text-xs font-bold text-black">{g.streak.current} day streak</span>}
            </div>
            <div className="flex gap-6 text-sm text-white/60">
              <span><b className="text-white tabular-nums">{g.played}</b> played</span>
              <span>Best <b className="text-white tabular-nums">{g.best ?? "–"}</b></span>
              {g.average !== null && <span>Avg <b className="text-white tabular-nums">{g.average}%</b></span>}
              <span>Longest streak <b className="text-white tabular-nums">{g.streak.best}</b></span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
