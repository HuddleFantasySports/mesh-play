"use client";
import { useState } from "react";
import type { HomeGame } from "@/lib/home";
import { SPORT_LABEL, SPORTS, type Sport } from "@/lib/sport";
import { GameTile } from "../GameTile";

/** Every game, searchable by name, creator or sport. */
export function Explore({ games }: { games: HomeGame[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Sport | "all" | "daily">("all");
  const cats: [typeof cat, string][] = [
    ["all", "All games"],
    ["daily", "Daily"],
    ...([...SPORTS, "other"] as Sport[]).filter((s) => games.some((g) => (g.sport ?? "other") === s)).map((s): [Sport, string] => [s, SPORT_LABEL[s]]),
  ];
  const find = q.trim().toLowerCase();
  const list = games.filter((g) =>
    (cat === "all" || (cat === "daily" ? g.cadence === "daily" : (g.sport ?? "other") === cat)) &&
    [g.title, g.description, g.by ?? "", SPORT_LABEL[g.sport ?? "other"]].join(" ").toLowerCase().includes(find));
  return (
    <>
      <input type="search" className="find8" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by game, creator or sport" aria-label="Find games" />
      <div className="chips2" role="group" aria-label="Filter games">
        {cats.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>)}
      </div>
      {list.length ? <div className="cgrid">{list.map((g) => <GameTile key={g.id} g={g} />)}</div> : <p className="text-ink2">No games match. Try another sport or clear your search.</p>}
    </>
  );
}
