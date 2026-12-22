"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useFavorites } from "../favorites";
import type { TileGame } from "../GameTile";
import { Icon } from "../icons";
import { usePlay } from "./PlaySession";
import { challengeUrl } from "./share";

/** The game page's buttons, and V9's full-screen player that Play opens. The game itself (children) only loads once it's open. */
export function GameActions({ game, label, report, children }: { game: TileGame; label: string; report: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const play = usePlay();
  const fav = useFavorites();
  const close = useCallback(() => setOpen(false), []);
  const saved = fav.has(game.id);

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener("keydown", onKey); };
  }, [open, close]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const share = async () => {
    if (!play) return;
    const url = play.round ? challengeUrl(play.shareUrl, play.round) : play.shareUrl;
    try {
      if (navigator.share) return await navigator.share({ title: game.title, url });
      await navigator.clipboard.writeText(url);
      setToast("Link copied");
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.prompt("Copy this link", url);
    }
  };

  return (
    <>
      <div className="gacts">
        <button type="button" className="btn play8" onClick={() => setOpen(true)}><Icon n="play" size={15} />{play?.history?.playedToday ? "Play again" : "Play"}</button>
        <Link className="btn btn-lime" href="/build">Build your own</Link>
        <button type="button" className="round" aria-pressed={saved} aria-label="Favorite" onClick={() => setToast(fav.toggle(game) ? "Added to Favorites" : "Removed from Favorites")}><Icon n="fav" size={21} /></button>
        <button type="button" className="round" aria-label="Share" onClick={share}><Icon n="share" size={21} /></button>
      </div>
      {toast && createPortal(<div className="toast" role="status">{toast}</div>, document.body)}
      {open && createPortal(
        <div className="player" role="dialog" aria-modal="true" aria-label={`Playing ${game.title}`}>
          <div className="pbar">
            <button type="button" className="glassbtn" onClick={close} aria-label="Close the game" autoFocus><Icon n="close" size={16} /></button>
            <span className="ttl"><span className="block truncate">{game.title}</span><small>{label}</small></span>
            {report}
          </div>
          <div className="stage"><div className="dbwrap">{children}</div></div>
        </div>,
        document.body,
      )}
    </>
  );
}
