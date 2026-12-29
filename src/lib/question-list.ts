// A day's questions and answers, read from a game's own data, for the creator to look over in the chat.
// Kept free of runtime imports so it can be tested on its own.

type Row = Record<string, unknown>;
type DataSet = { name?: string; release: string; keyField: string | null; rows: Row[] };

export type ListedAnswer = { name: string; points: number | null; note: string };
export type ListedQuestion = {
  prompt: string;
  /** Every answer it takes, best known first, or the one right answer. */
  answers: ListedAnswer[];
  total: number;
  /** Clues or a hint, if it has them. */
  clues: string[];
};
export type QuestionList = { date: string | null; previous: string | null; next: string | null; items: ListedQuestion[] };

const MAX_ANSWERS = 150;
const MAX_ITEMS = 20;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const first = (r: Row, ...keys: string[]) => keys.map((k) => str(r[k])).find(Boolean) ?? "";

function listed(q: Row, answers: Row[]): ListedQuestion | null {
  const prompt = first(q, "prompt", "question", "text");
  const clues = (Array.isArray(q.clues) ? q.clues : [q.hint]).map((c) => (c && typeof c === "object" ? first(c as Row, "text", "clue") : str(c))).filter(Boolean);
  if (typeof q.bank === "string") {
    if (!prompt) return null;
    const only = q.only && typeof q.only === "object" ? (q.only as Row) : {};
    // The same answers MESH.pool gives the game.
    const pool = answers
      .filter((r) => r.bank === q.bank && Object.entries(only).every(([k, v]) => ([] as unknown[]).concat(r[k]).map(String).includes(String(v))))
      .map((r) => ({ name: str(r.name), points: typeof r.points === "number" ? r.points : null, note: str(r.note) }))
      .filter((r) => r.name)
      .sort((a, b) => (a.points ?? 0) - (b.points ?? 0));
    return { prompt, answers: pool.slice(0, MAX_ANSWERS), total: pool.length, clues };
  }
  const answer = first(q, "answer", "name");
  if (!answer || (!prompt && !clues.length)) return null;
  const unit = str(q.unit);
  return { prompt: prompt || "Today's mystery answer", answers: [{ name: unit && unit !== "year" ? `${answer} ${unit}` : answer, points: null, note: str(q.note) }], total: 1, clues };
}

/** The questions for a day (or the closest day there is), or null when the game's data isn't questions and answers. */
export function questionList(sets: DataSet[], want: string): QuestionList | null {
  const answers = sets.filter((s) => s.release !== "daily").flatMap((s) => s.rows).filter((r) => typeof r.bank === "string");
  const read = (r: Row) => (Array.isArray(r.questions) ? (r.questions as Row[]) : [r]).filter((q) => q && typeof q === "object").map((q) => listed(q, answers)).filter((q): q is ListedQuestion => !!q);
  for (const s of sets.filter((x) => x.release === "daily")) {
    const key = s.keyField ?? "date";
    const days = [...s.rows].sort((a, b) => str(a[key]).localeCompare(str(b[key])));
    if (!days.length) continue;
    const i = Math.max(0, days.some((r) => str(r[key]) >= want) ? days.findIndex((r) => str(r[key]) >= want) : days.length - 1);
    const items = read(days[i]);
    if (items.length) return { date: str(days[i][key]), previous: i ? str(days[i - 1][key]) : null, next: i < days.length - 1 ? str(days[i + 1][key]) : null, items: items.slice(0, MAX_ITEMS) };
  }
  for (const s of sets.filter((x) => x.release !== "daily")) {
    const items = s.rows.filter((r) => first(r, "prompt", "question") || Array.isArray(r.questions)).flatMap(read);
    if (items.length) return { date: null, previous: null, next: null, items: items.slice(0, MAX_ITEMS) };
  }
  return null;
}
