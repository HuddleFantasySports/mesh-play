import Link from "next/link";
import type { Overall } from "@/lib/player";

const Flame = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9z" fill="#FF6B2C" /></svg>
);

/** The MESH streak: days in a row this device played any game, and the last seven days. */
export function Streak({ overall }: { overall: Overall }) {
  return (
    <Link href="/me" className="inline-flex items-center gap-4 rounded-[20px] bg-card px-5 py-4 no-underline" aria-label={`${overall.streak.current}-day MESH streak. See your games.`}>
      <span className="flex flex-col">
        <span className="num flex items-center gap-1 text-[22px] font-semibold"><Flame />{overall.streak.current}</span>
        <span className="text-[12px] text-ink2">day streak</span>
      </span>
      <span className="flex gap-1.5" aria-hidden="true">
        {overall.week.map((d, i) => (
          <span key={d.day} className="num flex flex-col items-center gap-1 text-[10.5px] text-ink2">
            <i className={`block h-4 w-4 rounded-[4px] ${d.played ? "bg-lime" : "bg-surf"} ${i === 6 ? "outline outline-2 outline-offset-1 outline-ink" : ""}`} />
            {"SMTWTFS"[new Date(`${d.day}T12:00:00`).getDay()]}
          </span>
        ))}
      </span>
    </Link>
  );
}
