import { liveGameInfo } from "@/lib/games";
import { renderCard } from "@/lib/card";
import { APP_URL } from "@/lib/env";
import { coverImage } from "@/lib/covers";
import { resolveCover } from "@/lib/cover";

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
  // The card renderer reads JPEG and PNG; MESH Studio uploads covers as JPEG.
  const found = resolveCover(g.id, g.cover).image ? await coverImage(g.id, null) : null;
  const image = found && found.mime !== "image/webp" ? found : null;
  const img = await renderCard({ gameId: g.id, title: g.title, cover: g.cover, image: image ? `data:${image.mime};base64,${image.body.toString("base64")}` : undefined, score, maxScore: maxScore || undefined, line, host: new URL(APP_URL).host });
  // Short enough that a game or cover MESH takes down drops out of fresh link previews quickly.
  img.headers.set("cache-control", "public, max-age=600, s-maxage=600");
  return img;
}
