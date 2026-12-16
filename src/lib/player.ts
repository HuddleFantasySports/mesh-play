"use client";

// Players don't need an account: each device keeps a random player id for MESH.
const KEY = "mesh:player";

export function playerId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      id = "p_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return null; // storage blocked: plays still count, just without history
  }
}

export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type History = {
  played: number;
  best: number | null;
  average: number | null;
  streak: { current: number; best: number };
  playedToday: boolean;
  plays: { day: string; score: number | null; maxScore: number | null; summary: string | null; at: string }[];
};
