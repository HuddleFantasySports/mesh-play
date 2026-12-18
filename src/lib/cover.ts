// Each game gets a cover: a colour, an accent and a pattern, picked from its id so a game keeps
// the same cover everywhere (site, MESH Studio, share cards). Creator-made covers will replace
// these; until then they make every game look distinct.
export const COVERS: [bg: string, fg: string, accent: string][] = [
  ["#1F4FFF", "#fff", "#C6F432"],
  ["#1E6B34", "#fff", "#fff"],
  ["#F1E6CC", "#17325C", "#B42318"],
  ["#9C5A24", "#fff", "#FF9F5A"],
  ["#203731", "#FFB612", "#FFB612"],
  ["#22164A", "#fff", "#C6F432"],
  ["#EEF5FA", "#0F2A5C", "#C81E3A"],
  ["#111111", "#D4A72C", "#D4A72C"],
  ["#D92D20", "#fff", "#FFD43B"],
];

export const PATTERNS = ["clues", "field", "grid", "rings", "stripes", "court", "spotlight", "rink"] as const;
export type Pattern = (typeof PATTERNS)[number];

const hash = (id: string, salt = 0) => {
  let x = salt;
  for (const c of id) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return x;
};

/** A colour's brightness from 0 to 1, for picking text that reads on it. */
function lightness(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function coverColors(id: string): { bg: string; fg: string; accent: string; light: boolean } {
  const [bg, fg, accent] = COVERS[hash(id) % COVERS.length];
  return { bg, fg, accent, light: lightness(bg) > 0.6 };
}

/** The pattern drawn on a game's cover. */
export const coverPattern = (id: string): Pattern => PATTERNS[hash(id, 7) % PATTERNS.length];
