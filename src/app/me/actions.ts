"use server";
import { creatorOverview } from "@/lib/studio-web";
import { currentUser } from "@/lib/session";

/** The signed-in creator's own games for the Built tab, or null when nobody is signed in. */
export async function builtGames() {
  const u = await currentUser();
  if (!u) return null;
  const o = await creatorOverview(u.id);
  return o.games
    .filter((g) => g.status !== "removed")
    .map((g) => ({
      id: g.id, title: g.title, description: g.description, cover: g.cover, status: g.status, built: g.built, unpublishedChanges: g.unpublishedChanges,
      plays: g.plays, playsWeek: g.playsWeek, play: g.play, preview: g.preview,
    }));
}
export type BuiltGame = NonNullable<Awaited<ReturnType<typeof builtGames>>>[number];
