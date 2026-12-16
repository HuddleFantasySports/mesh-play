"use client";
import { useEffect, useState } from "react";
import { localDay, playerId, type PlayerRecord } from "@/lib/player";

// This device's record across MESH. Several parts of a page show it, so it's fetched once per page load.
let pending: Promise<PlayerRecord | null> | null = null;

function load(): Promise<PlayerRecord | null> {
  const id = playerId();
  if (!id) return Promise.resolve(null);
  return (pending ??= fetch(`/api/players/${id}/games?today=${localDay()}`)
    .then((r) => (r.ok ? (r.json() as Promise<PlayerRecord>) : Promise.reject(r.status)))
    .catch((e) => {
      pending = null;
      throw e;
    }));
}

/** undefined while loading, null when this device has no record (or storage is blocked), "error" if it couldn't load. */
export function usePlayerRecord() {
  const [rec, setRec] = useState<PlayerRecord | null | undefined | "error">(undefined);
  useEffect(() => {
    let on = true;
    load().then((r) => on && setRec(r && r.games.length ? r : null), () => on && setRec("error"));
    return () => { on = false; };
  }, []);
  return rec;
}
