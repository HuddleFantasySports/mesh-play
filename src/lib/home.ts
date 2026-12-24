import { unstable_cache } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { homeSections, topGames, type RankedGame } from "./rank";
import { topCreators } from "./creators";
import { inferSport, type Sport } from "./sport";
import { lastLiveDay } from "./puzzles";
import { utcToday } from "./data";

/** Published games with how many different players they had this past week and today (UTC). */
export type ListedGame = RankedGame & { by: string | null; sport: Sport; cover: unknown };

export async function rankedGames(): Promise<ListedGame[]> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const weekStart = new Date(start.getTime() - 7 * 864e5);
  const { rows } = await db.execute<{
    id: string; slug: string; title: string; description: string; plays: number; published_at: string | null; cadence: string | null; pitch: string | null; handle: string | null; cover: unknown; players_week: number; players_today: number;
  }>(sql`
    select g.id, g.slug, g.title, g.description, g.plays, g.published_at, g.plan->>'cadence' as cadence, g.plan->>'pitch' as pitch, g.cover, c.handle,
      coalesce(p.players_week, 0)::int as players_week, coalesce(p.players_today, 0)::int as players_today
    from games g
    left join (
      select game_id,
        count(distinct player_id) filter (where created_at < ${start.toISOString()}) as players_week,
        count(distinct player_id) filter (where created_at >= ${start.toISOString()}) as players_today
      from plays
      where stage = 'live' and counted and created_at >= ${weekStart.toISOString()}
      group by game_id
    ) p on p.game_id = g.id
    left join creator_profiles c on c.user_id = g.owner_id
    where g.status = 'published' and (g.puzzles_end is null or g.puzzles_end >= ${lastLiveDay(utcToday())})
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
    by: r.handle,
    sport: inferSport(r.title, r.description, r.pitch),
    cover: r.cover ?? null,
  }));
}

export async function home() {
  return homeSections(await rankedGames());
}

export type HomeGame = Pick<RankedGame, "id" | "slug" | "title" | "description" | "plays" | "cadence" | "playersToday"> & { by?: string | null; sport?: Sport; cover?: unknown };
/** Only what pages send to the browser. */
export const forPage = (g: ListedGame): HomeGame => ({ id: g.id, slug: g.slug, title: g.title, description: g.description, plays: g.plays, cadence: g.cadence, playersToday: g.playersToday, by: g.by, sport: g.sport, cover: g.cover });

/** The home page's sections, as pages send them to the browser. Recomputed at most once a minute. */
export const homeForPages = unstable_cache(
  async () => {
    const games = await rankedGames();
    const s = homeSections(games);
    return { top: topGames(games).map(forPage), lineup: s.lineup.map(forPage), popular: s.popular.map(forPage), fresh: s.fresh.map(forPage) };
  },
  ["home-sections-v4"],
  { revalidate: 60, tags: ["home"] },
);

/** Every published game, most played first, for the Play page. Recomputed at most once a minute. */
export const allForPages = unstable_cache(async () => topGames(await rankedGames(), 300).map(forPage), ["all-games-v1"], { revalidate: 60, tags: ["home"] });

/** Creators with a handle and live games, for the home page. Recomputed at most once a minute. */
export const creatorsForPages = unstable_cache(() => topCreators(8), ["top-creators-v1"], { revalidate: 60, tags: ["home"] });
