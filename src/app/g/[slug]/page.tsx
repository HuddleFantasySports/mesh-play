import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPlayable } from "@/lib/games";
import { APP_URL } from "@/lib/env";
import { releaseKey } from "@/lib/frame";
import { GameFrame } from "../GameFrame";
import { GameStage } from "../GameStage";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadPlayable({ slug });
  if (!found) return { title: "Game not found · MESH" };
  const { title, description } = found.game;
  return {
    title: `${title} · MESH`,
    description: description || "A sports game on MESH. Play in seconds.",
    openGraph: { title, description: description || "Play in seconds on MESH.", url: `${APP_URL}/g/${slug}`, siteName: "MESH Games" },
    twitter: { card: "summary_large_image", title, description: description || "Play in seconds on MESH." },
  };
}

export default async function PlayPage({ params }: Props) {
  const { slug } = await params;
  const found = await loadPlayable({ slug });
  if (!found) notFound();
  const { game } = found;
  return (
    <GameStage gameId={game.id} title={game.title} description={game.description} label={`${game.plays.toLocaleString()} ${game.plays === 1 ? "play" : "plays"}`}>
      <GameFrame gameId={game.id} version={found.version} src={`/g/${slug}/frame?v=${releaseKey(found.version, game.publishedData)}`} title={game.title} shareUrl={`${APP_URL}/g/${slug}`} stage="live" />
    </GameStage>
  );
}
