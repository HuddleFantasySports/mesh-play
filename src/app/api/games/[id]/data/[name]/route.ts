import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { servedRows } from "@/lib/data";
import { json, preflight } from "@/lib/cors";
import { reviewKey } from "@/lib/moderation-keys";

// A game's data set as the game reads it (MESH.data.get / forDay). ?stage=preview&key=<preview key> serves the newest draft.
export async function GET(req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  const q = new URL(req.url).searchParams;
  const stage = q.get("stage") === "preview" ? "preview" : "live";
  const [g] = await db.select({ id: schema.games.id, status: schema.games.status, publishedData: schema.games.publishedData, previewKey: schema.games.previewKey }).from(schema.games).where(eq(schema.games.id, id));
  // An admin reviewing a game (even a taken-down one) uses its review key; everyone else needs it live, or its preview key.
  const review = stage === "preview" && q.get("key") === reviewKey(id);
  if (!g || (!review && (g.status === "removed" || (stage === "live" && g.status !== "published") || (stage === "preview" && q.get("key") !== g.previewKey)))) {
    return json({ error: "Game not found" }, { status: 404 });
  }
  const data = await servedRows(g, name, stage);
  if (!data) return json({ error: `No data set called "${name}"` }, { status: 404 });
  return json(data, { cache: stage === "live" ? "public, s-maxage=60, stale-while-revalidate=60" : "no-store" });
}

export const OPTIONS = preflight;
