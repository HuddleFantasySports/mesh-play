"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const I = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  played: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  create: "M12 5v14M5 12h14",
  studio: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
};

const NAV = [
  { href: "/", label: "Home", icon: I.home, on: (p: string) => p === "/" },
  { href: "/me", label: "Played", icon: I.played, on: (p: string) => p.startsWith("/me") },
  { href: "/build", label: "Create", icon: I.create, on: (p: string) => p.startsWith("/build") },
  { href: "/studio", label: "Studio", icon: I.studio, on: (p: string) => p.startsWith("/studio") },
];

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** The MESH mark: four squares, the last one lime. */
export function Mark({ size = 12 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="grid gap-[3px]" style={{ gridTemplateColumns: `${size}px ${size}px` }}>
      {[0, 1, 2, 3].map((i) => <i key={i} className={`block rounded-[3px] ${i === 3 ? "bg-lime" : "bg-ink"}`} style={{ width: size, height: size }} />)}
    </span>
  );
}

/** Light or dark. Follows the device until the player picks; the pick is kept on this device. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const set = document.documentElement.dataset.theme;
    setDark(set ? set === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  const flip = () => {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("mesh-theme", next ? "dark" : "light"); } catch {}
    setDark(next);
  };
  return (
    <button type="button" onClick={flip} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"} className={`grid h-11 w-11 place-items-center rounded-[10px] text-ink2 hover:bg-surf hover:text-ink ${className}`}>
      <Icon d={dark ? I.sun : I.moon} />
    </button>
  );
}

/**
 * The site's frame: an icon rail on the left on wide screens, a tab bar along the bottom on phones.
 * Game pages keep the whole phone screen for the game, and sign-in pages show neither.
 */
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  if (path.startsWith("/login") || path.startsWith("/consent")) return <>{children}</>;
  const game = path.startsWith("/g/") || path.startsWith("/preview/");
  return (
    <>
      <nav aria-label="Main" className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center gap-1 py-5 md:flex">
        <Link href="/" aria-label="MESH home" className="mb-4 grid h-10 w-10 place-items-center no-underline"><Mark size={14} /></Link>
        {NAV.map((n) => {
          const on = n.on(path);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`flex min-h-[54px] w-[62px] flex-col items-center justify-center gap-1 rounded-[10px] no-underline ${on ? "bg-card text-ink shadow-[inset_0_0_0_1px_var(--color-line)]" : "text-ink2 hover:text-ink"}`}>
              <Icon d={n.icon} />
              <span className="text-[11px] font-semibold">{n.label}</span>
            </Link>
          );
        })}
        <span className="flex-1" />
        <ThemeToggle />
      </nav>
      <div className={`md:pl-[76px] ${game ? "" : "pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0"}`}>{children}</div>
      {!game && (
        <nav aria-label="Main" className="glass fixed inset-x-0 bottom-0 z-30 flex border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden">
          {NAV.map((n) => {
            const on = n.on(path);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`flex h-16 flex-1 flex-col items-center justify-center gap-1 no-underline ${on ? "text-ink" : "text-ink2"}`}>
                <Icon d={n.icon} size={22} />
                <span className="text-[11px] font-semibold">{n.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
