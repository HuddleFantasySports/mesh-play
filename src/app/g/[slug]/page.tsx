import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPlayable } from "@/lib/games";
import { allForPages } from "@/lib/home";
import { handlesFor } from "@/lib/creators";
import Link from "next/link";
import { resolveCover } from "@/lib/cover";
import { SPORT_LABEL } from "@/lib/sport";
import { Cover } from "../../Cover";
import { Icon } from "../../icons";
import { SiteFooter } from "../../SiteHeader";
import { APP_URL } from "@/lib/env";
import { utcToday } from "@/lib/data";
import { hasEnded } from "@/lib/puzzles";
import { releaseKey } from "@/lib/frame";
import { GameTile, playsLabel } from "../../GameTile";
import { GameFrame } from "../GameFrame";
import { GameActions } from "../GameLanding";
import { ReportButton } from "../ReportButton";
import { PlaySession } from "../PlaySession";
import { ChallengeBanner, ResultCard } from "../ResultCard";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A shared result's score from the link (?s=34&m=50&d=2026-12-16&l=🟩🟩). Anyone can edit these, so they're only ever shown as "a friend scored". */
function challenge(q: Record<string, string | string[] | undefined>) {
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : undefined);
  const n = (k: string) => {
    const v = Number(one(k));
    return one(k) !== undefined && Number.isInteger(v) && v >= 0 && v <= 1_000_000 ? v : undefined;
  };
  const score = n("s");
  if (score === undefined) return null;
  const day = one("d");
  return { score, maxScore: n("m") || undefined, day: day && DAY.test(day) ? day : undefined, line: [...(one("l") ?? "")].slice(0, 16).join("") };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadPlayable({ slug });
  if (!found) return { title: "Game not found · MESH" };
  const { title, description } = found.game;
  const c = challenge(await searchParams);
  const card = new URL(`${APP_URL}/g/${slug}/card`);
  if (c) {
    card.searchParams.set("s", String(c.score));
    if (c.maxScore) card.searchParams.set("m", String(c.maxScore));
    if (c.line) card.searchParams.set("l", c.line);
  }
  const ogTitle = c ? `${title}: can you beat ${c.score}${c.maxScore ? `/${c.maxScore}` : ""}?` : title;
  const desc = description || "A sports game on MESH. Play in seconds.";
  return {
    title: `${title} · MESH`,
    description: desc,
    openGraph: { title: ogTitle, description: desc, url: `${APP_URL}/g/${slug}`, siteName: "MESH Games", images: [{ url: card.toString(), width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: ogTitle, description: desc, images: [card.toString()] },
  };
}

export default async function PlayPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const found = await loadPlayable({ slug });
  if (!found) notFound();
  const { game } = found;
  const c = challenge(await searchParams);
  const [all, handles] = await Promise.all([allForPages().catch(() => []), handlesFor([game.ownerId]).catch(() => new Map<string, string>())]);
  const by = handles.get(game.ownerId);
  const me = all.find((g) => g.id === game.id);
  const others = all.filter((g) => g.id !== game.id);
  const more = [...others.filter((g) => me && g.sport === me.sport), ...others.filter((g) => !me || g.sport !== me.sport)].slice(0, 4);
  const cadence = game.plan?.cadence;
  const ended = hasEnded(game.puzzlesEnd, utcToday());
  const how = game.plan?.howToPlay ?? [];
  const shareUrl = `${APP_URL}/g/${slug}`;
  const label = [by ? `by @${by}` : null, playsLabel(game.plays)].filter(Boolean).join(" · ");
  const tile = { id: game.id, slug, title: game.title, plays: game.plays, playersToday: me?.playersToday ?? 0, by: by ?? null, cover: game.cover ?? null };
  const report = <ReportButton gameId={game.id} title={game.title} />;
  return (
    <PlaySession gameId={game.id} slug={slug} title={game.title} shareUrl={shareUrl}>
      <main className="page9 isolate">
        <div className="amb" style={{ "--c": resolveCover(game.id, game.cover).bg } as React.CSSProperties} />
        <Link className="back" href="/play"><Icon n="back" size={16} />Play</Link>
        {c && !ended && <ChallengeBanner score={c.score} maxScore={c.maxScore} day={c.day} />}
        <div className="gtop">
          <div className="gcov"><Cover id={game.id} title={game.title} cover={game.cover} mini className="!absolute inset-0" /></div>
          <div>
            {me?.sport && me.sport !== "other" && <div className="text-[15px] font-semibold text-ink2">{SPORT_LABEL[me.sport]}</div>}
            <h1 className="gtitle">{game.title}</h1>
            {by && <div className="byline"><span className="av9" aria-hidden="true">{by[0]}</span><span>Made by <Link href={`/u/${by}`}><b>@{by}</b></Link></span></div>}
            {game.description && <p className="gdesc">{game.description}</p>}
            {ended ? (
              <div className="card mt-5 flex flex-col items-start gap-3">
                <span className="d text-[24px]">No new puzzles right now</span>
                <span className="text-ink2">This game has run through all its puzzles. If its creator adds more, it picks up right here.</span>
                <Link className="btn btn-lime" href="/play">Find another game</Link>
              </div>
            ) : <GameActions game={tile} label={label} report={report}>
              <GameFrame gameId={game.id} version={found.version} src={`/g/${slug}/frame?v=${releaseKey(found.version, game.publishedData)}`} title={game.title} shareUrl={shareUrl} stage="live" />
            </GameActions>}
            <div className="counts">
              <span><b className="num">{game.plays.toLocaleString()}</b>{game.plays === 1 ? "play" : "plays"}</span>
              {me && me.playersToday > 0 && <span><b className="num">{me.playersToday.toLocaleString()}</b>playing today</span>}
              {cadence && <span><b>{cadence === "daily" ? "Daily" : "Any time"}</b>{cadence === "daily" ? "a new round each day" : "play as often as you like"}</span>}
            </div>
          </div>
        </div>
        <div className="two">
          <div><h2 className="h2 mb-3">Your result</h2><ResultCard /></div>
          {how.length > 0 && (
            <div>
              <h2 className="h2 mb-3">How to play</h2>
              <ol>{how.map((line, i) => <li key={i} className="li"><span className="n num">{i + 1}</span><span>{line}</span></li>)}</ol>
            </div>
          )}
        </div>
        <div className="mt-6">{report}</div>
        {more.length > 0 && <section className="sec"><h2 className="h2 mb-[18px]">More like this</h2><div className="row9">{more.map((g) => <GameTile key={g.id} g={g} />)}</div></section>}
      </main>
      <SiteFooter />
    </PlaySession>
  );
}
