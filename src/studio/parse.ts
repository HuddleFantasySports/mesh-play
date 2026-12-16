// Turns a creator's file (CSV, TSV or JSON) into data rows, in the browser, before upload.

export type Parsed = { rows: Record<string, unknown>[]; columns: string[]; format: "csv" | "tsv" | "json" };

function parseDelimited(text: string, sep: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x !== "")) out.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== "")) out.push(row);
  return out;
}

/** "12" -> 12, "true" -> true, "a|b|c" stays text. Leading zeros (zip codes, ids) stay text. */
function typed(v: string): unknown {
  const t = v.trim();
  if (t === "") return null;
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(t)) return Number(t);
  if (t === "true" || t === "false") return t === "true";
  return t;
}

export function parseFile(name: string, text: string): Parsed {
  const clean = text.replace(/^﻿/, "");
  if (/\.json$/i.test(name) || /^\s*[[{]/.test(clean)) {
    const data = JSON.parse(clean) as unknown;
    const list = Array.isArray(data)
      ? data
      : data && typeof data === "object"
        ? (Object.values(data).find(Array.isArray) as unknown[] | undefined) ?? [data]
        : [];
    const rows = list.map((r) => (r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : { value: r }));
    const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    return { rows, columns, format: "json" };
  }
  const sep = /\.tsv$/i.test(name) || (clean.split("\n")[0] ?? "").includes("\t") ? "\t" : ",";
  const table = parseDelimited(clean, sep);
  if (table.length < 2) throw new Error("The file needs a header row and at least one row of data.");
  const header = table[0].map((h, i) => h.trim() || `column_${i + 1}`);
  const rows = table.slice(1).map((cells) => Object.fromEntries(header.map((h, i) => [h, typed(cells[i] ?? "")])));
  return { rows, columns: header, format: sep === "\t" ? "tsv" : "csv" };
}

/** A data set name from a file name: "Week 3 Puzzles.csv" -> "week-3-puzzles". */
export function nameFromFile(file: string) {
  const base = file.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return /^[a-z]/.test(base) ? base : `data-${base || "set"}`.slice(0, 40);
}

/** Daily if a date-like column holds YYYY-MM-DD values. */
export function guessDaily(p: Parsed): string | null {
  const col = p.columns.find((c) => /^(date|day)$/i.test(c));
  if (!col) return null;
  const sample = p.rows.slice(0, 50).map((r) => String(r[col] ?? ""));
  return sample.length && sample.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)) ? col : null;
}

/** Splits rows into upload batches of at most ~250 KB and 1,000 rows. */
export function batches<T>(rows: T[], maxBytes = 250_000, maxRows = 1000): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let size = 0;
  for (const r of rows) {
    const s = JSON.stringify(r).length + 1;
    if (cur.length && (size + s > maxBytes || cur.length >= maxRows)) { out.push(cur); cur = []; size = 0; }
    cur.push(r);
    size += s;
  }
  if (cur.length) out.push(cur);
  return out;
}
