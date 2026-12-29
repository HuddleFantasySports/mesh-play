// Small changes to a game's code: find a piece of it, put another in its place.
// Kept free of imports so it can be tested on its own.

export type Edit = { find: string; replace: string; all?: boolean };

const short = (s: string) => { const t = s.trim().replace(/\s+/g, " "); return t.length > 70 ? `${t.slice(0, 70)}…` : t; };

/** Makes every edit in order, or none of them: throws with every edit that doesn't fit. */
export function applyEdits(html: string, edits: Edit[]): string {
  const problems: string[] = [];
  let out = html;
  edits.forEach((e, i) => {
    const parts = e.find ? out.split(e.find) : [out];
    const found = parts.length - 1;
    if (!found) return void problems.push(`Edit ${i + 1} wasn't found in the newest version: "${short(e.find)}".`);
    if (found > 1 && !e.all) return void problems.push(`Edit ${i + 1} fits ${found} places: "${short(e.find)}". Include more of the code around it, or set all to change every one.`);
    out = parts.join(e.replace);
  });
  if (problems.length) throw new Error(`Nothing was saved. ${problems.join(" ")} Call get_game for the current code, then try again.`);
  return out;
}
