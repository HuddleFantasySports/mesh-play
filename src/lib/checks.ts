// MESH's build checks. Run on every save of a game's code; the results are the build
// report the creator sees in MESH Studio. "fail" blocks the save, "warn" is advice.
// Kept free of imports so it can be tested on its own.

export type Check = { id: string; label: string; level: "pass" | "warn" | "fail"; detail?: string };

const MAX_GAME_BYTES = 400_000;
const ALLOWED_SCRIPT = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)\//;

/** Data set names a game reads with MESH.data.get / MESH.data.forDay. */
export function datasetsUsed(html: string): string[] {
  const names = [...html.matchAll(/MESH\.data\.(?:get|forDay)\(\s*["'`]([\w-]+)["'`]/g)].map((m) => m[1]);
  return [...new Set(names)];
}

export function checkGame(html: string, opts: { datasets: string[]; cadence?: "daily" | "unlimited" }): Check[] {
  const checks: Check[] = [];
  const add = (id: string, label: string, level: Check["level"], detail?: string) => checks.push({ id, label, level, detail });

  const bytes = new TextEncoder().encode(html).length;
  add("size", `Size ${Math.max(1, Math.round(bytes / 1000))} KB`, bytes > MAX_GAME_BYTES ? "fail" : "pass",
    bytes > MAX_GAME_BYTES ? `The limit is ${MAX_GAME_BYTES / 1000} KB. Move answer lists and puzzles into data sets.` : undefined);

  const isHtml = /<(html|body|div|main|canvas|script)[\s>]/i.test(html);
  add("html", "Valid game document", isHtml ? "pass" : "fail", isHtml ? undefined : "This doesn't look like an HTML game.");

  add("ready", "Starts with MESH.ready()", /MESH\.ready\s*\(/.test(html) ? "pass" : "fail",
    /MESH\.ready\s*\(/.test(html) ? undefined : "Call MESH.ready() once the game has loaded.");
  const finishes = /MESH\.finish\s*\(/.test(html);
  add("finish", "Records results with MESH.finish()", finishes ? "pass" : "fail",
    finishes ? undefined : "Call MESH.finish({ score, maxScore, summary }) when a round ends, so plays, stats and history work.");
  add("share", "Share button on the end screen", /MESH\.share\s*\(/.test(html) ? "pass" : "warn",
    /MESH\.share\s*\(/.test(html) ? undefined : "Add a Share button that calls MESH.share(text).");

  const viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  add("mobile", "Phone-ready layout", viewport ? "pass" : "warn",
    viewport ? undefined : 'Add <meta name="viewport" content="width=device-width,initial-scale=1">.');

  // Games run without allow-forms, so a submitted <form> does nothing.
  const form = /<form[\s>]/i.test(html);
  add("forms", "Inputs work inside MESH", form ? "fail" : "pass",
    form ? "Forms can't submit inside MESH. Use a <button type=\"button\"> and handle Enter with a keydown listener." : undefined);

  const blocked = /\b(localStorage|sessionStorage|document\.cookie|window\.open\s*\()/.exec(html);
  add("storage", "Uses MESH storage", blocked ? "fail" : "pass",
    blocked ? `${blocked[1].replace(/\s*\($/, "")} is blocked inside MESH. Use MESH.save / MESH.load (or MESH.share for links).` : undefined);

  const external = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).filter((src) => !/\/kit\/v1\.js$/.test(src));
  const bad = external.filter((src) => !ALLOWED_SCRIPT.test(src));
  add("scripts", external.length ? `${external.length} library script${external.length > 1 ? "s" : ""} allowed` : "No outside scripts",
    bad.length ? "fail" : "pass", bad.length ? `Not from an allowed CDN (jsdelivr, cdnjs, unpkg): ${bad.join(", ")}` : undefined);

  const used = datasetsUsed(html);
  const missing = used.filter((n) => !opts.datasets.includes(n));
  if (used.length) {
    add("data", `Reads ${used.length} data set${used.length > 1 ? "s" : ""}`, missing.length ? "fail" : "pass",
      missing.length ? `Missing data set${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Save them with save_data first.` : used.join(", "));
  }

  if (opts.cadence === "daily") {
    const daily = /MESH\.(today|data\.forDay)\s*\(/.test(html);
    add("daily", "Same puzzle for everyone each day", daily ? "pass" : "warn",
      daily ? undefined : "A daily game should pick its puzzle with MESH.data.forDay(...) or MESH.random(MESH.today()).");
    const history = /MESH\.(history|load)\s*\(/.test(html);
    add("replay", "Shows today's result on replay", history ? "pass" : "warn",
      history ? undefined : "Use MESH.history() or MESH.load() so a second visit shows today's result instead of a fresh puzzle.");
  }
  return checks;
}

export const failures = (checks: Check[]) => checks.filter((c) => c.level === "fail");
