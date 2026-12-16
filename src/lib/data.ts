import { and, desc, eq, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { db, schema } from "./db";
import { DATA_LIMITS, normalizeRows, releasedRows, reportData, type DataReport } from "./data-report";
import { GameError } from "./errors";

const newId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);
const NAME = /^[a-z][a-z0-9_-]{0,39}$/;

export const utcToday = () => new Date().toISOString().slice(0, 10);

type DataRow = typeof schema.gameData.$inferSelect;
export type DataMeta = Omit<DataRow, "rows">;

const meta = (row: DataRow): DataMeta => {
  const m: Partial<DataRow> = { ...row };
  delete m.rows;
  return m as DataMeta;
};

async function ownerOf(ownerId: string, gameId: string) {
  const [g] = await db.select().from(schema.games).where(and(eq(schema.games.id, gameId), eq(schema.games.ownerId, ownerId)));
  if (!g || g.status === "removed") throw new GameError("No game with that id belongs to you.");
  return g;
}

/** The newest version of each of a game's data sets (without their rows). */
export async function latestData(gameId: string): Promise<Record<string, DataMeta>> {
  const rows = await db
    .selectDistinctOn([schema.gameData.name], {
      id: schema.gameData.id, gameId: schema.gameData.gameId, name: schema.gameData.name, version: schema.gameData.version,
      description: schema.gameData.description, release: schema.gameData.release, keyField: schema.gameData.keyField,
      rowCount: schema.gameData.rowCount, bytes: schema.gameData.bytes, batchId: schema.gameData.batchId,
      note: schema.gameData.note, createdAt: schema.gameData.createdAt,
    })
    .from(schema.gameData)
    .where(eq(schema.gameData.gameId, gameId))
    .orderBy(schema.gameData.name, desc(schema.gameData.version));
  return Object.fromEntries(rows.map((r) => [r.name, r]));
}

async function versionRow(gameId: string, name: string, version?: number) {
  const where = version
    ? and(eq(schema.gameData.gameId, gameId), eq(schema.gameData.name, name), eq(schema.gameData.version, version))
    : and(eq(schema.gameData.gameId, gameId), eq(schema.gameData.name, name));
  const [row] = await db.select().from(schema.gameData).where(where).orderBy(desc(schema.gameData.version)).limit(1);
  return row ?? null;
}

export type SaveDataInput = {
  gameId: string;
  name: string;
  rows: unknown[];
  mode?: "replace" | "append";
  description?: string;
  release?: "all" | "daily";
  keyField?: string;
  batchId?: string;
  note?: string;
};

/**
 * Saves rows into a data set as a new version (draft until the game is published).
 * "append" adds to the newest version. Rows sent in batches with one batchId build up a single version.
 */
async function recentlyCreated(dataId: string) {
  const [r] = await db
    .select({ recent: sql<boolean>`${schema.gameData.createdAt} > now()::timestamp - interval '30 minutes'` })
    .from(schema.gameData)
    .where(eq(schema.gameData.id, dataId));
  return !!r?.recent;
}

export async function saveData(ownerId: string, input: SaveDataInput) {
  const g = await ownerOf(ownerId, input.gameId);
  if (!NAME.test(input.name)) throw new GameError(`"${input.name}" can't be a data set name. Use lower case letters, numbers, - or _, starting with a letter (e.g. "puzzles").`);
  const latest = await versionRow(g.id, input.name);
  if (!latest) {
    const count = Object.keys(await latestData(g.id)).length;
    if (count >= DATA_LIMITS.maxSets) throw new GameError(`A game can have up to ${DATA_LIMITS.maxSets} data sets. Combine some, or reuse an existing one.`);
  }
  const incoming = normalizeRows(input.rows);
  // Batches of one upload build up one version while they keep arriving. The database's own clock decides,
  // since created_at is stored without a time zone.
  const sameBatch = !!(input.batchId && latest && latest.batchId === input.batchId && (await recentlyCreated(latest.id)));
  const mode = input.mode ?? "replace";
  const rows = sameBatch || (mode === "append" && latest) ? [...(latest?.rows ?? []), ...incoming] : incoming;
  const release = input.release ?? latest?.release ?? "all";
  const report = reportData(rows, { release, keyField: input.keyField ?? latest?.keyField, today: utcToday() });
  const blocking = report.issues.filter((i) => i.level === "fail");
  if (blocking.length) throw new GameError(blocking.map((i) => i.text).join("\n"));

  const fields = {
    description: input.description ?? latest?.description ?? "",
    release,
    keyField: report.keyField,
    rows,
    rowCount: report.rows,
    bytes: report.bytes,
    batchId: input.batchId ?? null,
    note: input.note ?? (sameBatch ? latest!.note : mode === "append" ? `added ${incoming.length} rows` : ""),
  };
  let version: number;
  if (sameBatch) {
    version = latest!.version;
    await db.update(schema.gameData).set(fields).where(eq(schema.gameData.id, latest!.id));
  } else {
    version = (latest?.version ?? 0) + 1;
    await db.insert(schema.gameData).values({ id: newId(), gameId: g.id, name: input.name, version, ...fields });
  }
  await db.update(schema.games).set({ updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  const live = g.status === "published" ? (g.publishedData?.[input.name] ?? null) : null;
  return { gameId: g.id, name: input.name, version, live, added: incoming.length, release, report };
}

/** One data set for the creator: its report and a page of rows. */
export async function getDataSet(ownerId: string, gameId: string, name: string, opts: { version?: number; offset?: number; limit?: number } = {}) {
  const g = await ownerOf(ownerId, gameId);
  const row = await versionRow(g.id, name, opts.version);
  if (!row) throw new GameError(`This game has no data set called "${name}".`);
  const offset = Math.max(0, opts.offset ?? 0);
  const limit = Math.min(200, Math.max(1, opts.limit ?? 25));
  const report: DataReport = reportData(row.rows, { release: row.release, keyField: row.keyField, today: utcToday() });
  return {
    ...meta(row),
    createdAt: row.createdAt.toISOString(),
    live: g.status === "published" ? (g.publishedData?.[name] ?? null) : null,
    report: { ...report, sample: [] },
    offset,
    rows: row.rows.slice(offset, offset + limit),
  };
}

/** Every data set of a game with its draft and live versions, for MESH Studio. */
export async function dataSummary(gameId: string, publishedData: Record<string, number> | null, published: boolean) {
  const latest = await latestData(gameId);
  return Object.values(latest).map((d) => ({
    name: d.name,
    description: d.description,
    version: d.version,
    live: published ? (publishedData?.[d.name] ?? null) : null,
    rows: d.rowCount,
    bytes: d.bytes,
    release: d.release,
    keyField: d.keyField,
    updatedAt: d.createdAt.toISOString(),
  }));
}

/**
 * Rows a game may read while it plays. Live games read the versions pinned at publish;
 * previews read the newest. Daily data is only served up to the current day.
 */
export async function servedRows(game: { id: string; publishedData: Record<string, number> | null }, name: string, stage: "live" | "preview") {
  const version = stage === "live" ? game.publishedData?.[name] : undefined;
  if (stage === "live" && !version) return null;
  const row = await versionRow(game.id, name, version);
  if (!row) return null;
  return { version: row.version, keyField: row.keyField, release: row.release, rows: releasedRows(row.rows, row.release, row.keyField, utcToday()) };
}
