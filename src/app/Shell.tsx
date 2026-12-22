"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Icon, type IconName } from "./icons";

const NAV: { href: string; label: string; icon: IconName; on: (p: string) => boolean }[] = [
  { href: "/", label: "Home", icon: "home", on: (p) => p === "/" },
  { href: "/play", label: "Play", icon: "explore", on: (p) => p.startsWith("/play") || p.startsWith("/g/") || p.startsWith("/u/") },
  { href: "/me", label: "My games", icon: "mine", on: (p) => p.startsWith("/me") },
  { href: "/studio", label: "Studio", icon: "studio", on: (p) => p.startsWith("/studio") },
];

const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: lasts until the page closes */ } };

/** Light or dark. Light until the player picks; the pick is kept on this device. */
function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    keep("mesh-theme", next);
    setDark(!dark);
  };
  return <button type="button" onClick={flip} className="tnb" title="Change theme" aria-label={`Switch to ${dark ? "light" : "dark"} mode`}><Icon n={dark ? "sun" : "moon"} size={18} /></button>;
}

/** The signed-in creator's name, or "Sign in". */
function Account() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className="login8 invisible" aria-hidden="true">Sign in</span>;
  if (!data) return <Link href="/login?next=/studio" className="login8">Sign in</Link>;
  const name = data.user.name || data.user.email;
  return <Link href="/studio/profile" className="login8" aria-label={`${name}, your profile`}><span>{name[0].toUpperCase()}</span><b>{name}</b></Link>;
}

/** The site's frame: V9's glass bar (or a sidebar, if picked) on wide screens, and a tab bar on phones. Sign-in and preview pages show neither. */
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  if (/^\/(login|consent|age|preview)(\/|$)/.test(path)) return <>{children}</>;
  const swap = () => keep("mesh-nav", document.documentElement.classList.toggle("side7") ? "side" : "top");
  return (
    <>
      <nav aria-label="Main" className="topnav">
        {/* eslint-disable-next-line @next/next/no-img-element -- an 8 KB logo, already sized */}
        <Link href="/" className="logoa" aria-label="MESH home"><img src="/art/logo.webp" alt="MESH" width={76} height={24} /></Link>
        {NAV.map((n) => <Link key={n.href} href={n.href} className="tn" aria-current={n.on(path) ? "page" : undefined}><Icon n={n.icon} size={19} />{n.label}</Link>)}
        <span className="tnsp" />
        <Link href="/build" className="buildbtn"><Icon n="build" size={15} />Build</Link>
        <span className="tools8">
          <button type="button" onClick={swap} className="tnb swap7" title="Switch navigation" aria-label="Switch between top bar and sidebar"><Icon n="layout" size={18} /></button>
          <ThemeToggle />
        </span>
        <Account />
      </nav>
      <div className="frame9">{children}</div>
      <nav aria-label="Main" className="tabbar">
        {[NAV[0], NAV[1], null, NAV[2], NAV[3]].map((n) => n
          ? <Link key={n.href} href={n.href} aria-current={n.on(path) ? "page" : undefined}><Icon n={n.icon} size={22} />{n.label}</Link>
          : <Link key="build" href="/build" className="tbuild" aria-current={path.startsWith("/build") ? "page" : undefined}><Icon n="build" />Build</Link>)}
      </nav>
    </>
  );
}
