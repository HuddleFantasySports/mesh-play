import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPlayable } from "@/lib/games";
import { APP_URL } from "@/lib/env";
import { GameFrame } from "../../g/GameFrame";

export const metadata: Metadata = { title: "Preview · MESH", robots: { index: false } };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await loadPlayable({ id });
  if (!found) notFound();
  const { game, version } = found;
  return (
    <div className="flex h-dvh flex-col bg-[#0b0b12] text-white">
      <header className="flex items-center gap-3 bg-amber-300 px-4 py-2 text-sm font-semibold text-black">
        <span className="min-w-0 flex-1 truncate">Preview · {game.title} · v{version}</span>
        <span className="text-xs">{game.status === "published" ? (game.publishedVersion === version ? "Live" : "Unpublished changes") : "Draft"} · test plays don’t count</span>
      </header>
      <GameFrame gameId={game.id} version={version} src={`/preview/${id}/frame`} title={game.title} shareUrl={`${APP_URL}/preview/${id}`} stage="preview" />
    </div>
  );
}
