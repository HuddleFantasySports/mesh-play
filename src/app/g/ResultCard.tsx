"use client";
import { useEffect, useState } from "react";
import { localDay } from "@/lib/player";
import { ShareButton } from "./GameFrame";
import { standingText, usePlay } from "./PlaySession";
import { cardUrl, challengeUrl } from "./share";

/** Today's result beside the game: score, how it stands, and the share card. */
export function ResultCard() {
  const play = usePlay();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);
  if (!play) return null;
  const r = play.round;
  if (!r) {
    return (
      <section className="card flex flex-col gap-2">
        <span className="eyebrow">Your share card</span>
        <span className="d text-[30px]">Play to get yours</span>
        <span className="text-sm text-ink2">Finish a round and you get a card made for the group chat, with a link that dares them to beat you.</span>
      </section>
    );
  }
  const copy = async () => {
    const text = `${r.summary || `${play.title}: ${r.score}${r.maxScore ? `/${r.maxScore}` : ""}`}\n${challengeUrl(play.shareUrl, r)}`;
    try { await navigator.clipboard.writeText(text); setToast("Copied. Paste it anywhere."); } catch { setToast("Couldn't copy from this browser."); }
  };
  const label = standingText(play.standing);
  return (
    <section className="card relative flex flex-col gap-3">
      <span className="flex items-baseline justify-between gap-3">
        <span className="eyebrow">{r.day === localDay() ? "Today's result" : "Your last result"}</span>
        <b className="num text-[22px] font-semibold">{r.score}{r.maxScore ? <span className="text-ink2">/{r.maxScore}</span> : null}</b>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element -- the generated card, already sized */}
      <img src={cardUrl(play.slug, r)} alt={`Share card: ${play.title}, ${r.score}${r.maxScore ? ` out of ${r.maxScore}` : ""}`} width={1200} height={630} className="h-auto w-full rounded-[10px] border border-line" />
      {label && <span className="text-sm font-semibold text-green">{label}</span>}
      <span className="grid grid-cols-2 gap-2">
        <ShareButton onToast={setToast} className="btn btn-lime btn-sm w-full" label="Share card" />
        <button type="button" onClick={copy} className="btn btn-white btn-sm w-full">Copy result</button>
      </span>
      <a href={cardUrl(play.slug, r)} download={`${play.slug}.png`} className="self-start text-[13px] text-ink2 underline-offset-2 hover:underline">Download the image</a>
      {toast && <span role="status" className="text-[13px] font-semibold text-ink2">{toast}</span>}
    </section>
  );
}

/** "A friend scored 34/50. Beat it." from a shared link's ?s=&m=&d=. */
export function ChallengeBanner(props: { score: number; maxScore?: number; day?: string }) {
  const play = usePlay();
  const [today, setToday] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  useEffect(() => setToday(localDay()), []);
  if (closed) return null;
  const target = `${props.score}${props.maxScore ? `/${props.maxScore}` : ""}`;
  const sameDay = !props.day || props.day === today;
  const mine = play?.round && play.round.day === today ? play.round : null;
  let text = sameDay ? `A friend scored ${target} today. Can you beat it?` : `A friend scored ${target} on ${fmtDay(props.day!)}. Today's round is new. Can you beat it?`;
  if (mine && sameDay) text = mine.score > props.score ? `You beat your friend's ${target}. Send it back.` : mine.score === props.score ? `Tied with your friend at ${target}.` : `Your friend's ${target} still stands.`;
  return (
    <div className="flex shrink-0 items-center gap-3 bg-[#111113] px-4 py-2.5 text-sm font-semibold text-white">
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-lime" />
      <span className="min-w-0 flex-1">{text}</span>
      <button type="button" onClick={() => setClosed(true)} className="shrink-0 rounded-full px-2 py-1 text-white/70 hover:text-white" aria-label="Close">✕</button>
    </div>
  );
}

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
