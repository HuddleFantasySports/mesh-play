import Link from "next/link";
import { Mark, ThemeToggle } from "./Shell";

/** The MESH mark and name, linking home. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <Link href="/" aria-label="MESH home" className="flex shrink-0 items-center gap-2.5 no-underline">
      <Mark size={small ? 10 : 12} />
      <b className={`d ${small ? "text-[22px]" : "text-[26px]"}`}>MESH</b>
    </Link>
  );
}

/**
 * The glass bar along the top of each page. `tabs` sit on the left (sport tabs on the home page),
 * `children` replace the default actions on the right. The logo shows on phones, where there's no rail.
 */
export function SiteHeader({ children, tabs }: { children?: React.ReactNode; tabs?: React.ReactNode }) {
  return (
    <header className="glass sticky top-0 z-20 border-b border-line">
      <div className="mx-auto flex h-[60px] max-w-[1280px] items-center gap-4 px-4 md:px-7">
        <span className="md:hidden"><Logo small /></span>
        {tabs && <div className="hidden h-full md:flex">{tabs}</div>}
        <nav className="ml-auto flex items-center gap-2" aria-label="Page">
          {children ?? <Link href="/build" className="btn btn-sm"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Make a game</Link>}
        </nav>
      </div>
      {tabs && <div className="flex h-11 overflow-x-auto px-4 md:hidden">{tabs}</div>}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-line">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-5 px-4 py-6 text-[13px] text-ink2 md:px-7">
        <span>© 2026 MESH</span>
        <Link href="/build">How it works</Link>
        <Link href="/rules">Rules</Link>
        <span className="ml-auto">Not affiliated with any league or team.</span>
        <ThemeToggle className="md:hidden" />
      </div>
    </footer>
  );
}
