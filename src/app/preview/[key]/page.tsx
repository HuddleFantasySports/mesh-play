import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPlayable } from "@/lib/games";
import { APP_URL } from "@/lib/env";
import { GameFrame } from "../../g/GameFrame";
import { GameStage } from "../../g/GameStage";

export const metadata: Metadata = { title: "Preview · MESH", robots: { index: false } };

export default async function PreviewPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const found = await loadPlayable({ previewKey: key });
  if (!found) notFound();
  const { game, version } = found;
  const state = game.status === "published" ? (game.publishedVersion === version ? "Live" : "Unpublished changes") : "Draft";
  return (
    <GameStage
      gameId={game.id}
      title={game.title}
      cover={game.cover}
      previewKey={key}
      description={game.description}
      label={`Preview · v${version}`}
      banner={
        <div className="flex shrink-0 items-center gap-3 bg-sun px-4 py-2 text-sm font-bold text-ink">
          <span className="min-w-0 flex-1 truncate">Preview · only you can see this</span>
          <span className="shrink-0 text-xs">{state} · test plays don’t count</span>
        </div>
      }
    >
      <GameFrame gameId={game.id} version={version} src={`/preview/${key}/frame`} title={game.title} shareUrl={`${APP_URL}/preview/${key}`} stage="preview" previewKey={key} />
    </GameStage>
  );
}
