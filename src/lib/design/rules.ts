// The Design step's pure rules: the three skills, how a Hallmark theme is dealt, and what a design
// screen may contain. Browser-safe and import-free, so MESH Studio and the tests can use it too.

export type DesignSkill = "frontend-design" | "impeccable" | "hallmark";

/** The three design skills, in the order MESH Studio shows their designs. */
export const SKILLS: { id: DesignSkill; name: string; by: string; url: string }[] = [
  { id: "frontend-design", name: "Frontend Design", by: "Anthropic", url: "https://github.com/anthropics/skills" },
  { id: "impeccable", name: "Impeccable", by: "Paul Bakaus", url: "https://github.com/pbakaus/impeccable" },
  { id: "hallmark", name: "Hallmark", by: "Together AI", url: "https://github.com/Nutlope/hallmark" },
];
export const skillInfo = (id: string) => SKILLS.find((s) => s.id === id) ?? SKILLS[0];

export const DESIGN_LIMITS = {
  /** One design screen's HTML. Bigger than this is a whole game, not a picture of one. */
  maxHtmlBytes: 150_000,
  /** Design rounds a game can have, so a stuck loop can't fill the database. */
  maxRounds: 40,
};

/** The phone screen every design is drawn for. */
export const SCREEN = { width: 390, height: 844 };

type Theme = { slug: string; name: string; genre: string; keywords: string[] };

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z][a-z-]+/g) ?? []);

/**
 * Deals Hallmark themes for a fresh design round (Hallmark's own `theme.mjs deal`, done by MESH):
 * `count` different themes whose keywords match the creator's words best, never one this game has
 * already used, leaning to the playful and editorial genres a sports game suits when nothing matches.
 * As in Hallmark, the designer then picks the one whose material can carry the brief.
 */
export function dealThemes<T extends Theme>(themes: T[], about: string, used: string[], count = 3, random: () => number = Math.random): T[] {
  const said = words(about);
  const fresh = themes.filter((t) => !used.includes(t.slug));
  let pool = fresh.length >= count ? fresh : themes;
  const score = (t: T) => {
    let s = 0;
    for (const k of t.keywords) {
      const parts = k.toLowerCase().split(/\s+/);
      if (parts.every((p) => said.has(p))) s += parts.length > 1 ? 3 : 2;
    }
    if (t.genre === "playful") s += 1;
    if (t.genre === "editorial") s += 0.5;
    return s + random() * 0.9;
  };
  const dealt: T[] = [];
  while (dealt.length < count && pool.length) {
    const ranked = pool.map((t) => ({ t, s: score(t) })).sort((a, b) => b.s - a.s);
    // Take from the best few, so the same words don't always deal the same hand.
    const top = ranked.slice(0, Math.min(3, ranked.length));
    const pick = top[Math.floor(random() * top.length) % top.length].t;
    dealt.push(pick);
    pool = pool.filter((t) => t !== pick);
  }
  return dealt;
}

const ALLOWED_SCRIPT = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)\//i;
const ALLOWED_STYLE = /^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/i;

/** Problems that stop a design screen from showing in MESH Studio. Empty when it's fine. */
export function checkDesignHtml(html: string): string[] {
  const problems: string[] = [];
  const bytes = new TextEncoder().encode(html).length;
  if (bytes > DESIGN_LIMITS.maxHtmlBytes) problems.push(`It's ${Math.round(bytes / 1000)} KB; a design screen must be under ${DESIGN_LIMITS.maxHtmlBytes / 1000} KB. Draw one screen, not the whole game.`);
  if (!/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html)) problems.push("It must be a complete HTML document with <html> and <body>.");
  for (const m of html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/gi)) {
    if (!ALLOWED_SCRIPT.test(m[1])) problems.push(`Scripts can only come from cdn.jsdelivr.net, cdnjs.cloudflare.com or unpkg.com, not ${m[1].slice(0, 80)}.`);
  }
  for (const m of html.matchAll(/<link[^>]*\bhref=["'](https?:[^"']+)["']/gi)) {
    if (!ALLOWED_STYLE.test(m[1])) problems.push(`Fonts and styles can only come from Google Fonts, not ${m[1].slice(0, 80)}.`);
  }
  const external = [...html.matchAll(/<img[^>]*\bsrc=["'](https?:[^"']+)["']|url\(\s*["']?(https?:[^"')]+)/gi)]
    .map((m) => m[1] ?? m[2])
    .filter((u) => !ALLOWED_STYLE.test(u));
  if (external.length) problems.push(`No outside images (found ${external[0].slice(0, 80)}): draw with CSS and inline SVG, or leave a plain placeholder.`);
  return problems;
}
