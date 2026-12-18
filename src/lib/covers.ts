import { limitCreator } from "./ratelimit";
import { eq } from "drizzle-orm";
import { db, schema } from "./db";
import { GameError } from "./errors";
import { ownedGame } from "./games";
import { COVERS, parseCover, PATTERNS, type CoverSpec, type Pattern } from "./cover";
import { checkCoverImage } from "./cover-image";
import { reviewKey } from "./moderation-keys";

// Covers: a colour and sports pattern picked in MESH Studio, or an image the creator uploads.

/** Sets a game's cover to a colour and sports pattern. */
export async function setCoverArt(ownerId: string, gameId: string, art: { pattern: string; palette: number }) {
  const g = await ownedGame(ownerId, gameId);
  if (!PATTERNS.includes(art.pattern as Pattern)) throw new GameError(`Pick a pattern: ${PATTERNS.join(", ")}.`);
  if (!Number.isInteger(art.palette) || art.palette < 0 || art.palette >= COVERS.length) throw new GameError(`Pick a colour from 0 to ${COVERS.length - 1}.`);
  const cover: CoverSpec = { kind: "art", pattern: art.pattern as Pattern, palette: art.palette };
  await db.update(schema.games).set({ cover, updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  await db.delete(schema.gameCovers).where(eq(schema.gameCovers.gameId, g.id));
  return cover;
}

/** Sets a game's cover to an uploaded image. */
export async function setCoverImage(ownerId: string, gameId: string, mime: string, base64: string) {
  const g = await ownedGame(ownerId, gameId);
  if (g.coverUploadsBlocked) throw new GameError("MESH turned off cover uploads for this game. Pick a colour and pattern instead.");
  await limitCreator("coverImage", ownerId);
  const buf = checkCoverImage(mime, base64, (m) => { throw new GameError(m); });
  const prev = parseCover(g.cover);
  const cover: CoverSpec = { kind: "image", v: Math.max((prev?.kind === "image" ? prev.v : 0) + 1, Math.floor(Date.now() / 1000)), palette: prev?.palette ?? 0 };
  await db
    .insert(schema.gameCovers)
    .values({ gameId: g.id, mime, data: buf.toString("base64"), bytes: buf.length })
    .onConflictDoUpdate({ target: schema.gameCovers.gameId, set: { mime, data: buf.toString("base64"), bytes: buf.length, updatedAt: new Date() } });
  await db.update(schema.games).set({ cover, updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  return cover;
}

/**
 * A game's cover image, for /cover/<gameId>. Live games' covers are public; drafts need the preview
 * key; taken-down games only show to an admin reviewing them (their review key).
 */
export async function coverImage(gameId: string, key: string | null) {
  const [row] = await db
    .select({ mime: schema.gameCovers.mime, data: schema.gameCovers.data, status: schema.games.status, previewKey: schema.games.previewKey })
    .from(schema.gameCovers)
    .innerJoin(schema.games, eq(schema.games.id, schema.gameCovers.gameId))
    .where(eq(schema.gameCovers.gameId, gameId));
  if (!row) return null;
  const review = key !== null && key === reviewKey(gameId);
  if (row.status === "removed" && !review) return null;
  if (row.status === "draft" && key !== row.previewKey && !review) return null;
  return { mime: row.mime, body: Buffer.from(row.data, "base64"), published: row.status === "published" };
}
