import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { servedRows } from "@/lib/data";
import { json, preflight } from "@/lib/cors";

// A game's data set as the game reads it (MESH.data.get / forDay). ?stage=preview serves the newest draft.
export async function GET(req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  const stage = new URL(req.url).searchParams.get("stage") === "preview" ? "preview" : "live";
  const [g] = await db.select({ id: schema.games.id, status: schema.games.status, publishedData: schema.games.publishedData }).from(schema.games).where(eq(schema.games.id, id));
  if (!g || g.status === "removed" || (stage === "live" && g.status !== "published")) return json({ error: "Game not found" }, { status: 404 });
  const data = await servedRows(g, name, stage);
  if (!data) return json({ error: `No data set called "${name}"` }, { status: 404 });
  return json(data, { cache: stage === "live" ? "public, s-maxage=60, stale-while-revalidate=300" : "no-store" });
}

export const OPTIONS = preflight;
