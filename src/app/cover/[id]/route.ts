import { coverImage } from "@/lib/covers";

// A game's uploaded cover image. The ?v= in the link changes with every upload. Live covers are
// cached for ten minutes, not longer, so a cover MESH removes stops showing soon after;
// drafts need ?k=<preview key> and aren't cached.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const img = await coverImage(id, url.searchParams.get("k"));
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.body), {
    headers: {
      "content-type": img.mime,
      "cache-control": img.published ? "public, max-age=600, s-maxage=600" : "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "cross-origin-resource-policy": "cross-origin",
    },
  });
}
