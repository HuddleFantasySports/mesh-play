"use client";
import { useEffect, useState } from "react";
import type { TileGame } from "./GameTile";

// Games this device saved with the heart. Kept in the browser, like play history without an account.
const KEY = "mesh:favorites";

function read(): TileGame[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((g): g is TileGame => typeof g?.id === "string" && typeof g.slug === "string" && typeof g.title === "string") : [];
  } catch {
    return [];
  }
}

export function useFavorites() {
  const [list, setList] = useState<TileGame[]>([]);
  useEffect(() => setList(read()), []);
  /** Adds or removes a game; returns whether it's now a favorite. */
  const toggle = (g: TileGame) => {
    const now = read();
    const on = !now.some((x) => x.id === g.id);
    const next = on ? [g, ...now].slice(0, 200) : now.filter((x) => x.id !== g.id);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: lasts until the page closes */ }
    setList(next);
    return on;
  };
  return { list, has: (id: string) => list.some((g) => g.id === id), toggle };
}
