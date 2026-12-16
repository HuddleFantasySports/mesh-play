import { liveGameInfo } from "@/lib/games";
import { renderCard } from "@/lib/card";
import { APP_URL } from "@/lib/env";

// The share card for a live game: /g/<slug>/card for its cover, ?s=34&m=50 for a round's score.
// Anyone can put any score in the link, so the card only ever says what the sharer claims.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await liveGameInfo(slug);
  if (!g) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const num = (k: string) => {
    const n = Number(q.get(k));
    return q.has(k) && Number.isInteger(n) && n >= 0 && n <= 1_000_000 ? n : undefined;
  };
  const score = num("s");
  const maxScore = num("m");
  const line = [...(q.get("l") ?? "")].slice(0, 16).join("");
  const img = await renderCard({ gameId: g.id, title: g.title, score, maxScore: maxScore || undefined, line, host: new URL(APP_URL).host });
  img.headers.set("cache-control", "public, max-age=3600, s-maxage=86400");
  return img;
}
