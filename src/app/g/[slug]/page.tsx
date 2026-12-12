import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadPlayable } from "@/lib/games";
import { APP_URL } from "@/lib/env";
import { GameFrame } from "../GameFrame";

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
    <div className="flex h-dvh flex-col bg-[#0b0b12] text-white">
      <header className="flex items-center gap-3 px-4 py-2 text-sm">
        <Link href="/" className="font-[family-name:var(--font-display)] text-xl tracking-wide">MESH</Link>
        <span className="min-w-0 flex-1 truncate text-white/60">{game.title}</span>
        <Link href="/build" className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">Build a game</Link>
      </header>
      <GameFrame gameId={game.id} src={`/g/${slug}/frame`} title={game.title} shareUrl={`${APP_URL}/g/${slug}`} recordPlays />
    </div>
  );
}
