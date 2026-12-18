import Link from "next/link";
import type { HomeGame } from "@/lib/home";
import { Cover } from "./Cover";

export const playsLabel = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "")}K plays` : n === 0 ? "New" : `${n} ${n === 1 ? "play" : "plays"}`);

/** Who made it and how many are playing, under a game's cover. */
export const tileLine = (g: HomeGame) => [g.by ? `@${g.by}` : null, g.playersToday > 0 ? `${g.playersToday.toLocaleString()} playing today` : playsLabel(g.plays)].filter(Boolean).join(" · ");

/** A game's cover with its name and who made it, as in the home page's rows. */
export function GameTile({ g, rank, compact = false }: { g: HomeGame; rank?: number; compact?: boolean }) {
  return (
    <Link href={`/g/${g.slug}`} className="group flex w-full flex-col gap-2.5 no-underline">
      <span className="relative block">
        <Cover id={g.id} title={g.title} cover={g.cover} mini={compact} className="aspect-square w-full rounded-[12px] transition-transform duration-200 group-hover:-translate-y-[2px]" />
        {rank !== undefined && <span className="num absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-[7px] bg-card px-1.5 text-[13px] font-semibold text-ink">{rank}</span>}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
        <span className="truncate text-[15px] font-semibold">{g.title}</span>
        {!compact && <span className="truncate text-[13px] text-ink2">{tileLine(g)}</span>}
      </span>
    </Link>
  );
}
