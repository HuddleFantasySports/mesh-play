import Link from "next/link";
import { coverColors } from "@/lib/cover";
import type { HomeGame } from "@/lib/home";

export const playsLabel = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "")}K plays` : n === 0 ? "New" : `${n} ${n === 1 ? "play" : "plays"}`);

/** A game's colour-block cover with its name, as on the home page. */
export function GameTile({ g, height = 220, size = 28, rank, compact = false }: { g: HomeGame; height?: number; size?: number; rank?: number; compact?: boolean }) {
  const c = coverColors(g.id);
  return (
    <Link href={`/g/${g.slug}`} className="group flex flex-col gap-3 no-underline">
      <div className={`cover ${c.light ? "cover-light" : ""} relative flex items-end transition-transform duration-200 group-hover:-translate-y-[3px] ${compact ? "p-3" : "p-5"}`} style={{ backgroundColor: c.bg, color: c.fg, height }}>
        {rank !== undefined && <span className="d absolute left-5 top-4 text-[40px] opacity-90">{rank}</span>}
        <span className="d" style={{ fontSize: size }}>{g.title}</span>
      </div>
      <span className="flex flex-col gap-0.5 px-0.5">
        {!compact && g.description && <span className="line-clamp-1 text-[13px] text-ink2">{g.description}</span>}
        <span className="text-[13px] font-bold">{g.playersToday > 0 ? `${g.playersToday.toLocaleString()} playing today` : playsLabel(g.plays)}</span>
      </span>
    </Link>
  );
}
