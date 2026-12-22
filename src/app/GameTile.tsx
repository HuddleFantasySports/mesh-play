import Link from "next/link";
import { resolveCover } from "@/lib/cover";
import type { HomeGame } from "@/lib/home";
import { Cover } from "./Cover";
import { Icon } from "./icons";

export const playsLabel = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "")}K plays` : n === 0 ? "New" : `${n} ${n === 1 ? "play" : "plays"}`);

/** What a tile needs to know about a game (favorites keep exactly this on the device). */
export type TileGame = Pick<HomeGame, "id" | "slug" | "title" | "plays" | "playersToday" | "by" | "cover">;

/** Light covers get a white fade and dark text; everything else a dark fade and white text. */
export const coverTone = (g: { id: string; cover?: unknown }) => {
  const c = resolveCover(g.id, g.cover);
  return c.light && c.image === null ? "dk" : "";
};

/** V9's 16:9 game tile: the cover with its name over it, then who made it and how many are playing. */
export function GameTile({ g }: { g: TileGame }) {
  return (
    <Link href={`/g/${g.slug}`} className="lt">
      <span className={`lc ${coverTone(g)}`}>
        <Cover id={g.id} title={g.title} cover={g.cover} mini className="art9 !absolute" />
        <span className="lt-t">{g.title}</span>
        <span className="qp"><Icon n="play" size={14} /></span>
      </span>
      <span className="lm"><span className="truncate">{g.by ? `@${g.by}` : "A MESH creator"}</span><span>{g.playersToday > 0 ? `${g.playersToday.toLocaleString()} playing today` : playsLabel(g.plays)}</span></span>
    </Link>
  );
}
