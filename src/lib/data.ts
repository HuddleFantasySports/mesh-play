import { limitCreator } from "./ratelimit";
import { and, desc, eq, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { db, schema } from "./db";
import { DATA_LIMITS, normalizeRows, releasedRows, reportData, type DataReport } from "./data-report";
import { GameError } from "./errors";
import { takenDownMessage } from "./moderation";
import { BATCH_WINDOW_MINUTES, planSave } from "./data-batch";
import { mergeRows, rowKeys } from "./merge-rows";
import { questionList } from "./question-list";
import { addDays, checkBanks, MAX_DAYS_AHEAD, puzzlesEnd } from "./puzzles";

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
  if (!g) throw new GameError("No game with that id belongs to you.");
  if (g.status === "removed") throw new GameError(takenDownMessage(g));
  return g;
}

/** The newest version of each of a game's data sets (without their rows). */
export async function latestData(gameId: string): Promise<Record<string, DataMeta>> {
  const rows = await db
    .selectDistinctOn([schema.gameData.name], {
      id: schema.gameData.id, gameId: schema.gameData.gameId, name: schema.gameData.name, version: schema.gameData.version,
      description: schema.gameData.description, release: schema.gameData.release, keyField: schema.gameData.keyField,
      rowCount: schema.gameData.rowCount, bytes: schema.gameData.bytes, batchId: schema.gameData.batchId,
      note: schema.gameData.note, createdAt: schema.gameData.createdAt, updatedAt: schema.gameData.updatedAt,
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
  mode?: "replace" | "append" | "update";
  /** With mode "update": rows to drop, each named by the fields that match it. */
  remove?: Record<string, unknown>[];
  description?: string;
  release?: "all" | "daily";
  keyField?: string;
  batchId?: string;
  note?: string;
};

/** Whether a data version's newest batch arrived within the batch window (by the database's clock: times are stored without a time zone). */
async function stillOpen(dataId: string) {
  const [r] = await db
    .select({ open: sql<boolean>`${schema.gameData.updatedAt} > now()::timestamp - make_interval(mins => ${BATCH_WINDOW_MINUTES})` })
    .from(schema.gameData)
    .where(eq(schema.gameData.id, dataId));
  return !!r?.open;
}

/** Postgres refused a duplicate (game, name, version): another save got there first. */
const isDuplicate = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
};

/**
 * Saves rows into a data set as a new version (draft until the game is published).
 * "append" adds to the newest version. "update" changes the rows that match, adds new ones and drops the ones in remove. Rows sent in batches with one batchId build up a single version.
 * The version players get is never changed in place, and a batch that arrives after its upload closed is refused.
 * Saves that race each other are retried, so no batch overwrites another.
 */
export async function saveData(ownerId: string, input: SaveDataInput) {
  const g = await ownerOf(ownerId, input.gameId);
  await limitCreator("saveData", ownerId);
  if (!NAME.test(input.name)) throw new GameError(`"${input.name}" can't be a data set name. Use lower case letters, numbers, - or _, starting with a letter (e.g. "puzzles").`);
  const mode = input.mode ?? "replace";
  if (input.remove?.length && mode !== "update") throw new GameError('remove only works with mode "update".');
  if (mode === "update" && input.batchId) throw new GameError('Mode "update" is for a few rows, so it doesn\'t take a batchId.');
  const incoming = mode === "update" && !input.rows.length ? [] : normalizeRows(input.rows);
  for (let attempt = 0; attempt < 4; attempt++) {
    const latest = await versionRow(g.id, input.name);
    if (!latest) {
      const count = Object.keys(await latestData(g.id)).length;
      if (count >= DATA_LIMITS.maxSets) throw new GameError(`A game can have up to ${DATA_LIMITS.maxSets} data sets. Combine some, or reuse an existing one.`);
    }
    const sameBatch = !!(input.batchId && latest && latest.batchId === input.batchId);
    const plan = planSave(
      latest && { version: latest.version, batchId: latest.batchId, recent: sameBatch && (await stillOpen(latest.id)), pinned: g.publishedData?.[input.name] === latest.version },
      { mode: mode === "append" ? "append" : "replace", batchId: input.batchId },
    );
    if (plan.kind === "error") throw new GameError(plan.message);
    const keep = plan.kind === "add" || plan.start === "keep";
    const release = input.release ?? latest?.release ?? "all";
    let rows = keep ? [...(latest?.rows ?? []), ...incoming] : incoming;
    let changed: { changed: number; added: number; removed: number } | null = null;
    if (mode === "update") {
      if (!latest) throw new GameError(`This game has no data set called "${input.name}" to update.`);
      try {
        const merged = mergeRows(latest.rows, incoming, input.remove ?? [], rowKeys(latest.rows, input.keyField ?? latest.keyField, release));
        rows = merged.rows;
        changed = merged;
      } catch (e) { throw new GameError((e as Error).message); }
    }
    const report = reportData(rows, { release, keyField: input.keyField ?? latest?.keyField, today: utcToday() });
    const furthest = addDays(utcToday(), MAX_DAYS_AHEAD);
    if (report.days && report.days.last > furthest) throw new GameError(`Puzzles can be scheduled up to six months ahead (${furthest}). These run to ${report.days.last}. Save fewer days and add more later.`);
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
      note: input.note ?? (sameBatch ? latest!.note : mode === "append" ? `added ${incoming.length} rows` : changed ? [changed.changed && `changed ${changed.changed}`, changed.added && `added ${changed.added}`, changed.removed && `removed ${changed.removed}`].filter(Boolean).join(", ") : ""),
    };
    let version: number;
    if (plan.kind === "add") {
      version = latest!.version;
      // Only if no other batch landed since we read it (every batch adds rows, so the count changes).
      const done = await db
        .update(schema.gameData)
        .set({ ...fields, updatedAt: sql`now()` })
        .where(and(eq(schema.gameData.id, latest!.id), eq(schema.gameData.rowCount, latest!.rowCount)))
        .returning({ id: schema.gameData.id });
      if (!done.length) continue;
    } else {
      version = (latest?.version ?? 0) + 1;
      try {
        await db.insert(schema.gameData).values({ id: newId(), gameId: g.id, name: input.name, version, ...fields });
      } catch (e) {
        if (isDuplicate(e)) continue;
        throw e;
      }
    }
    await db.update(schema.games).set({ updatedAt: new Date() }).where(eq(schema.games.id, g.id));
    const live = g.status === "published" ? (g.publishedData?.[input.name] ?? null) : null;
    return { gameId: g.id, name: input.name, version, live, added: changed ? changed.added : incoming.length, updated: changed && { changed: changed.changed, added: changed.added, removed: changed.removed }, release, report };
  }
  throw new GameError("Other saves to this data set kept arriving at the same time. Send this batch again.");
}

/** The newest rows of every data set a game has. */
async function newestSets(gameId: string) {
  const names = Object.keys(await latestData(gameId));
  const rows = await Promise.all(names.map((name) => versionRow(gameId, name)));
  return rows.filter((r): r is DataRow => !!r);
}

/** The last day the newest data has a puzzle for, or null when the game has no daily data. */
export const newestPuzzlesEnd = async (gameId: string) => puzzlesEnd(await newestSets(gameId));

/** The last day the live versions of a game's data have a puzzle for. */
export async function servedPuzzlesEnd(gameId: string, live: Record<string, number> | null) {
  const rows = await Promise.all(Object.entries(live ?? {}).map(([name, version]) => versionRow(gameId, name, version)));
  return puzzlesEnd(rows.filter((r): r is DataRow => !!r));
}

/** Whether a game's questions and answer lists hold up together (lib/puzzles.ts checkBanks). */
export const bankIssues = async (gameId: string) => checkBanks(await newestSets(gameId));

/** A day's questions and answers for the creator to look over (lib/question-list.ts), from the newest data. */
export async function questionsFor(ownerId: string, gameId: string, day?: string) {
  const g = await ownerOf(ownerId, gameId);
  return questionList(await newestSets(g.id), day ?? utcToday());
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
    updatedAt: d.updatedAt.toISOString(),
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
