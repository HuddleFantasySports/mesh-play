// Rows an AI writes as short text instead of JSON: about a quarter of the length, on the creator's own plan.
import { parseFile } from "../studio/parse.ts";

const TEXT = new Set(["bank", "name", "note", "prompt"]);

/** First line is the field names. "|" separates several values in one cell; aliases is always a list. */
export function rowsFromText(text: string): Record<string, unknown>[] {
  const lines = text.trim();
  if (/^[[{]/.test(lines)) throw new Error("text takes comma-separated lines with the field names on the first one. Send JSON as rows instead.");
  const { rows, columns } = parseFile("rows.csv", lines);
  return rows.map((r) =>
    Object.fromEntries(columns.map((c) => {
      const v = r[c];
      if (c === "aliases") return [c, v === null ? [] : String(v).split("|").map((x) => x.trim()).filter(Boolean)];
      if (TEXT.has(c)) return [c, v === null ? "" : String(v)];
      return [c, typeof v === "string" && v.includes("|") ? v.split("|").map((x) => x.trim()).filter(Boolean) : v];
    })),
  );
}
