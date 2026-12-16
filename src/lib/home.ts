import { unstable_cache } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { homeSections, type RankedGame } from "./rank";
import { topCreators } from "./creators";

/** Published games with how many different players they had this past week and today (UTC). */
export async function rankedGames(): Promise<RankedGame[]> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const weekStart = new Date(start.getTime() - 7 * 864e5);
  const { rows } = await db.execute<{
    id: string; slug: string; title: string; description: string; plays: number; published_at: string | null; cadence: string | null; players_week: number; players_today: number;
  }>(sql`
    select g.id, g.slug, g.title, g.description, g.plays, g.published_at, g.plan->>'cadence' as cadence,
      coalesce(p.players_week, 0)::int as players_week, coalesce(p.players_today, 0)::int as players_today
    from games g
    left join (
      select game_id,
        count(distinct player_id) filter (where created_at < ${start.toISOString()}) as players_week,
        count(distinct player_id) filter (where created_at >= ${start.toISOString()}) as players_today
      from plays
      where stage = 'live' and created_at >= ${weekStart.toISOString()}
      group by game_id
    ) p on p.game_id = g.id
    where g.status = 'published'
    order by g.published_at desc nulls last
    limit 500`);
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    plays: Number(r.plays),
    publishedAt: r.published_at ? new Date(r.published_at) : null,
    cadence: r.cadence === "daily" || r.cadence === "unlimited" ? r.cadence : null,
    playersWeek: Number(r.players_week),
    playersToday: Number(r.players_today),
  }));
}

export async function home() {
  return homeSections(await rankedGames());
}

export type HomeGame = Pick<RankedGame, "id" | "slug" | "title" | "description" | "plays" | "cadence" | "playersToday">;
/** Only what pages send to the browser. */
export const forPage = (g: RankedGame): HomeGame => ({ id: g.id, slug: g.slug, title: g.title, description: g.description, plays: g.plays, cadence: g.cadence, playersToday: g.playersToday });

/** The home page's sections, as pages send them to the browser. Recomputed at most once a minute. */
export const homeForPages = unstable_cache(
  async () => {
    const s = await home();
    return { lineup: s.lineup.map(forPage), popular: s.popular.map(forPage), fresh: s.fresh.map(forPage) };
  },
  ["home-sections-v1"],
  { revalidate: 60 },
);

/** Creators with a handle and live games, for the home page. Recomputed at most once a minute. */
export const creatorsForPages = unstable_cache(() => topCreators(8), ["top-creators-v1"], { revalidate: 60 });
