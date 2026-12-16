import Link from "next/link";

/** The MESH mark: four squares, the last one lime. */
export function Logo({ small = false }: { small?: boolean }) {
  const s = small ? 10 : 12;
  return (
    <Link href="/" aria-label="MESH home" className="flex shrink-0 items-center gap-2.5 no-underline">
      <span aria-hidden="true" className="grid gap-[3px]" style={{ gridTemplateColumns: `${s}px ${s}px` }}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={`block rounded-[3px] ${i === 3 ? "bg-lime shadow-[inset_0_0_0_1.5px_#0e0f12]" : "bg-ink"}`} style={{ width: s, height: s }} />
        ))}
      </span>
      <b className={`d ${small ? "text-xl" : "text-2xl"}`}>MESH</b>
    </Link>
  );
}

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-bg">
      <div className="mx-auto flex h-[72px] max-w-5xl items-center gap-3 px-4">
        <Logo />
        <nav className="ml-auto flex items-center gap-2" aria-label="Main">
          {children ?? (
            <>
              <Link href="/me" className="btn btn-white btn-sm">Your games</Link>
              <Link href="/build" className="btn btn-lime btn-sm">Build a game</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-line">
      <div className="mx-auto flex max-w-5xl flex-wrap gap-5 px-4 py-6 text-[13px] text-ink2">
        <span>© 2026 MESH</span>
        <Link href="/build">How it works</Link>
        <span className="ml-auto">Not affiliated with any league or team.</span>
      </div>
    </footer>
  );
}
