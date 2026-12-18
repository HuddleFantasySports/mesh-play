import { sql } from "drizzle-orm";
import { db } from "./db";
import { listGames } from "./games";

const DAY_MS = 864e5;
const utcDay = (d: Date) => d.toISOString().slice(0, 10);

/** The creator's Studio home: every game with this week's numbers, and plays per day across all of them (UTC days). */
export async function creatorOverview(ownerId: string, days = 30) {
  const games = await listGames(ownerId);
  const ids = games.map((g) => g.id);
  const since = new Date(Date.now() - (days - 1) * DAY_MS);
  since.setUTCHours(0, 0, 0, 0);
  const week = new Date(Date.now() - 7 * DAY_MS);
  type PerGame = { game_id: string; plays_week: number; players_week: number };
  type PerDay = { day: string; plays: number; players: number };
  const [perGame, perDay, totals] = ids.length
    ? await Promise.all([
        db.execute<PerGame>(sql`
          select game_id, count(*)::int as plays_week, count(distinct player_id)::int as players_week
          from plays where stage = 'live' and counted and game_id in ${ids} and created_at >= ${week.toISOString()} group by game_id`),
        db.execute<PerDay>(sql`
          select to_char(created_at, 'YYYY-MM-DD') as day, count(*)::int as plays, count(distinct player_id)::int as players
          from plays where stage = 'live' and counted and game_id in ${ids} and created_at >= ${since.toISOString()} group by 1`),
        db.execute<{ players: number }>(sql`
          select count(distinct player_id)::int as players from plays where stage = 'live' and counted and game_id in ${ids} and created_at >= ${week.toISOString()}`),
      ])
    : [{ rows: [] as PerGame[] }, { rows: [] as PerDay[] }, { rows: [{ players: 0 }] }];
  const byGame = new Map(perGame.rows.map((r) => [r.game_id, r]));
  const byDay = new Map(perDay.rows.map((r) => [r.day, r]));
  const series: { day: string; plays: number; players: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = utcDay(new Date(Date.now() - i * DAY_MS));
    const r = byDay.get(day);
    series.push({ day, plays: Number(r?.plays ?? 0), players: Number(r?.players ?? 0) });
  }
  const list = games.map((g) => ({ ...g, playsWeek: Number(byGame.get(g.id)?.plays_week ?? 0), playersWeek: Number(byGame.get(g.id)?.players_week ?? 0) }));
  return {
    games: list,
    series,
    week: {
      plays: list.reduce((a, g) => a + g.playsWeek, 0),
      players: Number(totals.rows[0]?.players ?? 0),
    },
    allTimePlays: list.reduce((a, g) => a + g.plays, 0),
    live: list.filter((g) => g.status === "published").length,
    drafts: list.filter((g) => g.status === "draft").length,
  };
}
