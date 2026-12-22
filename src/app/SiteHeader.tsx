import Link from "next/link";

/** The MESH logo on its dark chip, linking home. For pages without the glass bar, such as sign in. */
export function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- an 8 KB logo, already sized
  return <Link href="/" aria-label="MESH home"><img src="/art/logo.webp" alt="MESH" className="authlogo" /></Link>;
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <span>© 2026 MESH</span>
      <Link href="/build">How it works</Link>
      <Link href="/rules">Rules</Link>
      <span className="ml-auto max-sm:ml-0">Not affiliated with any league or team.</span>
    </footer>
  );
}
