// MESH's data checks. Run on every data save; the result is the data report the
// creator sees in MESH Studio. Kept free of imports so it can be tested on its own.

export const DATA_LIMITS = { maxRows: 50_000, maxRowBytes: 20_000, maxBytes: 4_000_000, maxSets: 12 };

export type Field = { name: string; filled: number; type: "text" | "number" | "boolean" | "list" | "object" | "mixed" };
export type DataReport = {
  rows: number;
  bytes: number;
  fields: Field[];
  keyField: string | null;
  duplicateKeys: string[];
  days?: { first: string; last: string; count: number; gaps: string[]; aheadOfToday: number };
  issues: { level: "fail" | "warn"; text: string }[];
  sample: Record<string, unknown>[];
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const typeOf = (v: unknown): Field["type"] =>
  Array.isArray(v) ? "list" : typeof v === "number" ? "number" : typeof v === "boolean" ? "boolean" : typeof v === "object" ? "object" : "text";

/** Accepts rows as objects, or plain values (strings, numbers) that become { value }. */
export function normalizeRows(input: unknown[]): Record<string, unknown>[] {
  return input.map((r) => (r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : { value: r }));
}

function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function reportData(
  rows: Record<string, unknown>[],
  opts: { release: "all" | "daily"; keyField?: string | null; today: string },
): DataReport {
  const issues: DataReport["issues"] = [];
  const bytes = new TextEncoder().encode(JSON.stringify(rows)).length;
  if (rows.length === 0) issues.push({ level: "fail", text: "No rows to save." });
  if (rows.length > DATA_LIMITS.maxRows) issues.push({ level: "fail", text: `${rows.length.toLocaleString()} rows; the limit is ${DATA_LIMITS.maxRows.toLocaleString()} per data set.` });
  if (bytes > DATA_LIMITS.maxBytes) issues.push({ level: "fail", text: `${Math.round(bytes / 1000)} KB; the limit is ${DATA_LIMITS.maxBytes / 1_000_000} MB per data set.` });
  const big = rows.findIndex((r) => JSON.stringify(r).length > DATA_LIMITS.maxRowBytes);
  if (big >= 0) issues.push({ level: "fail", text: `Row ${big + 1} is over ${DATA_LIMITS.maxRowBytes / 1000} KB. Split it into smaller rows.` });

  // Fields, in first-seen order, with how many rows fill each one.
  const seen = new Map<string, { filled: number; types: Set<Field["type"]> }>();
  for (const r of rows) {
    for (const [k, v] of Object.entries(r)) {
      const f = seen.get(k) ?? { filled: 0, types: new Set() };
      if (v !== null && v !== undefined && v !== "") { f.filled++; f.types.add(typeOf(v)); }
      seen.set(k, f);
    }
  }
  const fields: Field[] = [...seen].map(([name, f]) => ({ name, filled: f.filled, type: f.types.size === 1 ? [...f.types][0] : f.types.size ? "mixed" : "text" }));

  const keyField = opts.keyField ?? (opts.release === "daily" ? (seen.has("date") ? "date" : seen.has("day") ? "day" : "key") : seen.has("key") ? "key" : null);
  const duplicateKeys: string[] = [];
  let days: DataReport["days"];
  if (keyField) {
    const counts = new Map<string, number>();
    rows.forEach((r) => { const k = r[keyField]; if (k !== undefined && k !== null && k !== "") counts.set(String(k), (counts.get(String(k)) ?? 0) + 1); });
    const missingKey = rows.length - [...counts.values()].reduce((a, b) => a + b, 0);
    if (missingKey) issues.push({ level: opts.release === "daily" ? "fail" : "warn", text: `${missingKey} row${missingKey > 1 ? "s have" : " has"} no "${keyField}".` });
    for (const [k, n] of counts) if (n > 1) duplicateKeys.push(k);
    if (duplicateKeys.length && opts.release === "daily") issues.push({ level: "warn", text: `${duplicateKeys.length} day${duplicateKeys.length > 1 ? "s have" : " has"} more than one row (${duplicateKeys.slice(0, 3).join(", ")}). MESH.data.forDay returns the first.` });

    if (opts.release === "daily") {
      const keys = [...counts.keys()];
      const bad = keys.filter((k) => !DAY.test(k));
      if (bad.length) issues.push({ level: "fail", text: `Daily rows need a YYYY-MM-DD "${keyField}". Not dates: ${bad.slice(0, 3).join(", ")}.` });
      const sorted = keys.filter((k) => DAY.test(k)).sort();
      if (sorted.length) {
        const have = new Set(sorted);
        const gaps: string[] = [];
        for (let d = sorted[0]; d < sorted[sorted.length - 1] && gaps.length < 30; d = addDays(d, 1)) if (!have.has(d)) gaps.push(d);
        const aheadOfToday = sorted.filter((d) => d > opts.today).length;
        days = { first: sorted[0], last: sorted[sorted.length - 1], count: sorted.length, gaps, aheadOfToday };
        if (gaps.length) issues.push({ level: "warn", text: `Missing ${gaps.length === 30 ? "30+" : gaps.length} day${gaps.length > 1 ? "s" : ""} between ${sorted[0]} and ${days.last}, starting ${gaps[0]}.` });
        if (days.last < opts.today) issues.push({ level: "warn", text: `The last puzzle is ${days.last}, which has passed. Add more days or players will see nothing new.` });
        else if (aheadOfToday < 7) issues.push({ level: "warn", text: `Puzzles run out on ${days.last}. Add more soon.` });
      }
    }
  }
  return { rows: rows.length, bytes, fields, keyField, duplicateKeys, days, issues, sample: rows.slice(0, 5) };
}

/** Rows a player may see today: daily data only up to tomorrow (players ahead of UTC). */
export function releasedRows(rows: Record<string, unknown>[], release: "all" | "daily", keyField: string | null, today: string) {
  if (release !== "daily" || !keyField) return rows;
  const limit = addDays(today, 1);
  return rows.filter((r) => String(r[keyField] ?? "") <= limit);
}
