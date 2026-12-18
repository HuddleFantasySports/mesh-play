// MESH Studio: the MESH app inside the creator's AI chat. start_game opens it once and every later
// MESH step (questions, plan, build, data, publishing, stats) shows up in that same window.
import { App } from "@modelcontextprotocol/ext-apps";
import type { DataRows, DesignCard, DesignRound, GameDetail, GameListItem, Progress, Question, SavedData, Stats, StudioPayload, Version } from "./types";
import { SCREEN } from "../lib/design/rules";
import type { Check } from "../lib/checks";
import { batches, guessDaily, nameFromFile, parseFile } from "./parse";
import { COVERS, coverArtSvg, coverImageUrl, PATTERN_LABEL, PATTERNS, resolveCover, type Pattern } from "../lib/cover";

declare global {
  interface Window { MESH_STUDIO: { api: string } }
}
const API = window.MESH_STUDIO.api;

// ---------- tiny DOM helper ----------
type Child = Node | string | number | null | undefined | false | Child[];
type Attrs = Record<string, unknown> & { class?: string; on?: Record<string, (e: Event) => void> };
function h(tag: string, attrs: Attrs | null = null, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (k === "on") for (const [ev, fn] of Object.entries(v as Record<string, (e: Event) => void>)) el.addEventListener(ev, fn);
    else if (k === "style" && typeof v === "string") el.setAttribute("style", v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, String(v));
  }
  const add = (c: Child) => {
    if (Array.isArray(c)) c.forEach(add);
    else if (c instanceof Node) el.append(c);
    else if (c !== null && c !== undefined && c !== false) el.append(String(c));
  };
  children.forEach(add);
  return el;
}
const nodes = (...xs: (Node | null | false | undefined)[]) => xs.filter((x): x is Node => !!x);
const btn = (label: Child, onClick: () => void, cls = "btn", extra: Attrs = {}) =>
  h("button", { type: "button", class: cls, ...extra, on: { click: onClick } }, label);

const n = (x: number) => x.toLocaleString("en-US");
const kb = (bytes: number) => (bytes < 1000 ? `${bytes} B` : bytes < 1_000_000 ? `${Math.round(bytes / 100) / 10} KB` : `${Math.round(bytes / 100_000) / 10} MB`);
const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};
const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ---------- shell ----------
const root = document.getElementById("root")!;
const shell = h("div", { class: "mesh" });
const top = h("div", { class: "top" });
const body = h("div", { class: "body" });
// Where the creator is in making a game, shown under the header.
type Stage = "Idea" | "Plan" | "Design" | "Data" | "Build" | "Test" | "Live";
const STAGES: Stage[] = ["Idea", "Plan", "Design", "Data", "Build", "Test", "Live"];
let stage: Stage = "Idea";
const rail = h("ol", { class: "journey", "aria-label": "Steps" });
rail.hidden = true;
function setStage(next: Stage | null) {
  rail.hidden = !next;
  if (!next) return;
  stage = next;
  const at = STAGES.indexOf(next);
  rail.replaceChildren(...STAGES.map((x, i) => h("li", { class: i < at ? "done" : i === at ? "now" : "", "aria-current": i === at ? "step" : undefined }, x)));
}
// A standing reminder: the chat app asks the creator to allow MESH steps, outside this window.
let hostName = "Claude";
const allowTip = h("p", { class: "allow", role: "note" });
function renderAllowTip() {
  allowTip.replaceChildren(h("span", { class: "i", "aria-hidden": "true" }, "!"), h("span", null, h("b", null, `${hostName} may ask you to allow MESH`), " in the chat. Choose ", h("b", null, "Always allow"), " and it won't ask again."));
}
renderAllowTip();
// MESH Studio has more room full screen. Chat apps only open it from a click, so offer one until the creator says no.
const fsNudge = h("div", { class: "fsnudge", role: "note" });
fsNudge.hidden = true;
let fsDismissed = false;
try { fsDismissed = localStorage.getItem("mesh-fs-nudge") === "no"; } catch { /* storage may be off */ }
function renderFsNudge() {
  fsNudge.hidden = fsDismissed || !fullscreenAvailable || displayMode === "fullscreen";
  if (fsNudge.hidden) return;
  fsNudge.replaceChildren(
    h("span", { class: "grow" }, h("b", null, "MESH Studio works best full screen."), " More room to test your game and compare designs."),
    btn("Open full screen", toggleFullscreen, "btn small primary"),
    btn("×", () => { fsDismissed = true; try { localStorage.setItem("mesh-fs-nudge", "no"); } catch { /* fine */ } renderFsNudge(); fit(); }, "iconbtn", { "aria-label": "Don't show this again" }),
  );
}
shell.append(top, rail, fsNudge, allowTip, body);
root.append(shell);

let accountLabel = "";
let fullscreenAvailable = false;
let displayMode = "inline";
function renderTop() {
  top.replaceChildren(...nodes(
    h("div", { class: "wordmark" }, h("span", { class: "mark", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")), h("b", null, "MESH"), h("span", { class: "pill" }, "Studio")),
    h("div", { class: "who", title: accountLabel }, accountLabel),
    fullscreenAvailable
      ? btn([h("span", { class: "fsicon", "aria-hidden": "true" }, displayMode === "fullscreen" ? "↙" : "↗"), displayMode === "fullscreen" ? "Exit full screen" : "Full screen"], toggleFullscreen, "fsbtn")
      : null,
  ));
  renderFsNudge();
}
let workTimer: ReturnType<typeof setInterval> | undefined;
function show(...children: Child[]) {
  clearInterval(workTimer);
  body.replaceChildren(...(children.flat(Infinity as 1) as Node[]).filter(Boolean).map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  fit();
}
// Tell the chat how tall MESH Studio is after every change (fonts and wrapping can shift it after the first measure).
let lastHeight = 0;
let fitQueued = false;
let connected = false;
function fit() {
  if (fitQueued || !connected) return;
  fitQueued = true;
  requestAnimationFrame(() => {
    fitQueued = false;
    if (displayMode === "fullscreen") return;
    const height = Math.ceil(shell.getBoundingClientRect().height);
    if (height && height !== lastHeight) {
      lastHeight = height;
      app.sendSizeChanged({ width: Math.ceil(window.innerWidth), height }).catch(() => {});
    }
  });
}
new ResizeObserver(fit).observe(shell);
document.fonts?.ready.then(fit);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
function toast(text: string) {
  document.querySelector(".toast")?.remove();
  const t = h("div", { class: "toast", role: "status" }, text);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2800);
}

// ---------- host connection ----------
const app = new App({ name: "MESH Studio", version: "1.0.0" }, { availableDisplayModes: ["inline", "fullscreen"] });

async function toggleFullscreen() {
  try {
    const r = await app.requestDisplayMode({ mode: displayMode === "fullscreen" ? "inline" : "fullscreen" });
    setDisplayMode(r.mode);
  } catch { /* host declined */ }
}
function setDisplayMode(mode: string) {
  displayMode = mode;
  document.documentElement.classList.toggle("fullscreen", mode === "fullscreen");
  renderTop();
}

/** Calls MESH Studio's own server tool and renders what it returns. */
async function studio(args: Record<string, unknown>, opts: { render?: boolean } = {}) {
  const r = await app.callServerTool({ name: "studio", arguments: args });
  const text = r.content?.find((c) => c.type === "text");
  if (r.isError) throw new Error(text && "text" in text ? text.text : "MESH couldn't do that. Try again.");
  const p = r.structuredContent as StudioPayload | undefined;
  if (p && opts.render !== false) render(p);
  return p;
}
/** Things the creator did in MESH Studio itself, so the chat knows on its next turn without being asked. */
const doneHere: string[] = [];
function tellChat(note: string) {
  doneHere.push(note);
  if (!app.getHostCapabilities()?.updateModelContext) return;
  const text = `Done by the creator in MESH Studio (no reply needed):\n${doneHere.slice(-8).map((n) => `- ${n}`).join("\n")}`;
  app.updateModelContext({ content: [{ type: "text", text }] }).catch(() => {});
}
/** What the creator just asked for, so the working screen can say what's happening and how long it usually takes. */
type Work = { stage: Stage; title: string; steps: string[]; estimate: number; said?: string };
const WORK = {
  idea: (said: string): Work => ({ stage: "Idea", title: "Shaping your idea", steps: ["Reading your idea", "Picking what to ask you"], estimate: 20, said }),
  answers: (said: string): Work => ({ stage: "Plan", title: "Drafting your plan", steps: ["Reading your answers", "Working out the data it needs", "Writing the plan"], estimate: 30, said }),
  build: (title: string): Work => ({ stage: "Build", title: `Building ${title}`, steps: ["Gathering the game's data", "Writing the game code", "Running MESH build checks", "Preparing your test play"], estimate: 120 }),
  change: (title: string, said: string): Work => ({ stage: "Build", title: `Updating ${title}`, steps: ["Reading your change", "Writing the new version", "Running MESH build checks"], estimate: 75, said }),
  data: (title: string, said: string): Work => ({ stage: "Data", title: `Loading data for ${title}`, steps: ["Gathering rows", "Saving and checking every row"], estimate: 60, said }),
  fix: (title: string): Work => ({ stage: "Build", title: `Fixing ${title}`, steps: ["Finding the problem", "Writing the fix", "Running MESH build checks"], estimate: 75 }),
  plan: (title: string, said: string): Work => ({ stage: "Plan", title: `Changing the plan for ${title}`, steps: ["Reading your change", "Rewriting the plan"], estimate: 25, said }),
  design: (title: string, said?: string): Work => ({ stage: "Design", title, steps: ["Reading your look and feel", "Frontend Design look", "Impeccable look", "Hallmark look"], estimate: 150, said }),
};
async function ask(text: string, work: Work = { stage, title: "Working on it", steps: ["Reading your message"], estimate: 30 }) {
  try {
    const r = await app.sendMessage({ role: "user", content: [{ type: "text", text }] });
    if (r.isError) return toast("Type your request in the chat instead.");
  } catch {
    /* the host may still deliver it */
  }
  working(work);
}
/** A box in MESH Studio for the creator to say what they want, instead of typing in the chat. */
function askBox(heading: string, placeholder: string, back: () => void, send: (said: string) => void) {
  stopPreview?.();
  const box = h("textarea", { rows: 3, maxlength: 600, placeholder, "aria-label": heading }) as HTMLTextAreaElement;
  const go = btn("Send", () => { const t = box.value.trim(); if (t) send(t); }, "btn primary", { disabled: true });
  box.addEventListener("input", () => go.toggleAttribute("disabled", !box.value.trim()));
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) go.click(); });
  show(
    h("div", { class: "row" }, btn("← Back", back, "btn small")),
    h("h1", null, heading),
    h("div", { class: "card stack" }, box, h("div", { class: "actions" }, go)),
  );
  box.focus();
}
async function open(url: string) {
  try {
    const r = await app.openLink({ url });
    if (r.isError) throw new Error();
  } catch {
    try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast(url); }
  }
}
async function copy(text: string, done = "Copied") {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { toast(text); }
}

// ---------- shared pieces ----------
function statusPill(g: { status: string; publishedVersion: number | null; version: number; built: boolean }, pending = false) {
  if (g.status === "removed") return h("span", { class: "pill removed" }, "Taken down by MESH");
  if (!g.built) return h("span", { class: "pill draft" }, "Planned");
  if (g.status === "published") return pending ? h("span", { class: "pill pending" }, "Live · changes waiting") : h("span", { class: "pill live" }, "Live");
  return h("span", { class: "pill draft" }, "Draft");
}
/** The preview key a draft's cover image needs, from a game's detail or list item. */
const keyOf = (g: { status: string; previewKey?: string; preview?: string }) =>
  g.status === "published" ? undefined : g.previewKey ?? g.preview?.split("/preview/")[1];
/** The drawn art or uploaded image of a cover, filling its box. Art markup comes from lib/cover only. */
function coverArt(id: string, cover: unknown, key?: string, art?: { pattern: Pattern; palette: number }) {
  const c = art ? resolveCover(id, { kind: "art", ...art }) : resolveCover(id, cover);
  if (c.image) return h("img", { src: coverImageUrl(API, id, c.image, key), alt: "" });
  const wrap = document.createElement("div");
  wrap.innerHTML = `<svg aria-hidden="true" viewBox="0 0 220 220" preserveAspectRatio="xMidYMin slice">${coverArtSvg(c.pattern, c.fg, c.accent)}</svg>`;
  return wrap.firstElementChild as Element;
}
function thumb(g: { id: string; cover?: unknown; status: string; previewKey?: string; preview?: string }) {
  const cover = g.status === "removed" ? null : g.cover; // a taken-down game's image isn't served
  const c = resolveCover(g.id, cover);
  return h("span", { class: "thumb", style: `background:${c.bg}`, "aria-hidden": "true" }, coverArt(g.id, cover, keyOf(g)));
}
function gameHeader(g: GameDetail, sub?: Child, onCover?: () => void) {
  const c = resolveCover(g.id, g.cover);
  return h("div", { class: `cover${c.image ? " image" : ""}`, style: `background:${c.bg};color:${c.fg}` },
    coverArt(g.id, g.cover, keyOf(g)),
    h("div", { class: "row wrap" }, statusPill(g, g.changes.any), g.built ? h("span", { class: "pill" }, `Version ${g.version}`) : null, sub ?? null),
    onCover ? btn("Edit cover", onCover, "btn small edit") : null,
    h("h1", { style: "margin-top:44px" }, g.title),
    g.description ? h("p", null, g.description) : null,
  );
}
function stepsList(steps: { label: string; state: "todo" | "doing" | "done" | "fail"; meta?: string }[]) {
  return h("div", { class: "steps", role: "list", "aria-live": "polite" },
    steps.map((s) => h("div", { class: `step ${s.state}`, role: "listitem" }, h("span", { class: "dot", "aria-hidden": "true" }), s.label, s.meta ? h("span", { class: "meta" }, s.meta) : null)),
  );
}
function checksReport(checks: Check[]) {
  const warn = checks.filter((c) => c.level === "warn").length;
  const fail = checks.filter((c) => c.level === "fail").length;
  const passed = checks.length - warn - fail;
  const summary = fail ? `${fail} problem${fail > 1 ? "s" : ""} to fix` : `${passed} MESH checks passed${warn ? ` · ${warn} suggestion${warn > 1 ? "s" : ""}` : ""}`;
  return h("details", { class: "card", open: warn + fail > 0 },
    h("summary", { class: "row" }, h("span", { class: "eyebrow grow" }, "Build report"), h("span", { class: "faint" }, summary)),
    h("div", { class: "checks", style: "margin-top:10px" },
      checks.map((c) => h("div", { class: `check ${c.level}` }, h("span", { class: "mark" }, c.level === "pass" ? "✓" : c.level === "warn" ? "!" : "✕"),
        h("div", null, h("div", null, c.label), c.detail && c.level !== "pass" ? h("div", { class: "faint" }, c.detail) : null))),
    ),
  );
}
function loading(label: string) {
  show(h("div", { class: "stack" }, stepsList([{ label, state: "doing" }]), h("div", { class: "shimmer", style: "height:120px" })));
}
function failure(message: string, retry?: () => void) {
  show(h("div", { class: "stack" },
    h("h2", null, "That didn't go through"),
    h("p", { class: "muted", style: "white-space:pre-wrap" }, message),
    retry ? h("div", { class: "actions" }, btn("Try again", retry)) : null,
  ));
}

// ---------- live preview ----------
// The game runs in a sandboxed frame inside MESH Studio, with MESH's kit answering its calls.
const PREVIEW_PLAYER = "studio_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
let stopPreview: (() => void) | null = null;

function preview(g: GameDetail) {
  stopPreview?.();
  const store = new Map<string, unknown>();
  const frame = h("iframe", { title: `${g.title} preview`, sandbox: "allow-scripts", allow: "clipboard-write" }) as HTMLIFrameElement;
  const overlay = h("div", { class: "overlay" }, stepsList([{ label: "Loading your game", state: "doing" }]));
  const result = h("div", { class: "faint", "aria-live": "polite" });
  const stage = h("div", { class: "stage" }, h("div", { class: "tag" }, h("span", null, "Test play"), h("span", null, `Version ${g.version}`)), frame, overlay);
  let readyAt = 0;
  let readyTimer: ReturnType<typeof setTimeout> | undefined;

  const reply = (id: unknown, payload: unknown) => frame.contentWindow?.postMessage({ mesh: 1, replyTo: id, payload }, "*");
  let saving: Promise<void> = Promise.resolve();
  const onMessage = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow) return;
    const m = e.data as { mesh?: number; type?: string; id?: string; payload?: Record<string, unknown> };
    if (!m || m.mesh !== 1) return;
    const p = m.payload ?? {};
    switch (m.type) {
      case "ready":
        readyAt = Date.now();
        clearTimeout(readyTimer);
        overlay.remove();
        return;
      case "save": store.set(String(p.key), p.value ?? null); return reply(m.id, true);
      case "load": return reply(m.id, store.has(String(p.key)) ? store.get(String(p.key)) : null);
      case "history":
        // A game often asks right after it finishes: wait for that play to be saved so it counts.
        saving.then(() => fetch(`${API}/api/games/${g.id}/play?player=${PREVIEW_PLAYER}&stage=preview&today=${localDay()}&key=${encodeURIComponent(g.previewKey)}`)
          .then((r) => (r.ok ? r.json() : null)).then((hist) => reply(m.id, hist)).catch(() => reply(m.id, null)));
        return;
      case "share": void copy(`${String(p.text ?? "")}\n${g.play}`.trim(), "Share text copied"); return;
      case "finish":
        result.textContent = `Test result: ${String(p.summary ?? "").split("\n")[0] || `${p.score}/${p.maxScore}`} · test plays don't count toward stats`;
        saving = fetch(`${API}/api/games/${g.id}/play`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ playerId: PREVIEW_PLAYER, stage: "preview", key: g.previewKey, gameVersion: g.version, day: typeof p.day === "string" ? p.day : localDay(), score: Math.round(Number(p.score) || 0), maxScore: Math.round(Number(p.maxScore) || 0), summary: String(p.summary ?? "").slice(0, 280), durationMs: readyAt ? Date.now() - readyAt : undefined, detail: p.detail }),
        }).then(() => undefined, () => undefined);
        return;
    }
  };
  window.addEventListener("message", onMessage);
  stopPreview = () => { window.removeEventListener("message", onMessage); clearTimeout(readyTimer); };

  const load = async () => {
    overlay.replaceChildren(stepsList([{ label: "Loading your game", state: "doing" }]));
    if (!overlay.isConnected) stage.append(overlay);
    try {
      const res = await fetch(`${API}/api/games/${g.id}/source?key=${encodeURIComponent(g.previewKey)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      frame.srcdoc = await res.text();
      readyTimer = setTimeout(() => {
        overlay.replaceChildren(h("div", { class: "stack", style: "align-items:center" },
          h("h3", null, "The preview didn't start here"),
          h("p", { class: "faint" }, "Open it in your browser instead, or ask for a fix."),
          h("div", { class: "actions" }, btn("Open preview", () => open(g.preview), "btn primary"), btn("Ask for a fix", () => ask(`My MESH game "${g.title}" doesn't start in the preview. Please find and fix the problem.`, WORK.fix(g.title))))));
      }, 9000);
    } catch {
      overlay.replaceChildren(h("div", { class: "stack", style: "align-items:center" }, h("h3", null, "Couldn't load the preview"), btn("Try again", load, "btn primary")));
    }
  };
  void load();
  return h("div", { class: "stack" }, stage,
    h("div", { class: "row" }, h("div", { class: "grow" }, result), btn("Restart", load, "btn small"), btn("Open in browser", () => open(g.preview), "btn small")));
}

// ---------- views ----------
/** Opens one of the creator's games, or explains why MESH took it down (it can't be opened or changed then). */
function openGame(g: GameListItem) {
  if (g.status === "removed") return renderTakenDown(g);
  loading("Opening " + g.title);
  studio({ action: "game", gameId: g.id }).catch((e) => failure(String(e.message)));
}
function renderTakenDown(g: GameListItem) {
  stopPreview?.();
  show(h("div", { class: "stack" },
    h("div", { class: "row" }, h("h1", { class: "grow truncate" }, g.title), statusPill(g)),
    h("div", { class: "card stack", role: "alert" },
      h("h3", null, "MESH took this game down"),
      h("p", null, g.removedReason ? `Reason: ${g.removedReason}` : "MESH didn't give a reason."),
      h("p", { class: "muted" }, "Its link, previews and data are off, so it can't be changed or published while it's down. Its code, data and plays are kept. If you think this is a mistake, contact the MESH team."),
      h("div", { class: "actions" }, btn("What's allowed on MESH", () => open(`${API}/rules`), "btn small"))),
    h("div", { class: "actions" }, btn("All your games", () => { loading("Opening your games"); studio({ action: "home" }).catch((e) => failure(String(e.message))); }, "btn")),
  ));
}

function renderHome(games: GameListItem[]) {
  show(
    h("div", { class: "row" }, h("h1", { class: "grow" }, "Your games"), btn("New game", () => renderStart(null, []), "btn primary")),
    games.length === 0
      ? h("div", { class: "card stack" }, h("h3", null, "Nothing here yet"), h("p", { class: "muted" }, "Describe a game idea in the chat and MESH Studio will plan it, build it, and let you test it before anyone else sees it."))
      : h("div", { class: "stack" }, games.map((g) =>
          h("button", { type: "button", class: "card button", on: { click: () => openGame(g) } },
            thumb(g),
            h("div", { class: "grow stack", style: "gap:4px" },
              h("div", { class: "row" }, h("h3", { class: "grow truncate" }, g.title), statusPill(g, g.unpublishedChanges)),
              h("div", { class: "row faint" },
                h("span", null, `${n(g.plays)} plays`), g.cadence ? h("span", null, g.cadence === "daily" ? "Daily" : "Unlimited") : null, h("span", { class: "grow" }), h("span", null, `Edited ${ago(g.updatedAt)}`))),
          ))),
  );
}

// ---------- starting a game: the first question and the AI's follow-ups, asked here instead of in the chat ----------
const IDEAS = [
  "One NFL history question a day, three guesses",
  "Guess the NBA player from five clues, fewer clues score more",
  "Higher or lower on career home runs, one miss and you're out",
  "Name as many Packers receivers as you can, rarer names score more",
];

function sentNote(text: string) {
  return h("div", { class: "card stack sent" }, h("p", { class: "eyebrow" }, "Sent to the chat"), h("p", { style: "font-weight:600" }, text), h("p", { class: "faint" }, "MESH is working out the details. The next step opens below."));
}

function renderStart(idea: string | null, games: GameListItem[]) {
  stopPreview?.();
  if (idea) return show(h("h1", null, "Your game"), sentNote(idea));
  const box = h("textarea", { rows: 3, maxlength: 500, placeholder: "Describe it in your own words", "aria-label": "Your game idea" }) as HTMLTextAreaElement;
  const go = btn("Start", () => void send(), "btn primary", { disabled: true });
  box.addEventListener("input", () => go.toggleAttribute("disabled", !box.value.trim()));
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); });
  async function send() {
    const text = box.value.trim();
    if (!text) return;
    await ask(`Here's the game I want to build: ${text}`, WORK.idea(text));
  }
  show(
    h("h1", null, "What kind of game are you looking to build?"),
    h("p", { class: "muted" }, "Say it like you'd text a friend. MESH Studio works out the rest with you, then builds it for you to try."),
    h("div", { class: "card stack" }, box, h("div", { class: "actions" }, go)),
    h("div", { class: "stack" },
      h("p", { class: "eyebrow" }, "Or start from an idea"),
      h("div", { class: "chips" }, IDEAS.map((t) => h("button", { type: "button", class: "chip", on: { click: () => { box.value = t; box.dispatchEvent(new Event("input")); box.focus(); } } }, t)))),
    games.length ? h("div", { class: "stack" },
      h("p", { class: "eyebrow" }, "Or keep working on one of yours"),
      games.map((g) => h("button", { type: "button", class: "card button row", on: { click: () => openGame(g) } },
        thumb(g),
        h("h3", { class: "grow truncate" }, g.title), statusPill(g, g.unpublishedChanges)))) : null,
  );
  box.focus();
}

function renderQuestions(intro: string | null, questions: Question[]) {
  stopPreview?.();
  const answers = new Map<string, string>();
  const others = new Map<string, HTMLInputElement>();
  const go = btn("Continue", () => void send(), "btn primary", { disabled: true });
  const ready = () => questions.every((q) => (answers.get(q.id) ?? "").trim());
  const refresh = () => go.toggleAttribute("disabled", !ready());
  const cards = questions.map((q) => {
    const choices = h("div", { class: "chips", role: "radiogroup", "aria-label": q.question });
    const other = h("input", { type: "text", maxlength: 200, placeholder: "Your answer", "aria-label": `${q.question} (your own answer)`, hidden: true }) as HTMLInputElement;
    others.set(q.id, other);
    const pick = (value: string, isOther = false) => {
      choices.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === (isOther ? "__other" : value))));
      other.hidden = !isOther;
      answers.set(q.id, isOther ? other.value : value);
      if (isOther) other.focus();
      refresh();
    };
    q.options.forEach((o) => choices.append(h("button", { type: "button", class: "chip", role: "radio", "aria-checked": "false", "data-value": o, on: { click: () => pick(o) } }, o)));
    if (q.other) choices.append(h("button", { type: "button", class: "chip", role: "radio", "aria-checked": "false", "data-value": "__other", on: { click: () => pick("", true) } }, "Something else"));
    other.addEventListener("input", () => { answers.set(q.id, other.value); refresh(); });
    other.addEventListener("keydown", (e) => { if (e.key === "Enter" && ready()) void send(); });
    return h("div", { class: "card stack" }, h("h3", null, q.question), choices, other);
  });
  async function send() {
    if (!ready()) return;
    const lines = questions.map((q) => `- ${q.question} ${answers.get(q.id)!.trim()}`);
    show(h("h1", null, "Thanks"), h("div", { class: "card stack sent" }, h("p", { class: "eyebrow" }, "Sent to the chat"), questions.map((q) => h("p", null, h("span", { class: "faint" }, q.question + " "), h("b", null, answers.get(q.id)!.trim()))), h("p", { class: "faint" }, "MESH is putting your plan together. It opens below.")));
    await ask(`My answers:\n${lines.join("\n")}`, WORK.answers(lines.join(" · ")));
  }
  show(
    h("p", { class: "eyebrow" }, "A few quick choices"),
    intro ? h("h1", null, intro) : h("h1", null, "Help MESH get it right"),
    h("div", { class: "stack" }, cards),
    h("div", { class: "actions" }, go),
  );
}

function renderPlan(g: GameDetail) {
  const plan = g.plan;
  const have = new Map(g.data.map((d) => [d.name, d]));
  show(
    h("p", { class: "eyebrow" }, "Game plan"),
    gameHeader(g, null, () => renderCoverPicker(g, (next) => renderPlan(next))),
    plan ? h("div", { class: "card stack" },
      h("p", null, plan.pitch),
      h("div", { class: "row wrap" }, h("span", { class: "pill" }, plan.cadence === "daily" ? "New puzzle every day" : "Play any time")),
      plan.howToPlay.length ? h("div", null, h("p", { class: "eyebrow", style: "margin-bottom:6px" }, "How it plays"), h("ol", { style: "margin:0;padding-left:20px" }, plan.howToPlay.map((s) => h("li", null, s)))) : null,
    ) : null,
    plan?.datasets.length ? h("div", { class: "stack" },
      h("p", { class: "eyebrow" }, "Data it needs"),
      plan.datasets.map((d) => {
        const got = have.get(d.name);
        return h("div", { class: "card row" },
          h("div", { class: "grow" }, h("div", { style: "font-weight:700" }, d.name), h("div", { class: "faint" }, d.description)),
          got ? h("span", { class: "pill live" }, `${n(got.rows)} rows`) : btn("Upload", () => renderUpload(g, d.name), "btn small"));
      })) : null,
    h("div", { class: "actions" },
      g.built
        ? btn("Open game", () => studio({ action: "game", gameId: g.id }).catch((e) => failure(e.message)), "btn primary")
        : g.design.chosen
          ? btn("Build it", () => ask(`Build "${g.title}" (gameId ${g.id}) from the plan, in the "${g.design.chosen!.title}" design I chose.`, WORK.build(g.title)), "btn primary")
          : g.design.rounds
            ? btn("See the designs", () => openDesigns(g), "btn primary")
            : btn("Next: design the look", () => renderLookBrief(g), "btn primary"),
      btn("Change the plan", () => askBox("What should change in the plan?", "e.g. Make it weekly, add a hint after two wrong guesses", () => renderPlan(g), (t) => ask(`Change the plan for "${g.title}" (gameId ${g.id}): ${t}`, WORK.plan(g.title, t))))),
  );
}

// ---------- the Design step ----------
// Before building, the creator says how the game should look and feel, and MESH makes three looks,
// one per design skill. They pick one to build from, or go another round based on one.
const LOOKS = [
  "Old ballpark scoreboard",
  "Late-night arcade",
  "Clean like a stats sheet",
  "Loud matchday poster",
  "Vintage trading card",
  "Newspaper box score",
];

function renderLookBrief(g: GameDetail, back: () => void = () => renderPlan(g)) {
  stopPreview?.();
  setStage("Design");
  const box = h("textarea", { rows: 3, maxlength: 600, placeholder: "e.g. Like a 90s Sunday paper sports page, bold and a bit messy", "aria-label": "How it should look and feel" }) as HTMLTextAreaElement;
  box.value = g.design.brief;
  const go = btn("Design it", () => void send(), "btn primary", { disabled: !box.value.trim() });
  box.addEventListener("input", () => go.toggleAttribute("disabled", !box.value.trim()));
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); });
  async function send() {
    const t = box.value.trim();
    if (!t) return;
    await ask(`Design the look for "${g.title}" (gameId ${g.id}). How it should look and feel: ${t}`, WORK.design(`Designing 3 looks for ${g.title}`, t));
  }
  show(
    h("div", { class: "row" }, btn("← Back", back, "btn small")),
    h("p", { class: "eyebrow" }, "Design"),
    h("h1", null, "How should it look and feel?"),
    h("p", { class: "muted" }, "Say it in your own words: a mood, a place, a decade, a thing it should remind players of. MESH makes three different looks for one screen of your game, each by a different design approach, and you pick."),
    h("div", { class: "card stack" }, box, h("div", { class: "actions" }, go)),
    h("div", { class: "stack" },
      h("p", { class: "eyebrow" }, "Or start from a vibe"),
      h("div", { class: "chips" }, LOOKS.map((t) => h("button", { type: "button", class: "chip", on: { click: () => { box.value = t; box.dispatchEvent(new Event("input")); box.focus(); } } }, t)))),
    g.design.rounds
      ? h("p", { class: "faint" }, "Your earlier designs are kept. ", btn("See them", () => openDesigns(g), "linkbtn"))
      : null,
  );
  box.focus();
}

function openDesigns(g: GameDetail, round?: number) {
  loading("Opening the designs");
  studio({ action: "designs", gameId: g.id, round }).catch((e) => failure(String(e.message)));
}

// Design screens, fetched once per design and drawn at phone size, scaled to fit their card.
const designHtml = new Map<string, Promise<string>>();
function designFrame(g: GameDetail, d: DesignCard, label: string) {
  const frame = h("iframe", { title: `${d.title}: ${label}`, sandbox: "allow-scripts", tabindex: "-1", width: String(SCREEN.width), height: String(SCREEN.height) }) as HTMLIFrameElement;
  const veil = h("div", { class: "veil" }, h("div", { class: "shimmer", style: "position:absolute;inset:0" }));
  const phone = h("div", { class: "phone" }, frame, veil);
  const scale = () => {
    const w = phone.clientWidth;
    if (!w) return;
    const k = w / SCREEN.width;
    frame.style.transform = `scale(${k})`;
    phone.style.height = `${Math.round(SCREEN.height * k)}px`;
  };
  new ResizeObserver(scale).observe(phone);
  const url = `${API}/api/games/${g.id}/designs/${d.id}?key=${encodeURIComponent(g.previewKey)}`;
  let html = designHtml.get(d.id);
  if (!html) {
    html = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); });
    designHtml.set(d.id, html);
    html.catch(() => designHtml.delete(d.id));
  }
  html.then((doc) => { frame.srcdoc = doc; frame.addEventListener("load", () => veil.remove(), { once: true }); })
    .catch(() => veil.replaceChildren(h("div", { class: "stack", style: "align-items:center;justify-content:center;height:100%;text-align:center;padding:16px" }, h("p", { class: "faint" }, "Couldn't load this design."))));
  return phone;
}

/** What each choice does, said plainly, since the creator does this round after round. */
function howDesignsWork(round: number) {
  return h("details", { class: "card how", open: round === 1 },
    h("summary", { class: "row" }, h("b", { class: "grow" }, "How this works"), h("span", { class: "faint" }, round === 1 ? "" : "Pick, go again, or change one")),
    h("div", { class: "stack", style: "margin-top:10px;gap:8px" },
      h("p", { class: "muted" }, "MESH made three looks for one screen of your game, each by a different design approach. Under each one you can:"),
      h("ul", { class: "howlist" },
        h("li", null, h("b", null, "Go with this one."), " It becomes your game's look and MESH builds the game in it."),
        h("li", null, h("b", null, "Continue from this one."), " Three new looks based on it, each taking it somewhere different."),
        h("li", null, h("b", null, "I like it, but change…"), " Keep this look and say what to change. You get three versions of that change.")),
      h("p", { class: "faint" }, "Go as many rounds as you like until one feels right. Every round is kept, so you can go back to an earlier one."),
    ));
}

function renderDesigns(g: GameDetail, r: DesignRound | null) {
  stopPreview?.();
  if (!r) return renderLookBrief(g);
  const built = g.built;
  const choose = async (d: DesignCard) => {
    try {
      loading(`Choosing ${d.title}`);
      await studio({ action: "choose", gameId: g.id, designId: d.id }, { render: false });
      await ask(built
        ? `I'm switching "${g.title}" (gameId ${g.id}) to the "${d.title}" design (designId ${d.id}). Update the game to look like it.`
        : `I'm going with the "${d.title}" design (designId ${d.id}) for "${g.title}" (gameId ${g.id}). Carry on: save the data and build the game in this design.`,
      built ? WORK.change(g.title, `Switch to the “${d.title}” design`) : WORK.build(g.title));
    } catch (e) { failure((e as Error).message, () => renderDesigns(g, r)); }
  };
  const more = (d: DesignCard) => ask(`Make three new designs for "${g.title}" (gameId ${g.id}) based on "${d.title}" (designId ${d.id}).`, WORK.design(`3 more like ${d.title}`));
  const change = (d: DesignCard) => renderDesignChange(g, r, d);
  const larger = (d: DesignCard) => renderDesignLarge(g, r, d, { choose, more, change });
  const heading = r.parent ? (r.request ? `Changes to ${r.parent.title}` : `More like ${r.parent.title}`) : "Pick a look";
  show(
    h("p", { class: "eyebrow" }, `Design · round ${r.round}${r.rounds > 1 ? ` of ${r.rounds}` : ""}`),
    h("div", { class: "row wrap" }, h("h1", { class: "grow" }, heading), r.chosen ? h("span", { class: "pill live" }, `Chosen: ${r.chosen.title}`) : null),
    r.request ? h("p", { class: "muted said" }, `“${r.request}”`) : r.round === 1 && r.brief ? h("p", { class: "muted said" }, `“${r.brief}”`) : null,
    howDesignsWork(r.round),
    h("div", { class: "designs" }, r.designs.map((d) => h("article", { class: `design${d.chosen ? " chosen" : ""}`, "aria-label": d.title },
      h("button", { type: "button", class: "shot", "aria-label": `View ${d.title} larger`, on: { click: () => larger(d) } }, designFrame(g, d, d.skillName)),
      h("div", { class: "meta" },
        h("div", { class: "row" }, h("span", { class: "skill grow" }, `${d.skillName} · ${d.by}`), d.chosen ? h("span", { class: "pill live" }, "Chosen") : null),
        h("h3", null, d.title),
        h("p", { class: "faint" }, d.notes)),
      h("div", { class: "choices" },
        btn(d.chosen ? (built ? "Rebuild in this look" : "Build in this look") : "Go with this one", () => void choose(d), "btn primary"),
        btn("Continue from this one", () => void more(d), "btn"),
        btn("I like it, but change…", () => change(d), "btn")),
    ))),
    h("div", { class: "row wrap roundnav" },
      r.round > 1 ? btn(`← Round ${r.round - 1}`, () => openDesigns(g, r.round - 1), "btn small") : null,
      r.round < r.rounds ? btn(`Round ${r.round + 1} →`, () => openDesigns(g, r.round + 1), "btn small") : null,
      h("span", { class: "grow" }),
      btn("None of these: try a new direction", () => renderLookBrief(g, () => renderDesigns(g, r)), "btn small")),
  );
}

type DesignActions = { choose: (d: DesignCard) => Promise<void>; more: (d: DesignCard) => Promise<void>; change: (d: DesignCard) => void };
function renderDesignLarge(g: GameDetail, r: DesignRound, d: DesignCard, a: DesignActions) {
  show(
    h("div", { class: "row" }, btn("← All three", () => renderDesigns(g, r), "btn small"), h("span", { class: "grow" }), h("span", { class: "faint" }, `${d.skillName} · ${d.by}`)),
    h("div", { class: "large" },
      h("div", { class: "largeshot" }, designFrame(g, d, d.skillName)),
      h("div", { class: "stack" },
        h("h1", null, d.title),
        h("p", { class: "muted" }, d.notes),
        h("div", { class: "choices" },
          btn(d.chosen ? "Build in this look" : "Go with this one", () => void a.choose(d), "btn primary"),
          btn("Continue from this one", () => void a.more(d), "btn"),
          btn("I like it, but change…", () => a.change(d), "btn")))),
  );
}

function renderDesignChange(g: GameDetail, r: DesignRound, d: DesignCard) {
  const box = h("textarea", { rows: 4, maxlength: 600, placeholder: "e.g. Keep the colours but make the answer buttons bigger, and lose the stripes at the top", "aria-label": `What to change in ${d.title}` }) as HTMLTextAreaElement;
  const go = btn("Make 3 versions", () => void send(), "btn primary", { disabled: true });
  box.addEventListener("input", () => go.toggleAttribute("disabled", !box.value.trim()));
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); });
  async function send() {
    const t = box.value.trim();
    if (!t) return;
    await ask(`Change the "${d.title}" design (designId ${d.id}) for "${g.title}" (gameId ${g.id}): ${t}`, WORK.design(`Changing ${d.title}`, t));
  }
  show(
    h("div", { class: "row" }, btn("← Back", () => renderDesigns(g, r), "btn small")),
    h("p", { class: "eyebrow" }, "Design"),
    h("h1", null, `What should change in ${d.title}?`),
    h("div", { class: "large" },
      h("div", { class: "largeshot small" }, designFrame(g, d, d.skillName)),
      h("div", { class: "stack" },
        h("p", { class: "muted" }, "MESH keeps this look and changes only what you say. You get three versions of the change to pick from."),
        h("div", { class: "card stack" }, box, h("div", { class: "actions" }, go)))),
  );
  box.focus();
}

/** The game's Design tab: the look it's built in, and a way back into the Design step. */
function designTab(g: GameDetail) {
  const c = g.design.chosen;
  if (!c) return h("div", { class: "card stack" },
    h("h3", null, g.design.rounds ? "No look chosen yet" : "No design yet"),
    h("p", { class: "muted" }, g.design.rounds ? "Pick one of your designs and MESH builds the game in it." : "Describe how it should look and feel, and MESH makes three looks to choose from."),
    h("div", { class: "actions" },
      g.design.rounds ? btn("See the designs", () => openDesigns(g), "btn primary") : btn("Design the look", () => renderLookBrief(g, () => renderGame(g, { tab: "design" })), "btn primary")));
  const card: DesignCard = { id: c.id, round: 0, slot: 0, skill: c.skill, skillName: c.skillName, by: "", title: c.title, notes: "", theme: null, chosen: true };
  return h("div", { class: "large" },
    h("div", { class: "largeshot small" }, designFrame(g, card, c.skillName)),
    h("div", { class: "stack" },
      h("p", { class: "eyebrow" }, "Your game's look"),
      h("h2", null, c.title),
      h("p", { class: "faint" }, `By ${c.skillName}.${g.design.brief ? ` You asked for “${g.design.brief}”.` : ""}`),
      h("div", { class: "choices" },
        btn("See all designs", () => openDesigns(g), "btn"),
        btn("Try new looks", () => renderLookBrief(g, () => renderGame(g, { tab: "design" })), "btn"))));
}

// ---------- cover picker ----------
/** Pick a cover: a colour and a sports pattern, or the creator's own image. Saves straight to the game. */
function renderCoverPicker(g: GameDetail, done: (g: GameDetail) => void) {
  stopPreview?.();
  const start = resolveCover(g.id, g.cover);
  let pattern: Pattern = start.pattern;
  let palette = start.palette;
  const preview = h("div", { class: "art" });
  const swatches = h("div", { class: "swatches", role: "radiogroup", "aria-label": "Colour" });
  const patterns = h("div", { class: "patterns", role: "radiogroup", "aria-label": "Pattern" });
  const paint = () => {
    const c = resolveCover(g.id, { kind: "art", pattern, palette });
    preview.setAttribute("style", `background:${c.bg};color:${c.fg}`);
    preview.replaceChildren(coverArt(g.id, null, undefined, { pattern, palette }), h("span", { class: "t" }, g.title));
    swatches.replaceChildren(...COVERS.map(([bg], i) => h("button", { type: "button", class: "swatch", role: "radio", style: `background:${bg}`, "aria-checked": String(i === palette), "aria-label": `Colour ${i + 1}`, on: { click: () => { palette = i; paint(); } } })));
    patterns.replaceChildren(...PATTERNS.map((p) => h("button", { type: "button", role: "radio", style: `background:${c.bg}`, "aria-checked": String(p === pattern), "aria-label": PATTERN_LABEL[p], title: PATTERN_LABEL[p], on: { click: () => { pattern = p; paint(); } } }, coverArt(g.id, null, undefined, { pattern: p, palette }))));
  };
  const save = btn("Use this cover", async () => {
    save.setAttribute("disabled", "");
    try {
      const p = await studio({ action: "cover", gameId: g.id, pattern, palette }, { render: false });
      if (p && "game" in p) { tellChat(`Changed the cover of "${g.title}" (gameId ${g.id}).`); toast("Cover saved"); done(p.game); }
    } catch (e) { failure((e as Error).message, () => renderCoverPicker(g, done)); }
  }, "btn primary");
  const file = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", class: "sr", id: "mesh-cover" }) as HTMLInputElement;
  file.addEventListener("change", () => { const f = file.files?.[0]; if (f) void uploadCover(g, f, done); });
  paint();
  show(
    h("div", { class: "row" }, btn("← Back", () => done(g), "btn small")),
    h("h1", null, "Cover"),
    h("p", { class: "muted" }, "It shows on the MESH home page, your game's page and share cards."),
    h("div", { class: "card coverpick" },
      preview,
      h("div", { class: "stack" },
        h("p", { class: "eyebrow" }, "Colour"), swatches,
        h("p", { class: "eyebrow" }, "Pattern"), patterns)),
    h("div", { class: "actions" },
      save,
      btn("Shuffle", () => { palette = Math.floor(Math.random() * COVERS.length); pattern = PATTERNS[Math.floor(Math.random() * PATTERNS.length)]; paint(); }),
      h("label", { class: "btn", for: "mesh-cover", style: "cursor:pointer" }, "Upload an image"), file),
    h("p", { class: "faint" }, "Your own image: square works best. MESH crops it to a square and shrinks it. Only use images you have the right to use."),
  );
}

/** Crops an image to a square, shrinks it and uploads it as the game's cover. */
async function uploadCover(g: GameDetail, f: File, done: (g: GameDetail) => void) {
  const steps = (s: [string, "doing" | "done" | "todo"][]) => show(h("p", { class: "eyebrow" }, "Cover"), h("h1", null, "Uploading"), h("div", { class: "card" }, stepsList(s.map(([label, state]) => ({ label, state })))));
  steps([["Reading the image", "doing"], ["Making a square cover", "todo"], ["Saving to MESH", "todo"]]);
  try {
    if (f.size > 25_000_000) throw new Error("That image is too big. Pick one under 25 MB.");
    const bmp = await createImageBitmap(f).catch(() => { throw new Error("MESH couldn't read that image. Try a PNG or JPEG."); });
    steps([["Reading the image", "done"], ["Making a square cover", "doing"], ["Saving to MESH", "todo"]]);
    const side = Math.min(bmp.width, bmp.height);
    const out = Math.min(720, side);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = out;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
    let data = "";
    for (const q of [0.85, 0.75, 0.6, 0.45]) {
      data = canvas.toDataURL("image/jpeg", q).split(",")[1] ?? "";
      if (data.length * 0.75 < 380_000) break;
    }
    steps([["Reading the image", "done"], ["Making a square cover", "done", ], ["Saving to MESH", "doing"]]);
    const p = await studio({ action: "cover", gameId: g.id, image: data, mime: "image/jpeg" }, { render: false });
    if (p && "game" in p) { tellChat(`Uploaded a cover image for "${g.title}" (gameId ${g.id}).`); toast("Cover saved"); done(p.game); }
  } catch (e) {
    failure((e as Error).message, () => renderCoverPicker(g, done));
  }
}


type Tab = "play" | "design" | "data" | "plays" | "versions";
function renderGame(g: GameDetail, opts: { tab?: Tab; checks?: Check[]; stats?: Stats; versions?: Version[]; rows?: DataRows; saved?: boolean } = {}) {
  const tab = opts.tab ?? "play";
  const tabs = h("div", { class: "tabs", role: "tablist" },
    ([["play", "Play"], ["design", "Design"], ["data", `Data${g.data.length ? ` · ${g.data.length}` : ""}`], ["plays", "Stats"], ["versions", "Versions"]] as [Tab, string][]).map(([id, label]) =>
      h("button", { type: "button", class: "tab", role: "tab", "aria-selected": String(id === tab), on: { click: () => switchTab(g, id) } }, label)));
  let content: Child;
  if (tab === "play") {
    content = g.built
      ? h("div", { class: "stack" }, preview(g), opts.checks ? checksReport(opts.checks) : null)
      : h("div", { class: "card stack" }, h("h3", null, "Not built yet"), h("p", { class: "muted" }, "Once the plan looks right, MESH Studio builds the game and you can test it here."), btn("Build it", () => ask(`Build "${g.title}" from the plan.`, WORK.build(g.title)), "btn primary"));
  } else if (tab === "design") content = designTab(g);
  else if (tab === "data") content = opts.rows ? rowsView(g, opts.rows) : dataList(g);
  else if (tab === "plays") content = opts.stats ? statsView(opts.stats) : h("div", { class: "shimmer", style: "height:200px" });
  else content = opts.versions ? versionsView(g, opts.versions) : h("div", { class: "shimmer", style: "height:200px" });
  if (tab !== "play") stopPreview?.();
  show(gameHeader(g, opts.saved ? h("span", { class: "pill" }, "Saved just now") : null, () => renderCoverPicker(g, (next) => renderGame(next))), tabs, content, publishBar(g));
}
function switchTab(g: GameDetail, tab: Tab) {
  renderGame(g, { tab });
  const action = tab === "plays" ? "stats" : tab === "versions" ? "versions" : tab === "data" ? "game" : null;
  if (action && action !== "game") studio({ action, gameId: g.id }).catch((e) => toast(e.message));
}

function publishBar(g: GameDetail) {
  if (!g.built) return null;
  const live = g.status === "published";
  const primary = !live
    ? btn("Publish", () => renderPublish(g), "btn go")
    : g.changes.any
      ? btn("Publish changes", () => renderPublish(g), "btn go")
      : btn("Live and up to date", () => {}, "btn go", { disabled: true });
  return h("div", { class: "actions" }, primary,
    btn("Ask for changes", () => askBox(`What should change in ${g.title}?`, "e.g. Bigger buttons, a timer, team logos next to names", () => renderGame(g), (t) => ask(`Change "${g.title}" (gameId ${g.id}): ${t}`, WORK.change(g.title, t)))),
    live ? btn("Copy play link", () => copy(g.play, "Play link copied")) : null);
}

function dataList(g: GameDetail) {
  return h("div", { class: "stack" },
    g.data.length === 0 ? h("div", { class: "card stack" }, h("h3", null, "No data yet"), h("p", { class: "muted" }, "Answer banks, daily puzzles, map spots: anything your game reads lives here, separate from the code. Upload a CSV or JSON file, or ask in the chat.")) : null,
    g.data.map((d) =>
      h("button", { type: "button", class: "card button", on: { click: () => { studio({ action: "rows", gameId: g.id, name: d.name }).catch((e) => toast(e.message)); } } },
        h("div", { class: "row" },
          h("div", { class: "grow" }, h("div", { style: "font-weight:700" }, d.name), h("div", { class: "faint truncate" }, d.description || (d.release === "daily" ? "One row per day" : "All rows available"))),
          h("div", { style: "text-align:right" }, h("div", { style: "font-weight:700" }, `${n(d.rows)} rows`),
            h("div", { class: "faint" }, d.live === d.version ? "Live" : d.live ? `Draft v${d.version} · live v${d.live}` : `Draft v${d.version}`))))),
    h("div", { class: "actions" }, btn("Upload a file", () => renderUpload(g), "btn primary"), btn("Ask for data", () => askBox("What data should MESH add?", "e.g. 60 more days of puzzles, all 32 teams, players since 2000", () => renderGame(g, { tab: "data" }), (t) => ask(`Add data to "${g.title}" (gameId ${g.id}): ${t}`, WORK.data(g.title, t))))),
  );
}

function rowsView(g: GameDetail, d: DataRows) {
  const cols = d.report.fields.map((f) => f.name).slice(0, 8);
  const cell = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));
  const page = (offset: number) => studio({ action: "rows", gameId: g.id, name: d.name, offset }).catch((e) => toast(e.message));
  return h("div", { class: "stack" },
    h("div", { class: "row" }, btn("← All data", () => renderGame(g, { tab: "data" }), "btn small"), h("span", { class: "grow" }),
      h("span", { class: "faint" }, d.live === d.version ? "Live" : `Draft v${d.version}${d.live ? ` · live v${d.live}` : ""}`)),
    h("h2", null, d.name),
    dataFacts(d.report, d.release),
    h("div", { class: "table" }, h("table", null,
      h("thead", null, h("tr", null, cols.map((c) => h("th", null, c)))),
      h("tbody", null, d.rows.map((r) => h("tr", null, cols.map((c) => h("td", { title: cell(r[c]) }, cell(r[c])))))))),
    h("div", { class: "row" },
      h("span", { class: "faint grow" }, `Rows ${n(d.offset + 1)}–${n(d.offset + d.rows.length)} of ${n(d.rowCount)}`),
      btn("Previous", () => page(Math.max(0, d.offset - 25)), "btn small", { disabled: d.offset === 0 }),
      btn("Next", () => page(d.offset + 25), "btn small", { disabled: d.offset + d.rows.length >= d.rowCount })),
    h("div", { class: "actions" }, btn("Upload new rows", () => renderUpload(g, d.name), "btn primary"), btn("Ask to edit", () => askBox(`What should change in ${d.name}?`, "e.g. Fix the 2009 rows, swap March 3 and 4", () => renderGame(g, { tab: "data" }), (t) => ask(`Edit the "${d.name}" data in "${g.title}" (gameId ${g.id}): ${t}`, WORK.data(g.title, t))))),
  );
}

function dataFacts(r: SavedData["report"], release: "all" | "daily") {
  return h("div", { class: "stack" },
    h("div", { class: "tiles" },
      h("div", { class: "tile" }, h("b", null, n(r.rows)), h("span", null, "Rows")),
      h("div", { class: "tile" }, h("b", null, r.fields.length), h("span", null, "Fields")),
      r.days ? h("div", { class: "tile" }, h("b", null, n(r.days.aheadOfToday)), h("span", null, "Days ahead")) : h("div", { class: "tile" }, h("b", null, release === "daily" ? "Daily" : "All"), h("span", null, "Release")),
      h("div", { class: "tile" }, h("b", null, kb(r.bytes)), h("span", null, "Size"))),
    r.days ? h("p", { class: "faint" }, `One puzzle a day from ${r.days.first} to ${r.days.last}. Players only receive each day's row once that day arrives.`) : null,
    r.issues.map((i) => h("div", { class: `issue ${i.level}` }, i.text)),
    r.fields.length ? h("details", { class: "card" },
      h("summary", { class: "row" }, h("span", { class: "eyebrow grow" }, "Fields"), h("span", { class: "faint" }, r.fields.map((f) => f.name).slice(0, 4).join(", ") + (r.fields.length > 4 ? "…" : ""))),
      h("div", { class: "stack", style: "margin-top:10px;gap:8px" }, r.fields.map((f) =>
        h("div", null, h("div", { class: "row faint" }, h("span", { class: "grow", style: "color:var(--ink)" }, f.name), h("span", null, `${f.type} · ${Math.round((f.filled / Math.max(1, r.rows)) * 100)}% filled`)),
          h("div", { class: "meter" }, h("i", { style: `width:${Math.round((f.filled / Math.max(1, r.rows)) * 100)}%` })))))) : null,
  );
}

function renderSavedData(g: GameDetail, s: SavedData) {
  const live = g.status === "published";
  show(
    h("p", { class: "eyebrow" }, "Data saved"),
    h("div", { class: "row wrap" }, h("h1", { class: "grow" }, s.name), h("span", { class: "pill draft" }, `v${s.version}`)),
    h("p", { class: "muted" }, s.added === s.report.rows ? `MESH checked ${n(s.report.rows)} rows for "${g.title}".` : `Added ${n(s.added)} rows. ${n(s.report.rows)} in total, all checked by MESH.`),
    dataFacts(s.report, s.release),
    s.report.sample.length ? h("div", { class: "table" }, (() => {
      const cols = s.report.fields.map((f) => f.name).slice(0, 6);
      const cell = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));
      return h("table", null, h("thead", null, h("tr", null, cols.map((c) => h("th", null, c)))), h("tbody", null, s.report.sample.map((r) => h("tr", null, cols.map((c) => h("td", null, cell(r[c])))))));
    })()) : null,
    h("p", { class: "faint" }, live ? "Players still see the live data until you publish this change." : "This data goes live with the game when you publish."),
    h("div", { class: "actions" },
      g.built ? btn(live ? "Publish changes" : "Test the game", () => (live ? renderPublish(g) : renderGame(g)), live ? "btn go" : "btn primary") : btn("Build the game", () => ask(`Build "${g.title}" from the plan.`, WORK.build(g.title)), "btn primary"),
      btn("View all data", () => renderGame(g, { tab: "data" }))),
  );
}

function renderUpload(g: GameDetail, preset?: string) {
  stopPreview?.();
  let parsed: ReturnType<typeof parseFile> | null = null;
  let fileName = "";
  let mode: "replace" | "append" = "replace";
  let release: "all" | "daily" = "all";
  let keyField: string | null = null;
  const nameInput = h("input", { type: "text", value: preset ?? "", placeholder: "e.g. puzzles", "aria-label": "Data set name" }) as HTMLInputElement;
  const info = h("div", { class: "faint" }, "CSV, TSV or JSON. The first row of a CSV names the fields.");
  const options = h("div", { class: "stack" });
  const go = btn("Upload to MESH", () => void upload(), "btn primary", { disabled: true });
  const input = h("input", { type: "file", accept: ".csv,.tsv,.json,text/csv,application/json,text/plain", class: "sr", id: "mesh-file" }) as HTMLInputElement;

  const seg = <T extends string>(choices: [T, string][], value: T, set: (v: T) => void) =>
    h("div", { class: "seg" }, choices.map(([v, label]) => h("button", { type: "button", "aria-pressed": String(v === value), on: { click: () => { set(v); drawOptions(); } } }, label)));
  const existing = () => g.data.find((d) => d.name === nameInput.value.trim());
  function drawOptions() {
    const ex = existing();
    options.replaceChildren(...nodes(
      ex ? h("label", { class: "field" }, `"${ex.name}" has ${n(ex.rows)} rows`, seg<"replace" | "append">([["replace", "Replace them"], ["append", "Add to them"]], mode, (v) => (mode = v))) : null,
      h("label", { class: "field" }, "When players get it", seg<"all" | "daily">([["all", "All at once"], ["daily", "One row per day"]], release, (v) => (release = v))),
      release === "daily" && parsed ? h("label", { class: "field" }, "Date field",
        (() => { const s = h("select", { on: { change: (e) => (keyField = (e.target as HTMLSelectElement).value) } }, parsed!.columns.map((c) => h("option", { value: c, selected: c === keyField }, c))) as HTMLSelectElement; if (!keyField) keyField = s.value; return s; })()) : null,
    ));
    go.toggleAttribute("disabled", !parsed || !nameInput.value.trim());
  }
  nameInput.addEventListener("input", drawOptions);
  input.addEventListener("change", async () => {
    const f = input.files?.[0];
    if (!f) return;
    if (f.size > 8_000_000) return void (info.textContent = "That file is over 8 MB. Split it into smaller files.");
    try {
      parsed = parseFile(f.name, await f.text());
      fileName = f.name;
      keyField = guessDaily(parsed);
      if (keyField) release = "daily";
      if (!nameInput.value.trim()) nameInput.value = nameFromFile(f.name);
      info.replaceChildren(h("span", { style: "color:var(--ink);font-weight:700" }, fileName), ` · ${n(parsed.rows.length)} rows · ${parsed.columns.slice(0, 5).join(", ")}${parsed.columns.length > 5 ? "…" : ""}`);
    } catch (e) {
      parsed = null;
      info.textContent = `MESH couldn't read that file: ${(e as Error).message}`;
    }
    drawOptions();
  });

  async function upload() {
    if (!parsed) return;
    const name = nameInput.value.trim().toLowerCase();
    const parts = batches(parsed.rows);
    const batchId = "b" + Date.now().toString(36);
    let sent = 0;
    const progress = () => show(h("p", { class: "eyebrow" }, "Uploading"), h("h1", null, name), h("div", { class: "card stack" }, progressBar(sent / Math.max(1, parsed!.rows.length)).el, stepsList([
      { label: `Read ${fileName}`, state: "done", meta: `${n(parsed!.rows.length)} rows` },
      { label: "Sending rows to MESH", state: sent < parsed!.rows.length ? "doing" : "done", meta: `${n(sent)} / ${n(parsed!.rows.length)}` },
      { label: "Checking every row", state: sent < parsed!.rows.length ? "todo" : "doing" },
    ])));
    progress();
    try {
      let last: StudioPayload | undefined;
      for (let i = 0; i < parts.length; i++) {
        last = await studio({ action: "upload", gameId: g.id, name, rows: parts[i], mode: i === 0 ? mode : "append", release, keyField: release === "daily" ? keyField : undefined, batchId }, { render: false });
        sent += parts[i].length;
        progress();
      }
      if (last) render(last);
      tellChat(`Uploaded ${n(sent)} rows to data set "${name}" of "${g.title}" (gameId ${g.id}). It's a draft until published.`);
    } catch (e) {
      failure((e as Error).message, () => renderUpload(g, name));
    }
  }

  show(
    h("div", { class: "row" }, btn("← Back", () => renderGame(g, { tab: "data" }), "btn small")),
    h("h1", null, "Upload data"),
    h("p", { class: "muted" }, `Rows for "${g.title}". MESH checks every row, keeps every version, and only puts it live when you publish.`),
    h("label", { class: "card stack", for: "mesh-file", style: "cursor:pointer;border:1px dashed var(--line)" }, h("div", { style: "font-weight:700" }, "Choose a file"), info, input),
    h("label", { class: "field" }, "Data set", nameInput),
    options,
    h("div", { class: "actions" }, go),
  );
  drawOptions();
}

/** Plays that didn't count, by why, so the numbers make sense to the creator. */
function notCountedNote(s: Stats) {
  const total = s.notCounted.reduce((a, r) => a + r.plays, 0);
  if (!total) return null;
  return h("details", { class: "card stack" },
    h("summary", { style: "cursor:pointer;font-weight:600" }, `${n(total)} play${total === 1 ? "" : "s"} didn't count`),
    h("p", { class: "faint" }, "Plays count once per player per day for daily games, up to 10 a day for unlimited ones. Your own plays and anything that looks automated don't count."),
    s.notCounted.map((r) => h("div", { class: "row" }, h("span", { class: "grow" }, r.label), h("b", null, n(r.plays)))));
}

function statsView(s: Stats) {
  const d = s.last90Days;
  const max = Math.max(1, ...d.days.map((x) => x.plays));
  const spreadMax = Math.max(1, ...d.scoreSpread);
  return h("div", { class: "stack" },
    h("div", { class: "tiles" },
      h("div", { class: "tile" }, h("b", null, n(s.allTimePlays)), h("span", null, "Plays")),
      h("div", { class: "tile" }, h("b", null, n(d.players)), h("span", null, "Players")),
      h("div", { class: "tile" }, h("b", null, n(d.returningPlayers)), h("span", null, "Came back")),
      h("div", { class: "tile" }, h("b", null, d.averageScore === null ? "–" : `${d.averageScore}%`), h("span", null, "Avg score"))),
    h("div", { class: "card stack" },
      h("div", { class: "row" }, h("span", { class: "eyebrow grow" }, "Plays, last 14 days"), h("span", { class: "faint" }, `${n(d.today.plays)} today`)),
      h("div", { class: "bars", role: "img", "aria-label": d.days.map((x) => `${x.day}: ${x.plays} plays`).join(", ") },
        d.days.map((x) => h("div", { class: x.plays ? "" : "zero", style: `height:${Math.max(2, (x.plays / max) * 100)}%`, title: `${x.day}: ${x.plays} plays, ${x.players} players` }))),
      h("div", { class: "axis" }, h("span", null, d.days[0]?.day.slice(5)), h("span", null, "Today"))),
    h("div", { class: "card stack" },
      h("span", { class: "eyebrow" }, "How players score"),
      h("div", { class: "bars", style: "height:60px" }, d.scoreSpread.map((c, i) => h("div", { class: c ? "" : "zero", style: `height:${Math.max(2, (c / spreadMax) * 100)}%`, title: `${i * 20}–${i * 20 + 19}%: ${c} plays` }))),
      h("div", { class: "axis" }, h("span", null, "0%"), h("span", null, "100%"))),
    s.recent.length ? h("div", { class: "stack", style: "gap:6px" }, h("span", { class: "eyebrow" }, "Latest results"),
      s.recent.map((r) => h("div", { class: "card row", style: "padding:10px 12px" }, h("span", { class: "faint", style: "width:90px" }, r.day ?? ""), h("span", { class: "grow truncate" }, r.summary?.split("\n")[0] || "Played"), h("b", null, r.maxScore ? `${r.score}/${r.maxScore}` : r.score ?? "")))) : null,
    notCountedNote(s),
    h("p", { class: "faint" }, `Stats cover public plays that count. Your ${n(s.testPlays)} test play${s.testPlays === 1 ? "" : "s"} in MESH Studio are kept separate.`),
  );
}

function versionsView(g: GameDetail, versions: Version[]) {
  return h("div", { class: "stack", style: "gap:6px" },
    versions.map((v) => h("div", { class: "card row" },
      h("div", { class: "grow" },
        h("div", { class: "row" }, h("b", null, `Version ${v.version}`), v.live ? h("span", { class: "pill live" }, "Live") : null, v.current && !v.live ? h("span", { class: "pill draft" }, "Newest") : null),
        h("div", { class: "faint" }, [v.note || "Saved", ago(v.createdAt), kb(v.bytes)].join(" · "))),
      v.current ? null : btn("Restore", async () => {
        try { loading(`Restoring version ${v.version}`); await studio({ action: "restore", gameId: g.id, version: v.version }); toast(`Version ${v.version} is the newest draft again`); tellChat(`Restored "${g.title}" (gameId ${g.id}) to the code of version ${v.version}, saved as a new draft. Call get_game before editing it.`); } catch (e) { failure((e as Error).message); }
      }, "btn small"))),
    h("p", { class: "faint" }, "Restoring copies an old version into a new draft. Players keep seeing the live version until you publish."),
  );
}

function renderPublish(g: GameDetail, effect?: string) {
  stopPreview?.();
  const lines: string[] = [];
  if (g.status !== "published") lines.push("Goes public at its play link and in the MESH feed");
  else if (g.changes.codeChanged) lines.push(`Game code: version ${g.publishedVersion} → ${g.version}`);
  g.changes.dataChanges.forEach((d) => lines.push(`${d.name}: ${d.live ? `version ${d.live} → ${d.version}` : `new, ${n(d.rows)} rows`}`));
  const confirm = btn("Go live", async () => {
    confirm.setAttribute("disabled", "");
    show(h("p", { class: "eyebrow" }, "Publishing"), h("h1", null, g.title), h("div", { class: "card" }, stepsList([
      { label: `Pinning version ${g.version} and its data`, state: "doing" }])));
    try {
      await studio({ action: "publish", gameId: g.id });
      tellChat(`Published "${g.title}" (gameId ${g.id}) version ${g.version}. It's live at ${g.play}.`);
    } catch (e) {
      failure((e as Error).message, () => renderPublish(g, effect));
    }
  }, "btn go");
  show(
    h("p", { class: "eyebrow" }, g.status === "published" ? "Publish changes" : "Ready to go live?"),
    h("h1", null, g.title),
    h("div", { class: "card stack" },
      h("div", { class: "row" }, h("span", { class: "faint grow" }, "Account"), h("b", { class: "truncate" }, accountLabel)),
      h("div", { class: "row" }, h("span", { class: "faint grow" }, "Version"), h("b", null, String(g.version))),
      h("div", { class: "row" }, h("span", { class: "faint grow" }, "Play link"), h("span", { class: "link truncate", style: "max-width:65%" }, g.play.replace(/^https?:\/\//, ""))),
    ),
    lines.length ? h("div", { class: "card stack", style: "gap:6px" }, h("span", { class: "eyebrow" }, "What changes"), lines.map((l) => h("div", { class: "check pass" }, h("span", { class: "mark" }, "•"), l))) : h("p", { class: "muted" }, effect ?? "Everything is already live."),
    h("p", { class: "faint" }, "Wrong account? Don't publish. Disconnect MESH in your AI app, connect again and use “Not you?”."),
    h("div", { class: "actions" }, confirm, btn("Not yet", () => renderGame(g))),
  );
}

function renderPublished(g: GameDetail) {
  stopPreview?.();
  show(
    h("div", { class: "hero" }, h("span", { class: "pill live" }, "Live"), h("div", { class: "big" }, "It's live"), h("p", { class: "muted" }, `${g.title} is public. Anyone with the link can play, no account needed.`)),
    h("div", { class: "card row" }, h("span", { class: "link grow truncate" }, g.play.replace(/^https?:\/\//, "")), btn("Copy", () => copy(g.play, "Play link copied"), "btn small")),
    h("div", { class: "actions" }, btn("Open the game", () => open(g.play), "btn primary"), btn("See stats", () => switchTab(g, "plays"))),
    h("div", { class: "card stack", style: "gap:6px" },
      h("span", { class: "eyebrow" }, "Keep it going"),
      h("p", { class: "muted" }, "Ask in the chat to change the game or add data. Changes save as drafts you can test here; players see them when you publish again. Every play is tracked under Stats.")),
  );
}

// ---------- routing ----------
function render(p: StudioPayload) {
  if (p.view === "progress") {
    if (p.account) { accountLabel = `${p.account.name} · ${p.account.email}`; renderTop(); }
    const t = p.title.toLowerCase();
    setStage(/design|look/.test(t) ? "Design" : p.rows || /data|load|row|puzzle|gather/.test(t) ? "Data" : /build|updat|fix|writ|code|check/.test(t) ? "Build" : /plan/.test(t) ? "Plan" : stage);
    return renderWorking(p);
  }
  lastShown = p;
  workStart = 0;
  currentWork = null;
  setStage(stageFor(p));
  if (p.account) { accountLabel = `${p.account.name} · ${p.account.email}`; renderTop(); }
  switch (p.view) {
    case "start": return renderStart(p.idea, p.games);
    case "questions": return renderQuestions(p.intro, p.questions);
    case "home": stopPreview?.(); return renderHome(p.games);
    case "plan": stopPreview?.(); return renderPlan(p.game);
    case "designs": return renderDesigns(p.game, p.round);
    case "game": return renderGame(p.game, { checks: p.checks, saved: !!p.saved });
    case "data": stopPreview?.(); return renderSavedData(p.game, p.saved);
    case "publish": return renderPublish(p.game, p.effect);
    case "published": return renderPublished(p.game);
    case "stats": return renderGame(p.game, { tab: "plays", stats: p.stats });
    case "rows": return renderGame(p.game, { tab: "data", rows: p.dataset });
    case "versions": return renderGame(p.game, { tab: "versions", versions: p.versions });
  }
}

function stageFor(p: StudioPayload): Stage | null {
  switch (p.view) {
    case "start": case "questions": return "Idea";
    case "plan": return "Plan";
    case "designs": return "Design";
    case "data": return "Data";
    case "publish": return "Test";
    case "published": return "Live";
    case "game": case "stats": case "rows": case "versions": {
      const g = p.game;
      if (!g.built) return g.design.chosen ? "Data" : g.design.rounds ? "Design" : "Plan";
      return g.status === "published" && !g.changes.codeChanged && !g.changes.dataChanges.length ? "Live" : "Test";
    }
    default: return null;
  }
}

// ---------- one window ----------
// This window was opened by start_game or open_studio. Later MESH steps don't open windows of their
// own: MESH saves what to show and this window picks it up. A newer Studio window takes over.
let win: { id: string; seq: number } | null = null;
let lastShown: StudioPayload | null = null;
let lastActive = Date.now();
let polling = false;
let pollTimer: ReturnType<typeof setTimeout> | undefined;

function pollDelay() {
  const idle = Date.now() - lastActive;
  return idle < 5 * 60_000 ? 1500 : idle < 30 * 60_000 ? 5000 : 15000;
}
function schedulePoll(delay = pollDelay()) {
  clearTimeout(pollTimer);
  if (win) pollTimer = setTimeout(poll, delay);
}
async function poll() {
  if (!win || polling) return;
  if (document.visibilityState === "hidden") return schedulePoll(5000);
  polling = true;
  try {
    const r = await app.callServerTool({ name: "studio", arguments: { action: "poll", windowId: win.id, since: win.seq } });
    const f = r.structuredContent as { status: "same" | "new" | "moved"; seq?: number; payload?: StudioPayload } | undefined;
    if (f?.status === "moved") return moved();
    if (f?.status === "new" && f.payload && f.seq) {
      win.seq = f.seq;
      lastActive = Date.now();
      render(f.payload);
    }
  } catch { /* try again shortly */ } finally {
    polling = false;
  }
  schedulePoll();
}
function moved() {
  win = null;
  clearTimeout(pollTimer);
  stopPreview?.();
  show(h("div", { class: "card stack" }, h("h3", null, "MESH Studio moved"), h("p", { class: "muted" }, "It's open in a newer window further down the chat. Carry on there.")));
}
/** Shown after the creator asks for something, until the next MESH step lands in this window. */
let workStart = 0;
let currentWork: Work | null = null;
function working(work: Work) {
  lastActive = Date.now();
  if (!win) return;
  currentWork = work;
  workStart = Date.now();
  setStage(work.stage);
  renderWorking({ title: work.title, steps: work.steps.map((label, i) => ({ label, status: i === 0 ? "doing" : "todo" })), estimateSeconds: work.estimate });
  schedulePoll(800);
}
const about = (sec: number) => (sec <= 45 ? "under a minute" : sec <= 90 ? "about a minute" : `about ${Math.round(sec / 60)} minutes`);
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
function progressBar(frac: number) {
  const fill = h("i", { style: `width:${Math.round(frac * 100)}%` });
  return { el: h("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(frac * 100)) }, fill), set: (f: number) => { fill.style.width = `${Math.round(f * 100)}%`; fill.parentElement?.setAttribute("aria-valuenow", String(Math.round(f * 100))); } };
}
/** The working screen: what's happening, a timer, roughly how long is left, and the steps as the AI reports them. */
function renderWorking(p: Progress) {
  stopPreview?.();
  if (!workStart) workStart = Date.now();
  const est = p.estimateSeconds ?? currentWork?.estimate ?? 60;
  const back = lastShown;
  const done = p.steps.filter((x) => x.status === "done").length;
  const stepFrac = p.steps.length ? (done + 0.5 * p.steps.filter((x) => x.status === "doing").length) / p.steps.length : 0;
  const bar = progressBar(0);
  const left = h("span", { class: "grow" });
  const time = h("span", { class: "num faint" });
  const nudge = h("p", { class: "nudge", role: "status" }, h("b", null, "Nothing moving?"), ` Check the chat: ${hostName} may be waiting for you to tap Allow.`);
  nudge.hidden = true;
  const tick = () => {
    const t = (Date.now() - workStart) / 1000;
    nudge.hidden = t < 10 || !!p.rows || p.steps.some((x) => x.status === "done");
    const frac = p.rows ? p.rows.done / Math.max(1, p.rows.total) : Math.min(0.95, Math.max(stepFrac, 1 - Math.exp((-1.2 * t) / est)));
    bar.set(frac);
    time.textContent = clock(t);
    const rem = est - t;
    left.textContent = p.rows ? `${n(p.rows.done)} of ${n(p.rows.total)} rows` : t > est * 2 ? "Taking longer than usual. Big games can take a few minutes." : rem < 15 ? "Almost done" : rem < 60 ? "Less than a minute left" : `About ${Math.round(rem / 60)} min left`;
  };
  show(
    h("p", { class: "eyebrow" }, "Working · usually " + about(est)),
    h("h1", null, p.title),
    currentWork?.said && currentWork.title === p.title ? h("p", { class: "muted said" }, `“${currentWork.said}”`) : null,
    h("div", { class: "card stack" },
      bar.el,
      h("div", { class: "row" }, left, time),
      stepsList(p.steps.map((x) => ({ label: x.label, state: x.status, meta: x.detail })))),
    nudge,
    h("p", { class: "faint" }, "You can leave this open. It updates by itself when the next step is ready."),
    back ? h("div", { class: "actions" }, btn("Back", () => render(back), "btn small")) : null,
  );
  tick();
  workTimer = setInterval(tick, 1000);
}

app.ontoolresult = (r) => {
  const text = r.content?.find((c) => c.type === "text");
  if (r.isError) return failure(text && "text" in text ? text.text : "MESH couldn't finish that.");
  const p = r.structuredContent as (StudioPayload & { window?: { id: string; seq: number } }) | undefined;
  if (!p) return;
  if (p.window) { win = { ...p.window }; schedulePoll(); }
  render(p);
};
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { lastActive = Date.now(); schedulePoll(300); } });
app.ontoolcancelled = () => failure("Stopped before MESH finished.");
app.onhostcontextchanged = (ctx) => { if (ctx.displayMode) setDisplayMode(ctx.displayMode); if (ctx.theme) setTheme(ctx.theme); };
/** Light or dark, following the chat app. */
function setTheme(theme?: string) {
  document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
}
app.onteardown = async () => { stopPreview?.(); return {}; };

loading("Opening MESH Studio");
renderTop();
app.connect().then(() => {
  connected = true;
  fit();
  const host = app.getHostVersion()?.name ?? "";
  setTheme(app.getHostContext()?.theme);
  hostName = /claude/i.test(host) ? "Claude" : /chatgpt|openai/i.test(host) ? "ChatGPT" : "Your chat app";
  renderAllowTip();
  const ctx = app.getHostContext();
  fullscreenAvailable = !!ctx?.availableDisplayModes?.includes("fullscreen");
  if (ctx?.displayMode) setDisplayMode(ctx.displayMode);
  renderTop();
}).catch(() => failure("MESH Studio couldn't connect to the chat. Reload the conversation and try again."));
