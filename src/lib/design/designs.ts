// The Design step's storage: rounds of three designs per game, the creator's pick, and serving a design's screen.
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { GameError, newId, ownedGame } from "@/lib/games";
import { limitCreator } from "@/lib/ratelimit";
import { checkDesignHtml, DESIGN_LIMITS, skillInfo, type DesignSkill } from "./rules";
import type { DesignCard, DesignRound } from "@/studio/types";

type Row = typeof schema.gameDesigns.$inferSelect;
const card = (d: Row, chosenId: string | null): DesignCard => {
  const s = skillInfo(d.skill);
  return { id: d.id, round: d.round, slot: d.slot, skill: d.skill, skillName: s.name, by: s.by, title: d.title, notes: d.notes, theme: d.theme, chosen: d.id === chosenId };
};

async function rounds(gameId: string) {
  const [r] = await db.select({ max: sql<number>`coalesce(max(${schema.gameDesigns.round}), 0)::int` }).from(schema.gameDesigns).where(eq(schema.gameDesigns.gameId, gameId));
  return r.max;
}

async function designRow(gameId: string, designId: string) {
  const [d] = await db.select().from(schema.gameDesigns).where(and(eq(schema.gameDesigns.gameId, gameId), eq(schema.gameDesigns.id, designId)));
  if (!d) throw new GameError("No design with that id in this game. Check the designId from show_designs or MESH Studio.");
  return d;
}

/** Everything the AI needs to draw the next round: the game, the brief, the next round's number, the design it builds on, themes used so far. */
export async function nextRoundInput(ownerId: string, gameId: string, input: { brief?: string; basedOn?: string }) {
  const g = await ownedGame(ownerId, gameId);
  const brief = input.brief?.trim();
  if (brief && brief !== g.designBrief) await db.update(schema.games).set({ designBrief: brief, updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  const parent = input.basedOn ? await designRow(g.id, input.basedOn) : null;
  const used = await db.selectDistinct({ theme: schema.gameDesigns.theme }).from(schema.gameDesigns).where(eq(schema.gameDesigns.gameId, g.id));
  const round = (await rounds(g.id)) + 1;
  if (round > DESIGN_LIMITS.maxRounds) throw new GameError(`This game has had ${DESIGN_LIMITS.maxRounds} design rounds. Pick one of the designs so far to build from.`);
  return { game: g, brief: brief || g.designBrief || "", round, parent, usedThemes: used.map((u) => u.theme).filter((t): t is string => !!t) };
}

export type NewDesign = { skill: DesignSkill; title: string; notes: string; html: string };

/** Saves a round of designs. Each one's screen must pass checkDesignHtml. */
export async function saveRound(ownerId: string, input: { gameId: string; basedOn?: string; change?: string; theme?: string; designs: NewDesign[] }) {
  const g = await ownedGame(ownerId, input.gameId);
  await limitCreator("designRound", ownerId);
  const skills = input.designs.map((d) => d.skill);
  if (new Set(skills).size !== skills.length) throw new GameError("Each design in a round comes from a different skill: one frontend-design, one impeccable, one hallmark.");
  const problems = input.designs.flatMap((d) => checkDesignHtml(d.html).map((p) => `"${d.title}": ${p}`));
  if (problems.length) throw new GameError(`MESH couldn't show these designs. Fix this and call show_designs again:\n- ${problems.join("\n- ")}`);
  if (input.basedOn) await designRow(g.id, input.basedOn);
  const round = (await rounds(g.id)) + 1;
  if (round > DESIGN_LIMITS.maxRounds) throw new GameError(`This game has had ${DESIGN_LIMITS.maxRounds} design rounds. Pick one of the designs so far to build from.`);
  const order = (s: string) => ["frontend-design", "impeccable", "hallmark"].indexOf(s);
  const sorted = [...input.designs].sort((a, b) => order(a.skill) - order(b.skill));
  const rows = sorted.map((d, slot) => ({
    id: newId(), gameId: g.id, round, slot, skill: d.skill, title: d.title.trim(), notes: d.notes.trim(), html: d.html,
    theme: d.skill === "hallmark" ? input.theme ?? null : null,
    parentId: input.basedOn ?? null, request: input.change?.trim() || null,
  }));
  // A unique (game, round) can't be enforced across rows, so a racing second save just becomes the next round.
  await db.insert(schema.gameDesigns).values(rows);
  await db.update(schema.games).set({ updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  return { round, ids: rows.map((r) => ({ id: r.id, skill: r.skill, title: r.title })) };
}

/** A round as MESH Studio shows it (the newest one by default), without the screens' HTML. */
export async function designRound(ownerId: string, gameId: string, round?: number): Promise<DesignRound | null> {
  const g = await ownedGame(ownerId, gameId);
  const total = await rounds(g.id);
  if (!total) return null;
  const at = round && round >= 1 && round <= total ? round : total;
  const rows = await db.select().from(schema.gameDesigns).where(and(eq(schema.gameDesigns.gameId, g.id), eq(schema.gameDesigns.round, at))).orderBy(asc(schema.gameDesigns.slot));
  const first = rows[0];
  const parent = first?.parentId ? await db.select().from(schema.gameDesigns).where(eq(schema.gameDesigns.id, first.parentId)).then((r) => r[0] ?? null) : null;
  const chosen = g.designId ? await db.select().from(schema.gameDesigns).where(eq(schema.gameDesigns.id, g.designId)).then((r) => r[0] ?? null) : null;
  return {
    round: at,
    rounds: total,
    brief: g.designBrief ?? "",
    designs: rows.map((d) => card(d, g.designId)),
    parent: parent ? card(parent, g.designId) : null,
    request: first?.request ?? null,
    chosen: chosen ? card(chosen, g.designId) : null,
  };
}

/** The creator's pick: the design the game is built from. */
export async function chooseDesign(ownerId: string, gameId: string, designId: string) {
  const g = await ownedGame(ownerId, gameId);
  const d = await designRow(g.id, designId);
  await db.update(schema.games).set({ designId: d.id, designChosenAt: new Date(), updatedAt: new Date() }).where(eq(schema.games.id, g.id));
  return card(d, d.id);
}

/** A design with its screen, for the AI to build from: the chosen one unless designId says otherwise. */
export async function getDesign(ownerId: string, gameId: string, designId?: string) {
  const g = await ownedGame(ownerId, gameId);
  const id = designId ?? g.designId;
  if (!id) {
    const any = await rounds(g.id);
    throw new GameError(any ? "The creator hasn't chosen a design yet. Wait for them to pick one in MESH Studio." : "This game has no designs yet. Make some first (get_design_kit, then show_designs).");
  }
  const d = await designRow(g.id, id);
  return { ...card(d, g.designId), brief: g.designBrief ?? "", html: d.html };
}

/** The chosen design's name for a game's summary, or null. */
export async function chosenDesign(gameId: string, designId: string | null) {
  if (!designId) return null;
  const [d] = await db.select({ id: schema.gameDesigns.id, title: schema.gameDesigns.title, skill: schema.gameDesigns.skill }).from(schema.gameDesigns).where(and(eq(schema.gameDesigns.gameId, gameId), eq(schema.gameDesigns.id, designId)));
  return d ? { ...d, skillName: skillInfo(d.skill).name } : null;
}

/** How many design rounds a game has had. */
export const designRounds = rounds;

/** A design's screen for MESH Studio (or an admin), checked against the game's preview key or review key. */
export async function designForFrame(gameId: string, designId: string, key: { previewKey?: string; review?: boolean }) {
  const [row] = await db
    .select({ html: schema.gameDesigns.html, previewKey: schema.games.previewKey, status: schema.games.status })
    .from(schema.gameDesigns)
    .innerJoin(schema.games, eq(schema.games.id, schema.gameDesigns.gameId))
    .where(and(eq(schema.gameDesigns.gameId, gameId), eq(schema.gameDesigns.id, designId)))
    .orderBy(desc(schema.gameDesigns.createdAt))
    .limit(1);
  if (!row) return null;
  if (key.review) return row.html;
  if (row.status === "removed" || !key.previewKey || key.previewKey !== row.previewKey) return null;
  return row.html;
}
