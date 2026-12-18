import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPlayable } from "@/lib/games";
import { homeForPages } from "@/lib/home";
import { handlesFor } from "@/lib/creators";
import Link from "next/link";
import { APP_URL } from "@/lib/env";
import { releaseKey } from "@/lib/frame";
import { GameTile, playsLabel } from "../../GameTile";
import { GameFrame } from "../GameFrame";
import { GameStage } from "../GameStage";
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
  const [sections, handles] = await Promise.all([homeForPages().catch(() => null), handlesFor([game.ownerId]).catch(() => new Map<string, string>())]);
  const by = handles.get(game.ownerId);
  const listed = sections ? [...sections.lineup, ...sections.popular, ...sections.fresh] : [];
  const me = listed.find((g) => g.id === game.id);
  const more = [...new Map(listed.filter((g) => g.id !== game.id).map((g) => [g.id, g])).values()].slice(0, 3);
  const cadence = game.plan?.cadence;
  const shareUrl = `${APP_URL}/g/${slug}`;
  return (
    <PlaySession gameId={game.id} slug={slug} title={game.title} shareUrl={shareUrl}>
      <GameStage
        gameId={game.id}
        title={game.title}
        cover={game.cover}
        description={game.description}
        label={playsLabel(game.plays)}
        byline={by ? <Link href={`/u/${by}`} className="font-bold no-underline hover:underline" style={{ color: "inherit" }}>by @{by}</Link> : undefined}
        report={<ReportButton gameId={game.id} title={game.title} />}
        banner={c ? <ChallengeBanner score={c.score} maxScore={c.maxScore} day={c.day} /> : undefined}
        aside={
          <>
            <section className="card flex flex-col gap-3">
              <span className="flex flex-col gap-1">
                <span className="d text-[26px]">{game.title}</span>
                {by && <Link href={`/u/${by}`} className="text-sm font-semibold text-ink2 no-underline hover:text-ink">by @{by}</Link>}
              </span>
              {game.description && <p className="text-[15px] text-ink2">{game.description}</p>}
              <span className="eyebrow flex flex-wrap gap-x-3 gap-y-1">
                {cadence && <span>{cadence === "daily" ? "New every day" : "Play any time"}</span>}
                <span>{playsLabel(game.plays)}</span>
                {me && me.playersToday > 0 && <span>{me.playersToday.toLocaleString()} playing today</span>}
              </span>
            </section>
            <ResultCard />
            {more.length > 0 && (
              <section className="flex flex-col gap-3">
                <span className="d text-[22px]">Up next</span>
                <div className="grid grid-cols-3 gap-3">
                  {more.map((g) => <GameTile key={g.id} g={g} compact />)}
                </div>
              </section>
            )}
          </>
        }
      >
        <GameFrame gameId={game.id} version={found.version} src={`/g/${slug}/frame?v=${releaseKey(found.version, game.publishedData)}`} title={game.title} shareUrl={shareUrl} stage="live" />
      </GameStage>
    </PlaySession>
  );
}
