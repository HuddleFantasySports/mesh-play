// Changing a few rows of a data set without sending all of it again.
// Kept free of imports so it can be tested on its own.

type Row = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The fields that tell rows apart: the date for daily rows, bank and name for answers, or whatever names a row. */
export function rowKeys(rows: Row[], keyField: string | null, release: string): string[] | null {
  const has = (f: string) => rows.length > 0 && rows.every((r) => r[f] !== undefined && r[f] !== null);
  if (release === "daily") return [keyField ?? "date"];
  if (has("bank") && has("name")) return ["bank", "name"];
  if (keyField && has(keyField)) return [keyField];
  const only = ["id", "name"].find(has);
  return only ? [only] : null;
}

/** Changes the rows that match, adds the ones that don't, and drops the ones matching every field of a remove entry. */
export function mergeRows(existing: Row[], incoming: Row[], remove: Row[], keys: string[] | null) {
  const wanted = remove.filter((r) => Object.keys(r).length > 0);
  const missed = wanted.filter((x) => !existing.some((r) => Object.entries(x).every(([k, v]) => same(r[k], v))));
  if (missed.length) throw new Error(`Nothing was saved. No rows match ${missed.map((m) => JSON.stringify(m)).slice(0, 5).join(", ")}. Read the data with get_data first.`);
  let rows = existing.filter((r) => !wanted.some((x) => Object.entries(x).every(([k, v]) => same(r[k], v))));
  const removed = existing.length - rows.length;
  if (incoming.length && !keys) throw new Error("These rows have nothing to tell them apart, so MESH can't update some of them. Send all of them with mode \"replace\".");
  const id = (r: Row) => JSON.stringify(keys!.map((k) => r[k]));
  let changed = 0;
  for (const x of incoming) {
    if (keys!.some((k) => x[k] === undefined || x[k] === null)) throw new Error(`Nothing was saved. Every row needs ${keys!.join(" and ")} so MESH knows which one to change.`);
    let hit = false;
    rows = rows.map((r) => (id(r) === id(x) ? ((hit = true), { ...r, ...x }) : r));
    if (hit) changed++; else rows.push(x);
  }
  return { rows, changed, added: incoming.length - changed, removed };
}
