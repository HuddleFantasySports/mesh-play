// Player history and creator stats from play rows. Kept free of imports so it can be tested on its own.

export type PlayRow = { day: string | null; score: number | null; maxScore: number | null; summary: string | null; createdAt: Date; playerId?: string | null };

const pct = (p: PlayRow) => (p.maxScore ? Math.max(0, Math.min(1, (p.score ?? 0) / p.maxScore)) : null);
const dayOf = (p: PlayRow) => p.day ?? p.createdAt.toISOString().slice(0, 10);

function prevDay(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Days in a row with a play, ending today (or yesterday, so a streak survives until you play today). */
export function streaks(days: string[], today: string) {
  const set = new Set(days);
  let current = 0;
  let d = set.has(today) ? today : prevDay(today);
  while (set.has(d)) { current++; d = prevDay(d); }
  let best = 0;
  let run = 0;
  let last = "";
  for (const day of [...set].sort()) {
    run = last && prevDay(day) === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return { current, best };
}

/** One player's record in one game, newest first. */
export function playerHistory(plays: PlayRow[], today: string) {
  const sorted = [...plays].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const scored = sorted.filter((p) => p.score !== null);
  const pcts = sorted.map(pct).filter((x): x is number => x !== null);
  return {
    played: sorted.length,
    best: scored.length ? Math.max(...scored.map((p) => p.score ?? 0)) : null,
    average: pcts.length ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 100) : null,
    streak: streaks(sorted.map(dayOf), today),
    playedToday: sorted.some((p) => dayOf(p) === today),
    plays: sorted.slice(0, 60).map((p) => ({ day: dayOf(p), score: p.score, maxScore: p.maxScore, summary: p.summary, at: p.createdAt.toISOString() })),
  };
}

/** A game's numbers for its creator: totals, the last 14 days, and how scores spread. */
export function gameStats(plays: PlayRow[], today: string) {
  const players = new Set(plays.map((p) => p.playerId).filter(Boolean));
  const pcts = plays.map(pct).filter((x): x is number => x !== null);
  const days: { day: string; plays: number; players: number }[] = [];
  let d = today;
  for (let i = 0; i < 14; i++) {
    const on = plays.filter((p) => dayOf(p) === d);
    days.unshift({ day: d, plays: on.length, players: new Set(on.map((p) => p.playerId).filter(Boolean)).size });
    d = prevDay(d);
  }
  const buckets = [0, 0, 0, 0, 0]; // 0-19%, 20-39%, ... 80-100%
  pcts.forEach((x) => buckets[Math.min(4, Math.floor(x * 5))]++);
  const perPlayer = new Map<string, number>();
  plays.forEach((p) => p.playerId && perPlayer.set(p.playerId, (perPlayer.get(p.playerId) ?? 0) + 1));
  const returning = [...perPlayer.values()].filter((n) => n > 1).length;
  return {
    plays: plays.length,
    players: players.size,
    returningPlayers: returning,
    averageScore: pcts.length ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 100) : null,
    today: days[days.length - 1],
    days,
    scoreSpread: buckets,
  };
}

/** A player's record across every MESH game: a site-wide streak (any game counts), the last 7 days, and this week. */
export function overallRecord(plays: (PlayRow & { gameId: string })[], today: string) {
  const days = plays.map(dayOf);
  const week: { day: string; played: boolean }[] = [];
  let d = today;
  for (let i = 0; i < 7; i++) {
    week.unshift({ day: d, played: days.includes(d) });
    d = prevDay(d);
  }
  const weekStart = week[0].day;
  const thisWeek = plays.filter((p) => dayOf(p) >= weekStart && dayOf(p) <= today);
  return {
    streak: streaks(days, today),
    playedToday: days.includes(today),
    week,
    playsThisWeek: thisWeek.length,
    gamesThisWeek: new Set(thisWeek.map((p) => p.gameId)).size,
    gamesPlayed: new Set(plays.map((p) => p.gameId)).size,
    daysPlayed: new Set(days).size,
  };
}
