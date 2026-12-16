import Link from "next/link";
import { coverColors } from "@/lib/cover";
import { Logo } from "../SiteHeader";

/**
 * The prototype's game screen: the game in a phone-sized card on its colour block. On a phone, the game fills the screen.
 * On wide screens an aside (result, share card, more games) sits beside it.
 */
export function GameStage(props: { gameId: string; title: string; description?: string | null; label: string; byline?: React.ReactNode; banner?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }) {
  const c = coverColors(props.gameId);
  return (
    <div className="flex h-dvh flex-col bg-bg">
      {props.banner}
      <header className="flex h-14 shrink-0 items-center gap-3 px-4">
        <Logo small />
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink2 sm:hidden">{props.title}</span>
        <nav className="ml-auto flex items-center gap-2" aria-label="Main">
          <Link href="/me" className="btn btn-white btn-sm hidden sm:inline-flex">Your games</Link>
          <Link href="/build" className="btn btn-lime btn-sm">Build a game</Link>
        </nav>
      </header>
      <main className="flex min-h-0 flex-1 gap-4 sm:px-4 sm:pb-4">
        <section aria-label={props.title} className={`cover ${c.light ? "cover-light" : ""} flex min-h-0 min-w-0 flex-1 flex-col items-center !rounded-none sm:!rounded-[32px] sm:p-6`} style={{ backgroundColor: c.bg, color: c.fg }}>
          <div className="mb-4 hidden w-full max-w-[430px] items-end justify-between gap-3 sm:flex">
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="d line-clamp-2 text-[clamp(30px,3.6vw,46px)]">{props.title}</h1>
              {props.description && <p className="line-clamp-1 text-sm font-medium opacity-85">{props.description}</p>}
              {props.byline && <span className="text-sm lg:hidden">{props.byline}</span>}
            </div>
            <span className="pill shrink-0" style={{ background: "rgba(127,127,127,.22)", color: c.fg }}>{props.label}</span>
          </div>
          <div className="flex min-h-0 w-full max-w-[430px] flex-1 flex-col overflow-hidden bg-white text-ink sm:rounded-[32px] sm:shadow-[0_30px_80px_rgba(0,0,0,.28)]">
            {props.children}
          </div>
        </section>
        {props.aside && <aside className="hidden w-[360px] shrink-0 flex-col gap-4 overflow-y-auto lg:flex" aria-label="About this game">{props.aside}</aside>}
      </main>
    </div>
  );
}
