"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { HomeGame } from "@/lib/home";
import { authClient } from "@/lib/auth-client";
import { Cover } from "../Cover";
import { useFavorites } from "../favorites";
import { GameTile, playsLabel } from "../GameTile";
import { Icon } from "../icons";
import { StatusPill } from "../studio/StatusPill";
import { builtGames, type BuiltGame } from "./actions";
import { MyGames } from "./MyGames";

type Tab = "played" | "built" | "favorites";
const TABS: [Tab, string][] = [["played", "Played"], ["built", "Built"], ["favorites", "Favorites"]];

/** V9's My games: what this device played, what this creator built, and what's been saved. */
export function Library({ lineup }: { lineup: HomeGame[] }) {
  const [tab, setTab] = useState<Tab>("played");
  const { data } = authClient.useSession();
  const fav = useFavorites();
  useEffect(() => {
    const t = window.location.hash.slice(1);
    if (TABS.some(([k]) => k === t)) setTab(t as Tab);
  }, []);
  const pick = (t: Tab) => { setTab(t); window.history.replaceState(null, "", `#${t}`); };
  return (
    <>
      <p className="lede">{data ? `Welcome, ${data.user.name}.` : "You’re playing as a guest."} What you play is saved on this device.</p>
      <div className="seg mt-7 max-sm:flex max-sm:w-full">
        {TABS.map(([k, l]) => <button key={k} type="button" className="max-sm:flex-1 max-sm:justify-center" aria-pressed={k === tab} onClick={() => pick(k)}>{l}</button>)}
      </div>
      <div className="mt-[26px] flex flex-col gap-8">
        {tab === "played" && <MyGames lineup={lineup} />}
        {tab === "built" && <Built />}
        {tab === "favorites" && (fav.list.length
          ? <div className="cgrid">{fav.list.map((g) => <GameTile key={g.id} g={g} />)}</div>
          : <div className="empty8"><h2 className="h2">Save a game for later</h2><p>Tap the heart on a game to keep it here.</p><Link href="/play" className="btn btn-lime">Play</Link></div>)}
      </div>
    </>
  );
}

function Built() {
  const [games, setGames] = useState<BuiltGame[] | null | undefined | "error">(undefined);
  useEffect(() => { builtGames().then(setGames, () => setGames("error")); }, []);
  if (games === undefined) return <p className="card text-ink2">Loading…</p>;
  if (games === "error") return <p className="card text-ink2">Couldn’t load your games. Try again in a moment.</p>;
  if (!games) return <div className="empty8"><h2 className="h2">Sign in to see what you’ve built</h2><p>Games you build with your AI are saved to your MESH account.</p><Link href="/login?next=/me%23built" className="btn btn-lime">Sign in</Link></div>;
  if (!games.length) return <div className="empty8"><h2 className="h2">Build your first game</h2><p>Connect MESH to Claude. Every game you make shows up here.</p><Link href="/build" className="btn btn-lime">Connect MESH</Link></div>;
  return <div>{games.map((g) => <Owned key={g.id} g={g} />)}</div>;
}

/** One built game: its cover on the left, how it's doing and what to do next on the right. */
function Owned({ g }: { g: BuiltGame }) {
  const [copied, setCopied] = useState(false);
  const live = g.status === "published";
  const url = live ? g.play : g.preview;
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ title: g.title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.prompt("Copy this link", url);
    }
  };
  return (
    <article className="ownedGame">
      <div className="gameCover">
        <Cover id={g.id} title={g.title} cover={g.cover} previewKey={live ? undefined : g.preview.split("/preview/")[1]} mini className="art9 !absolute" />
        <div><span>{playsLabel(g.plays)}</span><h2>{g.title}</h2>{g.description && <p className="line-clamp-2">{g.description}</p>}</div>
      </div>
      <section>
        <div className="ownedRow"><b>Saved to your account</b><span aria-hidden="true">✓</span></div>
        <div className="ownedRow"><b>This week</b><span className="num text-ink2">{g.playsWeek.toLocaleString()} {g.playsWeek === 1 ? "play" : "plays"}</span></div>
        <div className="ownedRow"><b>Visibility</b><StatusPill g={g} /></div>
        <p className="fine my-3">{live ? "Anyone can find and play it." : g.built ? "Only people with the preview link can play." : "Planned. Ask your AI to build it."}</p>
        <div className="ownedActions !mt-0">
          {g.built && <button type="button" className="btn btn-lime" onClick={share}><Icon n="share" size={16} />{copied ? "Link copied" : live ? "Share game" : "Share preview"}</button>}
          <a className="btn btn-soft" href="https://claude.ai/new" target="_blank" rel="noopener">Edit in Claude</a>
          <Link className="btn btn-soft" href={`/studio/${g.id}`}>Manage</Link>
        </div>
      </section>
    </article>
  );
}
