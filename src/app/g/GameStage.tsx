import Link from "next/link";
import { Cover } from "../Cover";
import { Logo } from "../SiteHeader";

/**
 * The game screen. On a phone the game fills the screen under a slim bar. On wider screens the game
 * sits in a phone-sized card under its name, with an aside (result, share card, more games) beside it.
 */
export function GameStage(props: { gameId: string; title: string; cover?: unknown; previewKey?: string; description?: string | null; label: string; byline?: React.ReactNode; banner?: React.ReactNode; report?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-bg">
      {props.banner}
      <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-line px-4 sm:hidden">
        <Logo small />
        <span className="min-w-0 flex-1 truncate text-right text-sm font-semibold text-ink2">{props.title}</span>
        {props.report}
      </header>
      <main className="flex min-h-0 flex-1 gap-6 sm:px-6 sm:py-5">
        <section aria-label={props.title} className="flex min-h-0 min-w-0 flex-1 flex-col items-center">
          <div className="mb-4 hidden w-full max-w-[430px] items-center gap-3 sm:flex">
            <Cover id={props.gameId} title={props.title} cover={props.cover} previewKey={props.previewKey} mini className="h-12 w-12 shrink-0 rounded-[10px]" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h1 className="d line-clamp-1 text-[clamp(30px,3.2vw,40px)]">{props.title}</h1>
              <span className="eyebrow flex flex-wrap gap-x-3">
                <span>{props.label}</span>
                {props.byline && <span className="lg:hidden">{props.byline}</span>}
              </span>
            </div>
            {props.report}
            <Link href="/" className="btn btn-white btn-sm shrink-0 md:hidden">Games</Link>
          </div>
          <div className="flex min-h-0 w-full max-w-[430px] flex-1 flex-col overflow-hidden bg-card text-ink sm:rounded-[16px] sm:border sm:border-line sm:shadow-[0_20px_60px_rgba(0,0,0,.10)]">
            {props.children}
          </div>
        </section>
        {props.aside && <aside className="hidden w-[340px] shrink-0 flex-col gap-4 overflow-y-auto lg:flex" aria-label="About this game">{props.aside}</aside>}
      </main>
    </div>
  );
}
