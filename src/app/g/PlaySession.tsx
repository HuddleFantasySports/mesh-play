"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { localDay, playerId, type History } from "@/lib/player";

/** A finished round: the one just played, or today's from this device's history. */
export type Round = { score: number; maxScore: number; summary: string; day: string };
export type Standing = { others: number; beat: number | null };

type Play = {
  gameId: string;
  slug: string;
  title: string;
  shareUrl: string;
  round: Round | null;
  history: History | null;
  standing: Standing | null;
  reportRound: (r: Round) => void;
  reportHistory: (h: History) => void;
};

const Ctx = createContext<Play | null>(null);

/** The live game page's shared state: the game frame reports rounds, the result card and banners read them. */
export function PlaySession(props: { gameId: string; slug: string; title: string; shareUrl: string; children: React.ReactNode }) {
  const { gameId } = props;
  const [round, setRound] = useState<Round | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [standing, setStanding] = useState<Standing | null>(null);

  const reportHistory = useCallback((h: History) => {
    setHistory(h);
    // Coming back later in the day: show today's result without replaying.
    const today = localDay();
    const t = h.plays.find((p) => p.day === today);
    setRound((r) => r ?? (t ? { score: t.score ?? 0, maxScore: t.maxScore ?? 0, summary: t.summary ?? "", day: t.day } : null));
  }, []);

  useEffect(() => {
    const player = playerId();
    if (!player) return;
    fetch(`/api/games/${gameId}/play?player=${player}&stage=live&today=${localDay()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((h: History | null) => h && reportHistory(h))
      .catch(() => undefined);
  }, [gameId, reportHistory]);

  useEffect(() => {
    if (!round) return;
    const player = playerId();
    let on = true;
    fetch(`/api/games/${gameId}/standing?day=${round.day}&score=${round.score}${player ? `&player=${player}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Standing | null) => on && setStanding(s))
      .catch(() => undefined);
    return () => { on = false; };
  }, [gameId, round]);

  const value = useMemo<Play>(
    () => ({ gameId, slug: props.slug, title: props.title, shareUrl: props.shareUrl, round, history, standing, reportRound: setRound, reportHistory }),
    [gameId, props.slug, props.title, props.shareUrl, round, history, standing, reportHistory],
  );
  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

/** The play session, or null outside one (draft previews). */
export const usePlay = () => useContext(Ctx);

/** "Beat 72% of players today" / "First to finish today" / null while unknown. */
export function standingText(s: Standing | null) {
  if (!s) return null;
  if (s.beat === null) return "First to finish today";
  return `Beat ${s.beat}% of players today`;
}
