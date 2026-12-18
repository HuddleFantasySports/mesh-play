// A game's cover. Creators pick one in MESH Studio (a colour and a sports pattern, or their own
// image); until they do, the game gets one picked from its id, so it keeps the same cover
// everywhere (site, MESH Studio, share cards). Browser-safe: MESH Studio bundles this file.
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
export const PATTERN_LABEL: Record<Pattern, string> = {
  clues: "Clues", field: "Football field", grid: "Grid", rings: "Rings", stripes: "Stripes", court: "Court", spotlight: "Spotlight", rink: "Rink",
};

/** What a game's cover is, as stored on the game. Image covers are served from /cover/<gameId>. */
export type CoverSpec = { kind: "art"; pattern: Pattern; palette: number } | { kind: "image"; v: number; palette: number };

export type ResolvedCover = { bg: string; fg: string; accent: string; light: boolean; pattern: Pattern; palette: number; image: number | null };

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

/** Checks a stored or submitted cover; anything malformed counts as no cover. */
export function parseCover(x: unknown): CoverSpec | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const palette = typeof o.palette === "number" && Number.isInteger(o.palette) && o.palette >= 0 && o.palette < COVERS.length ? o.palette : 0;
  if (o.kind === "art" && PATTERNS.includes(o.pattern as Pattern)) return { kind: "art", pattern: o.pattern as Pattern, palette };
  if (o.kind === "image" && typeof o.v === "number" && Number.isInteger(o.v) && o.v > 0) return { kind: "image", v: o.v, palette };
  return null;
}

/** The cover a game shows: its own if it has one, otherwise the one picked from its id. */
export function resolveCover(id: string, spec?: unknown): ResolvedCover {
  const c = parseCover(spec);
  const palette = c ? c.palette : hash(id) % COVERS.length;
  const pattern = c?.kind === "art" ? c.pattern : PATTERNS[hash(id, 7) % PATTERNS.length];
  const [bg, fg, accent] = COVERS[palette];
  return { bg, fg, accent, light: lightness(bg) > 0.6, pattern, palette, image: c?.kind === "image" ? c.v : null };
}

export const coverColors = (id: string, spec?: unknown) => resolveCover(id, spec);

/** Where an image cover is served. Drafts need the game's preview key. */
export function coverImageUrl(base: string, gameId: string, v: number, previewKey?: string) {
  return `${base}/cover/${gameId}?v=${v}${previewKey ? `&k=${encodeURIComponent(previewKey)}` : ""}`;
}

/** The pattern art, as SVG markup for a 220×220 viewBox. Shared by the site and MESH Studio. */
export function coverArtSvg(p: Pattern, fg: string, accent: string): string {
  const font = `font-family="var(--font-display), Archivo, sans-serif"`;
  switch (p) {
    case "clues":
      return [0, 1, 2, 3, 4].map((i) => `<rect x="${16 + i * 24}" y="18" width="18" height="18" rx="3.5" fill="${i < 2 ? accent : "none"}" stroke="${i < 2 ? "none" : fg}" stroke-opacity="${i === 2 ? 0.9 : 0.4}" stroke-width="2"/>`).join("") +
        `<text x="206" y="128" text-anchor="end" ${font} font-weight="900" font-size="136" fill="${accent}" opacity="0.9">?</text>`;
    case "field":
      return `<g stroke="${fg}" stroke-opacity="0.25" stroke-width="2">${[22, 66, 110, 154, 198].map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="220"/>`).join("")}</g>` +
        `<g fill="${fg}" fill-opacity="0.3" ${font} font-weight="800" font-size="15"><text x="56" y="30">20</text><text x="100" y="30">30</text><text x="144" y="30">40</text></g>` +
        `<ellipse cx="154" cy="82" rx="22" ry="13" fill="${accent}" fill-opacity="0.9" transform="rotate(-25 154 82)"/>`;
    case "grid":
      return [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => {
        const on = (r + c) % 3 === 0;
        return `<rect x="${70 + c * 30}" y="${22 + r * 30}" width="26" height="26" rx="4" fill="${on ? accent : "none"}" stroke="${on ? "none" : fg}" stroke-opacity="0.7" stroke-width="2.5"/>`;
      })).join("");
    case "rings":
      return `<g fill="none" stroke="${accent}" stroke-width="6" stroke-opacity="0.9"><circle cx="84" cy="64" r="30"/><circle cx="136" cy="64" r="30"/><circle cx="110" cy="98" r="30"/></g>`;
    case "stripes":
      return `<rect y="62" width="220" height="12" fill="${accent}"/><rect y="80" width="220" height="5" fill="${fg}" fill-opacity="0.6"/><rect y="91" width="220" height="12" fill="${accent}"/>`;
    case "court":
      return `<g fill="none" stroke="${fg}" stroke-opacity="0.8" stroke-width="3"><rect x="78" y="-2" width="64" height="76"/><circle cx="110" cy="74" r="30"/><path d="M26 -2V36A84 84 0 0 0 194 36V-2"/><circle cx="110" cy="16" r="7" stroke="${accent}" stroke-opacity="1"/></g>`;
    case "spotlight":
      return `<path d="M70 0L36 150H184L150 0Z" fill="${fg}" fill-opacity="0.08"/><path d="M92 0L72 150H148L128 0Z" fill="${fg}" fill-opacity="0.09"/><rect x="92" y="84" width="36" height="52" rx="4" fill="${accent}" fill-opacity="0.9"/>`;
    case "rink":
      return `<rect y="30" width="220" height="4" fill="${fg}" fill-opacity="0.5"/><rect y="92" width="220" height="4" fill="${accent}"/><circle cx="110" cy="94" r="34" fill="none" stroke="${accent}" stroke-width="3"/><ellipse cx="150" cy="64" rx="13" ry="5" fill="${fg}"/>`;
  }
}
