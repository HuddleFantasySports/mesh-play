// How long a daily game's puzzles last, when to warn its creator, and whether its answers hold up.
// Kept free of imports so it can be tested on its own.

/** How far ahead puzzles can be scheduled: six months. */
export const MAX_DAYS_AHEAD = 184;

type Row = Record<string, unknown>;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

/** The last day every daily data set has a row for, or null when the game has no daily data. */
export function puzzlesEnd(sets: { release: string; keyField: string | null; rows: Row[] }[]): string | null {
  const ends = sets
    .filter((s) => s.release === "daily")
    .map((s) => s.rows.map((r) => String(r[s.keyField ?? "date"] ?? "")).filter((d) => DAY.test(d)).sort().at(-1))
    .filter((d): d is string => !!d);
  return ends.length ? ends.sort()[0] : null;
}

/** A game is over once its last puzzle day has passed everywhere, including places a day behind UTC. */
export const lastLiveDay = (today: string) => addDays(today, -1);
export const hasEnded = (end: string | null | undefined, today: string) => !!end && end < lastLiveDay(today);

export type PuzzleState = { end: string; daysLeft: number; ended: boolean };
export function puzzleState(end: string | null | undefined, today: string): PuzzleState | null {
  return end ? { end, daysLeft: Math.max(0, daysBetween(today, end)), ended: hasEnded(end, today) } : null;
}

/**
 * Which warning a game is due today, given the ones already sent for this end date: one at 14 days left
 * (or as soon as we notice, if it has fewer), then one a day through the last week. Null when none is due.
 */
export function warningDue(end: string, today: string, sent: number[]): number | null {
  const left = daysBetween(today, end);
  if (left < 0 || left > 14) return null;
  if (left <= 6) return sent.includes(left) ? null : left;
  return sent.length ? null : left;
}

export type Issue = { level: "fail" | "warn"; text: string };
type Bank = { names: Set<string>; points: number[] };

/**
 * Checks games that ask for one of many answers: daily rows with questions: [{ prompt, bank }], and answers
 * as { bank, name, points }. Finds questions nobody can answer, lists that are too short, and scoring where friends tie.
 */
export function checkBanks(sets: { release: string; keyField: string | null; rows: Row[] }[]): Issue[] {
  const issues: Issue[] = [];
  const answers = sets.filter((s) => s.release !== "daily").flatMap((s) => s.rows).filter((r) => typeof r.bank === "string" && typeof r.name === "string");
  const banks = new Map<string, Bank>();
  // Each question's own pool: its bank, narrowed by "only" the way MESH.pool does it in the game.
  const pool = (q: Row) => {
    const only = q.only && typeof q.only === "object" ? (q.only as Row) : {};
    const part = Object.entries(only).map(([k, v]) => `${k}: ${v}`).join(", ");
    const key = part ? `${q.bank} (${part})` : String(q.bank);
    if (!banks.has(key)) {
      const rows = answers.filter((r) => r.bank === q.bank && Object.entries(only).every(([k, v]) => ([] as unknown[]).concat(r[k]).map(String).includes(String(v))));
      if (rows.length) banks.set(key, { names: new Set(rows.map((r) => String(r.name))), points: rows.map((r) => r.points).filter((p): p is number => typeof p === "number") });
    }
    return key;
  };
  const used = new Set<string>();
  const lastAsked = new Map<string, string>();
  const repeats = new Set<string>();
  for (const s of sets.filter((x) => x.release === "daily")) {
    const rows = [...s.rows].sort((a, b) => String(a[s.keyField ?? "date"]).localeCompare(String(b[s.keyField ?? "date"])));
    for (const r of rows) {
      const day = String(r[s.keyField ?? "date"] ?? "");
      for (const q of Array.isArray(r.questions) ? (r.questions as Row[]) : []) {
        if (typeof q?.bank === "string") used.add(pool(q));
        const prompt = typeof q?.prompt === "string" ? q.prompt.trim().toLowerCase() : "";
        const before = prompt && lastAsked.get(prompt);
        if (before && DAY.test(before) && DAY.test(day) && daysBetween(before, day) < 7) repeats.add(String(q.prompt));
        if (prompt) lastAsked.set(prompt, day);
      }
    }
  }
  if (!used.size) return issues;
  const list = (xs: string[]) => xs.slice(0, 5).join("; ") + (xs.length > 5 ? ` and ${xs.length - 5} more` : "");
  const missing = [...used].filter((b) => !banks.has(b));
  if (missing.length) issues.push({ level: "fail", text: `Questions have no answers saved yet: ${list(missing)}. Save them too, or nobody can score.` });
  const short = [...used].filter((b) => banks.has(b) && banks.get(b)!.names.size < 8);
  if (short.length) issues.push({ level: "warn", text: `Too few answers in ${list(short)}: aim for 15 or more, never under 8, or change the question.` });
  const flat = [...used].filter((b) => { const p = banks.get(b)?.points ?? []; return p.length >= 8 && new Set(p).size < 4; });
  if (flat.length) issues.push({ level: "warn", text: `Friends will tie on ${list(flat)}: its answers have fewer than 4 different point values. Some are surely better known than others.` });
  const hard = [...used].filter((b) => { const p = banks.get(b)?.points ?? []; return p.length >= 8 && Math.min(...p) > 40; });
  if (hard.length) issues.push({ level: "warn", text: `No obvious answers in ${list(hard)}: if it left out the names everyone says, add them at about 20 points. If there really aren't any, keep the points honest and don't open with it.` });
  if (repeats.size) issues.push({ level: "warn", text: `Asked again within a week: ${list([...repeats])}. Vary them if you can. On a narrow topic a few repeats are fine.` });
  return issues;
}
