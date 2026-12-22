// What the home page shows: today's lineup, what everyone is playing, and what's new.
// Kept free of imports so it can be tested on its own.

export type RankedGame = {
  id: string;
  slug: string;
  title: string;
  description: string;
  /** All-time live plays (the games.plays counter). */
  plays: number;
  publishedAt: Date | null;
  cadence: "daily" | "unlimited" | null;
  /** Different players in the 7 days before today (UTC). Ranking uses this, not raw plays,
   *  so one device replaying a game can't push it up, and the lineup stays put all day. */
  playersWeek: number;
  /** Different players so far today (UTC), for display. */
  playersToday: number;
};

const DAY_MS = 864e5;
const NEW_DAYS = 14;

const byPopularity = (a: RankedGame, b: RankedGame) =>
  b.playersWeek - a.playersWeek || b.plays - a.plays || (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) || a.id.localeCompare(b.id);

const isNew = (g: RankedGame, now: Date) => !!g.publishedAt && now.getTime() - g.publishedAt.getTime() < NEW_DAYS * DAY_MS;

/** Days since 1970 for a UTC date, used to rotate the lineup's third slot. */
const dayNumber = (now: Date) => Math.floor(now.getTime() / DAY_MS);

/**
 * Today's lineup: three games, the same for everyone all day (UTC).
 * Slots 1 and 2 are the most-played daily games of the past week. Slot 3 spotlights the newest
 * daily game from the last two weeks, or rotates through the rest so other games get a turn.
 * Daily games come first; unlimited games fill in when there aren't three daily ones.
 */
export function pickLineup<G extends RankedGame>(games: G[], now = new Date(), size = 3): G[] {
  const daily = games.filter((g) => g.cadence === "daily").sort(byPopularity);
  const others = games.filter((g) => g.cadence !== "daily").sort(byPopularity);
  const lineup = daily.slice(0, size - 1);
  const rest = daily.slice(size - 1);
  if (rest.length) {
    const fresh = rest.filter((g) => isNew(g, now)).sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
    lineup.push(fresh[0] ?? rest[dayNumber(now) % rest.length]);
  }
  for (const g of others) {
    if (lineup.length >= size) break;
    lineup.push(g);
  }
  return lineup;
}

/** The most-played games of the past week, for the home page's top 10. */
export const topGames = <G extends RankedGame>(games: G[], size = 10): G[] => [...games].sort(byPopularity).slice(0, size);

/** Everything the home page lists. Sections skip games already shown above them when there are enough to go round. */
export function homeSections<G extends RankedGame>(games: G[], now = new Date()) {
  const lineup = pickLineup(games, now);
  const shown = new Set(lineup.map((g) => g.id));
  const roomToSkip = games.length > lineup.length + 3;
  const popular = [...games].sort(byPopularity).filter((g) => !roomToSkip || !shown.has(g.id)).slice(0, 12);
  popular.forEach((g) => shown.add(g.id));
  const fresh = games
    .filter((g) => isNew(g, now) && !shown.has(g.id))
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
    .slice(0, 12);
  return { lineup, popular, fresh };
}

/** "Beat 72% of players today", from how many other players finished today and how many scored lower. */
export function beatPercent(others: number, below: number): number | null {
  if (others <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((below / others) * 100)));
}
