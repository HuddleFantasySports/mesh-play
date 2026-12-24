// The MESH window inside the creator's AI chat: one conversation, from the idea to a live game. start_game
// opens it, and every later MESH step joins the thread. Data, versions, stats and looks open over it when needed.
import { App } from "@modelcontextprotocol/ext-apps";
import type { Choice, DataRows, DesignCard, DesignRound, GameDetail, GameListItem, Nudge, Progress, Question, SavedData, Stats, StudioPayload, ThreadEvent, Version } from "./types";
import { SCREEN } from "../lib/design/rules";
import type { Check } from "../lib/checks";
import { batches, guessDaily, nameFromFile, parseFile } from "./parse";
import { RIGHTS } from "../lib/rights";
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
// The conversation, and the page that opens over it (data, stats, versions, looks).
const thread = h("div", { class: "thread", role: "log", "aria-label": "Conversation with MESH" });
const body = h("div", { class: "body" });
const panelBar = h("div", { class: "panelbar" });
const panel = h("div", { class: "panel" }, panelBar, body);
panel.hidden = true;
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
    h("span", { class: "grow" }, h("b", null, "MESH works best full screen."), " More room to talk and play your game."),
    btn("Open full screen", toggleFullscreen, "btn small primary"),
    btn("×", () => { fsDismissed = true; try { localStorage.setItem("mesh-fs-nudge", "no"); } catch { /* fine */ } renderFsNudge(); fit(); }, "iconbtn", { "aria-label": "Don't show this again" }),
  );
}
const composerBox = h("textarea", { rows: 1, maxlength: 2000, placeholder: "Message MESH", "aria-label": "Message MESH" }) as HTMLTextAreaElement;
const composerSend = btn("↑", () => sendComposer(), "send", { "aria-label": "Send", disabled: true });
const composer = h("div", { class: "composer" }, h("div", { class: "composerin" }, composerBox, composerSend));
composerBox.addEventListener("input", () => {
  composerSend.toggleAttribute("disabled", !composerBox.value.trim());
  composerBox.style.height = "auto";
  composerBox.style.height = `${Math.min(composerBox.scrollHeight, 150)}px`;
});
composerBox.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendComposer(); } });
function sendComposer() {
  const t = composerBox.value.trim();
  if (!t) return;
  composerBox.value = "";
  composerBox.dispatchEvent(new Event("input"));
  void ask(t);
}
shell.append(top, fsNudge, allowTip, thread, panel, composer);
root.append(shell);

let accountLabel = "";
let fullscreenAvailable = false;
let displayMode = "inline";
function renderTop() {
  top.replaceChildren(...nodes(
    h("div", { class: "wordmark" }, h("span", { class: "mark", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")), h("b", null, "MESH")),
    h("div", { class: "who", title: accountLabel }, accountLabel),
    connected ? btn("Your games", () => { loading("Opening your games"); studio({ action: "home" }).catch((e) => failure(String(e.message))); }, "fsbtn quiet") : null,
    fullscreenAvailable
      ? btn([h("span", { class: "fsicon", "aria-hidden": "true" }, displayMode === "fullscreen" ? "↙" : "↗"), displayMode === "fullscreen" ? "Exit full screen" : "Full screen"], toggleFullscreen, "fsbtn")
      : null,
  ));
  renderFsNudge();
}
/** Fills the page over the conversation and opens it. The conversation stays where it was underneath. */
function show(...children: Child[]) {
  if (panel.hidden) stopPreview?.();
  panel.hidden = false;
  thread.hidden = true;
  composer.hidden = true;
  panelBar.replaceChildren(btn("← Back to the chat", closePanel, "btn small"));
  body.replaceChildren(...(children.flat(Infinity as 1) as Node[]).filter(Boolean).map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  panel.scrollTop = 0;
  fit();
}
function closePanel() {
  if (!panel.hidden) stopPreview?.();
  panel.hidden = true;
  thread.hidden = false;
  composer.hidden = false;
  reviveGame();
  toEnd();
}
/** Lines an entry up with the top of the conversation, without moving the chat around this window. */
function showTop(el: HTMLElement) {
  fit();
  requestAnimationFrame(() => { thread.scrollTop += el.getBoundingClientRect().top - thread.getBoundingClientRect().top - 12; });
}
/** Keeps the newest message in view. */
function toEnd() {
  fit();
  requestAnimationFrame(() => {
    thread.scrollTop = thread.scrollHeight;
  });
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
/** Sends what the creator said to their AI, and shows it in the conversation. */
async function ask(text: string, opts: { shown?: string; suggestions?: { taken: string[]; declined: string[] } } = {}) {
  const shown = opts.shown ?? text.replace(/ \((?:gameId|designId) \w+\)/g, "");
  if (opening) { text = `${opening}. ${text}`; opening = null; }
  sayAfterGame = false;
  const localId = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  mine.add(localId);
  retireChoices();
  closePanel();
  addBubble("creator", shown);
  waiting();
  if (win) studio({ action: "said", windowId: win.id, text: shown, localId, suggestions: opts.suggestions }, { render: false }).catch(() => {});
  try {
    const r = await app.sendMessage({ role: "user", content: [{ type: "text", text }] });
    if (r.isError) { stopWaiting(); toast(`Couldn't send that from here. Type it in the ${hostName} chat instead.`); }
  } catch {
    /* the host may still deliver it */
  }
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

function preview(g: GameDetail, where: "thread" | "panel" = "panel") {
  stopPreview?.();
  previewIn = where;
  const store = new Map<string, unknown>();
  const frame = h("iframe", { title: `${g.title} preview`, sandbox: "allow-scripts", allow: "clipboard-write" }) as HTMLIFrameElement;
  const overlay = h("div", { class: "overlay" }, stepsList([{ label: "Loading your game", state: "doing" }]));
  const result = h("div", { class: "faint", "aria-live": "polite" });
  const stage = h("div", { class: "stage" }, h("div", { class: "tag" }, h("span", null, g.title), h("span", null, "Test play")), frame, overlay);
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
  stopPreview = () => { window.removeEventListener("message", onMessage); clearTimeout(readyTimer); previewIn = null; stopPreview = null; };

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
          h("div", { class: "actions" }, btn("Open preview", () => open(g.preview), "btn primary"), btn("Ask for a fix", () => ask(`My MESH game "${g.title}" doesn't start in the preview. Please find and fix the problem.`)))));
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
    h("div", { class: "row" }, h("h1", { class: "grow" }, "Your games"), btn("New game", () => void ask("I want to start a new game with MESH.", { shown: "Let's start a new game." }), "btn primary")),
    games.length === 0
      ? h("div", { class: "card stack" }, h("h3", null, "Nothing here yet"), h("p", { class: "muted" }, "Tell us about a game you'd want to play and we'll build a first version for you to try. Nobody else sees it until you publish."))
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

// ---------- the conversation ----------
/** Messages this window already shows, so they aren't shown twice when they come back from MESH. */
const mine = new Set<string>();
type Who = "mesh" | "creator";
let lastWho: Who | null = null;

function addTurn(who: Who, ...children: Child[]) {
  const el = h("div", { class: `turn ${who === "mesh" ? "us" : "them"}${lastWho === who ? " more" : ""}` },
    who === "mesh" ? h("span", { class: "from" }, "MESH") : h("span", { class: "sr" }, "You"), ...children);
  lastWho = who;
  thread.append(el);
  if (work) thread.append(work.el);
  return el;
}
function addBubble(who: Who, text: string) {
  const el = addTurn(who, h("div", { class: "bubble" }, text));
  toEnd();
  return el;
}
/** Once the creator has answered, earlier choices stay readable but can't be tapped again. */
function retireChoices() {
  thread.querySelectorAll(".live").forEach((el) => {
    el.classList.remove("live");
    el.querySelectorAll("button, input").forEach((b) => b.setAttribute("disabled", ""));
  });
}
function choiceButtons(choices: Choice[]) {
  if (!choices.length) return null;
  const ideas = choices.some((c) => c.detail);
  return h("div", { class: `live ${ideas ? "ideas" : "chips"}` }, choices.map((c) =>
    h("button", { type: "button", class: ideas ? "idea" : "chip", on: { click: () => void ask(c.label) } }, ideas ? h("b", null, c.label) : c.label, c.detail ? h("span", null, c.detail) : null)));
}

// What's happening between messages. The creator's own AI does the thinking, so that's what this says.
let work: { el: HTMLElement; since: number; steps: HTMLElement; title: HTMLElement; note: HTMLElement; timer: ReturnType<typeof setInterval> } | null = null;
function waiting(progress?: Progress) {
  if (!work) {
    const since = Date.now();
    const time = h("span", { class: "num faint" }, "0:00");
    const title = h("b", { class: "grow" });
    const steps = h("div");
    const note = h("p", { class: "nudge", role: "status" });
    note.hidden = true;
    const el = h("div", { class: "work", role: "status", "aria-live": "polite" }, h("div", { class: "row" }, h("span", { class: "spin", "aria-hidden": "true" }), title, time), steps, note);
    const timer = setInterval(() => {
      if (!work) return;
      time.textContent = clock((Date.now() - work.since) / 1000);
      const quiet = (Date.now() - lastNews) / 1000;
      if (quiet > 25 && !work.steps.childElementCount) { note.hidden = false; note.replaceChildren(h("b", null, "Nothing yet? "), `${hostName} may be waiting for you to tap Allow, or may have answered in its own chat.`); }
      else if (quiet > 300) { note.hidden = false; note.textContent = `This is taking a while. Check the ${hostName} chat to see if it stopped.`; }
      else note.hidden = true;
    }, 1000);
    work = { el, since, steps, title, note, timer };
  }
  lastNews = Date.now();
  work.title.textContent = progress ? progress.title : `${hostName} is working on it`;
  work.steps.replaceChildren(...nodes(progress ? stepsList(progress.steps.map((x) => ({ label: x.label, state: x.status, meta: x.detail }))) : null));
  thread.append(work.el);
  lastActive = Date.now();
  schedulePoll(800);
  toEnd();
}
let lastNews = Date.now();
function stopWaiting() {
  if (!work) return;
  clearInterval(work.timer);
  work.el.remove();
  work = null;
}

// The game being made, playable in the conversation. A new version replaces the last one; older ones become a line.
let card: { g: GameDetail; el: HTMLElement; stage: HTMLElement; foot: HTMLElement } | null = null;
let previewIn: "thread" | "panel" | null = null;
function addGame(g: GameDetail) {
  if (card) {
    if (previewIn === "thread") stopPreview?.();
    card.el.replaceChildren(h("p", { class: "past" }, card.g.id === g.id ? `Version ${card.g.version}` : card.g.title));
  }
  const stage = h("div");
  const foot = h("div", { class: "stack" });
  const el = addTurn("mesh", h("div", { class: "gamecard" }, stage, foot));
  card = { g, el, stage, foot };
  drawGameFoot();
  if (g.built) drawStage();
  return el;
}
function drawStage() {
  if (!card?.g.built) return;
  card.stage.replaceChildren(preview(card.g, "thread"));
}
function drawGameFoot() {
  if (!card) return;
  const g = card.g;
  const live = g.status === "published";
  card.foot.replaceChildren(...nodes(
    puzzleNote(g),
    h("div", { class: "actions" },
      !g.built ? null : !live || g.changes.any ? btn(live ? "Publish changes" : "Publish", () => addPublish(card!.g), "btn go") : btn("Copy play link", () => copy(g.play, "Play link copied"), "btn go"),
      btn("Data, look and stats", () => { loading("Opening " + g.title); studio({ action: "game", gameId: g.id }).then((p) => { if (p && "game" in p) renderGame(p.game, { tab: "data" }); }).catch((e) => failure(String(e.message))); }, "btn")),
  ));
}
/** The game in the conversation comes back after a page that used the preview closes. */
function reviveGame() {
  if (!card) return;
  drawGameFoot();
  if (previewIn !== "thread") drawStage();
}

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const daysTo = (d: string) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 864e5);
function puzzleNote(g: GameDetail) {
  const p = g.puzzles;
  if (!p || p.daysLeft > 14) return null;
  return h("div", { class: "issue warn row wrap" },
    h("span", { class: "grow" }, p.ended ? `This game ran out of puzzles on ${dayLabel(p.end)}, so it's off MESH for now. Add more to bring it back.` : p.daysLeft === 0 ? "Today's puzzle is the last one." : `Puzzles run out ${dayLabel(p.end)}, in ${p.daysLeft} ${p.daysLeft === 1 ? "day" : "days"}.`),
    btn("Add puzzles", () => renderPuzzles(g), "btn small"));
}

const WAYS: Choice[] = [
  { label: "I know what I want", detail: "Tell us the game and we'll build it." },
  { label: "I have an idea", detail: "Half of one is plenty. We'll figure out the rest together." },
  { label: "I'm just exploring", detail: "Tell us who it's for and we'll pitch you some games." },
];
const HINT: Record<string, string> = {
  "I know what I want": "Good, let's build it. Tell me how it plays, like you'd text it to a friend.",
  "I have an idea": "I like half-ideas. What have you got so far?",
};
function addStart(idea: string | null, games: GameListItem[]) {
  if (idea) { addBubble("creator", idea); return waiting(); }
  addTurn("mesh", h("div", { class: "bubble" }, "Let's make a game your friends will argue about. How do you want to start?"),
    h("div", { class: "live ideas" }, WAYS.map((w) => h("button", { type: "button", class: "idea", on: { click: () => startWith(w.label) } }, h("b", null, w.label), h("span", null, w.detail)))),
    games.length ? h("div", { class: "yours" }, h("p", { class: "eyebrow" }, "Or keep going on one of yours"),
      games.map((g) => h("button", { type: "button", class: "card button row", on: { click: () => openGame(g) } }, thumb(g), h("h3", { class: "grow truncate" }, g.title), statusPill(g, g.unpublishedChanges)))) : null);
  toEnd();
}
/** The first two ways in just need the idea, so the window asks for it itself instead of a round trip. */
function startWith(way: string) {
  const hint = HINT[way];
  if (!hint) return void ask(way);
  opening = way;
  retireChoices();
  addBubble("creator", way);
  addBubble("mesh", hint);
  composerBox.focus();
}
let opening: string | null = null;

/** The one stop before building: suggestions that can each be turned off, and questions to tap. */
function addAsk(intro: string | null, questions: Question[], nudges: Nudge[]) {
  const on = nudges.map(() => true);
  const answers = new Map<string, string>();
  const go = btn("", () => send(), "btn primary");
  const ready = () => questions.every((q) => (answers.get(q.id) ?? "").trim());
  const refresh = () => {
    go.toggleAttribute("disabled", !ready());
    go.textContent = !nudges.length ? "Send" : on.every(Boolean) ? (nudges.length > 1 ? "Build it with these" : "Build it with this") : on.some(Boolean) ? "Build it with the ones I kept" : "Keep it my way";
  };
  const toggles = nudges.map((x, i) => {
    const input = h("input", { type: "checkbox", checked: true, on: { change: (e) => { on[i] = (e.target as HTMLInputElement).checked; refresh(); } } });
    return { input: input as HTMLInputElement, el: h("label", { class: "swap" }, input, h("span", null, h("b", null, x.swap), h("span", null, x.reason))) };
  });
  const asks = questions.map((q) => {
    const choices = h("div", { class: "chips", role: "radiogroup", "aria-label": q.question });
    const other = h("input", { type: "text", maxlength: 200, placeholder: "Your answer", "aria-label": `${q.question} (your own answer)`, hidden: true }) as HTMLInputElement;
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
    other.addEventListener("keydown", (e) => { if (e.key === "Enter" && ready()) send(); });
    return h("div", { class: "stack" }, h("h3", null, q.question), choices, other);
  });
  function send() {
    if (!ready()) return;
    const taken = nudges.filter((_, i) => on[i]).map((x) => x.swap);
    const declined = nudges.filter((_, i) => !on[i]).map((x) => x.swap);
    const lines = questions.map((q) => `${q.question} ${answers.get(q.id)!.trim()}`);
    const said = [...lines,
      taken.length ? `${nudges.length > 1 && !declined.length ? "Yes to all of it" : "Yes to"}: ${taken.join("; ")}.` : "",
      declined.length ? `No to: ${declined.join("; ")}.` : ""].filter(Boolean).join("\n");
    void ask(said, { suggestions: nudges.length ? { taken, declined } : undefined });
  }
  addTurn("mesh", intro ? h("div", { class: "bubble" }, intro) : null,
    h("div", { class: "card stack live asking" },
      nudges.length ? h("div", { class: "swaps" }, toggles.map((t) => t.el)) : null,
      asks,
      h("div", { class: "actions" }, go,
        nudges.length ? btn("Keep it my way", () => { on.fill(false); toggles.forEach((t) => (t.input.checked = false)); refresh(); if (ready()) send(); else toast("Answer the question first, then we're off."); }, "btn") : null)));
  refresh();
  toEnd();
}

function addPlan(g: GameDetail) {
  const locked = g.plan?.locked ?? [];
  addTurn("mesh", h("div", { class: "card stack plan" },
    h("h2", null, g.title),
    g.plan ? h("p", null, g.plan.pitch) : null,
    locked.length ? h("div", null, h("p", { class: "eyebrow" }, "Keeping exactly what you asked for"), h("ul", { class: "locked" }, locked.map((x) => h("li", null, x)))) : null));
  toEnd();
}

function addLine(text: string, action?: [string, () => void]) {
  addTurn("mesh", h("p", { class: "line" }, text, action ? [" ", btn(action[0], action[1], "linkbtn")] : null));
  toEnd();
}

/** What goes live, the box about rights (once for each game), and Go live. */
function addPublish(g: GameDetail) {
  closePanel();
  retireChoices();
  const needs = !g.rightsConfirmed;
  const box = h("input", { type: "checkbox", on: { change: () => go.toggleAttribute("disabled", !box.checked) } }) as HTMLInputElement;
  const problem = h("p", { class: "issue fail", role: "alert" });
  problem.hidden = true;
  const go = btn("Go live", async () => {
    go.setAttribute("disabled", "");
    go.textContent = "Going live…";
    problem.hidden = true;
    try {
      await studio({ action: "publish", gameId: g.id, rights: needs ? box.checked : undefined }, { render: false });
      go.textContent = "Live";
      box.disabled = true;
      retireChoices();
      tellChat(`Published "${g.title}" (gameId ${g.id}). It's live at ${g.play}.`);
      schedulePoll(0);
    } catch (e) {
      go.textContent = "Go live";
      go.toggleAttribute("disabled", needs && !box.checked);
      problem.hidden = false;
      problem.textContent = (e as Error).message;
    }
  }, "btn go", { disabled: needs });
  const daily = g.savedPuzzlesEnd;
  addTurn("mesh", h("div", { class: "card stack live" },
    h("h2", null, g.status === "published" ? "Publish the changes?" : "Ready to go live?"),
    h("p", null, g.status === "published" ? `Players get the new version of ${g.title} the next time they open it.` : `${g.title} gets its own link, and shows up on MESH.`),
    h("div", { class: "facts" },
      h("span", null, "Link"), h("b", { class: "truncate" }, g.play.replace(/^https?:\/\//, "")),
      h("span", null, "Account"), h("b", { class: "truncate" }, accountLabel),
      daily ? [h("span", null, "Puzzles"), h("b", null, `Through ${dayLabel(daily)}`)] : null),
    needs ? h("label", { class: "swap" }, box, h("span", null, h("span", { class: "say" }, RIGHTS.text), btn("Read the rules", () => open(`${API}/rules`), "linkbtn"))) : null,
    problem,
    h("div", { class: "actions" }, go)));
  toEnd();
}

function addPublished(g: GameDetail) {
  if (card?.g.id === g.id) { card.g = g; drawGameFoot(); }
  addTurn("mesh", h("div", { class: "hero" }, h("div", { class: "big" }, "It's live"),
    h("p", { class: "muted" }, `Send ${g.title} to the group chat. Anyone with the link can play.`),
    h("div", { class: "actions" }, btn("Copy the link", () => copy(g.play, "Play link copied"), "btn go"), btn("Open it", () => open(g.play), "btn")),
    g.puzzles ? h("p", { class: "faint" }, `It has puzzles through ${dayLabel(g.puzzles.end)}. ${g.emailsWarnings ? "We'll email you before they run out." : "Come back here to add more before then."} `, btn("Add more now", () => renderPuzzles(g), "linkbtn")) : null));
  toEnd();
}

/** More puzzles for a daily game: made by the creator's own AI, or their own file. */
function renderPuzzles(g: GameDetail) {
  stopPreview?.();
  const end = g.savedPuzzlesEnd;
  const ahead = end ? Math.max(0, daysTo(end)) : 0;
  const room = 184 - ahead;
  const daily = g.data.find((d) => d.release === "daily");
  let days = 30;
  const seg = h("div", { class: "seg", role: "group", "aria-label": "How many" });
  const draw = () => seg.replaceChildren(...([[30, "1 month"], [90, "3 months"], [180, "6 months"]] as [number, string][]).map(([v, label]) => h("button", { type: "button", "aria-pressed": String(v === days), on: { click: () => { days = v; draw(); } } }, label)));
  draw();
  const go = btn("Generate more puzzles", () => {
    const from = end && daysTo(end) >= 0 ? new Date(Date.parse(`${end}T00:00:00Z`) + 864e5).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const count = Math.min(days, room);
    void ask(`Generate ${count} more days of puzzles for "${g.title}" (gameId ${g.id}), starting ${from}. Check every answer, then tell me what's new and get it ready to publish.`, { shown: `Generate ${count} more days of puzzles for ${g.title}, starting ${dayLabel(from)}.` });
  }, "btn primary", { disabled: room < 1 });
  show(
    h("h1", null, "Puzzles"),
    h("p", { class: "muted" }, end ? (daysTo(end) < 0 ? `The last puzzle was ${dayLabel(end)}.` : `${g.title} has puzzles saved through ${dayLabel(end)}, ${ahead} ${ahead === 1 ? "day" : "days"} ahead.`) : "This game doesn't have daily puzzles saved yet."),
    h("div", { class: "card stack" }, h("h3", null, "Generate more"), seg,
      h("p", { class: "faint" }, room < 1 ? "You're six months ahead already, which is as far as puzzles go." : `${hostName} makes them on your plan and checks the answers. Rosters and records change, so shorter runs stay more accurate.`),
      h("div", { class: "actions" }, go)),
    h("div", { class: "card stack" }, h("h3", null, "Use your own"), h("p", { class: "faint" }, "A CSV or JSON file with one row per day."), h("div", { class: "actions" }, btn("Upload a file", () => renderUpload(g, daily?.name), "btn"))),
    daily ? h("div", { class: "actions" }, btn("See what's scheduled", () => { studio({ action: "rows", gameId: g.id, name: daily.name }).catch((e) => toast(e.message)); }, "btn")) : null,
  );
}

let sayAfterGame = false;
/** Adds one entry to the conversation. fresh: it just happened, rather than being read back after a reload. */
function arrive(p: StudioPayload, fresh: boolean) {
  if (p.account) { accountLabel = `${p.account.name} · ${p.account.email}`; renderTop(); }
  if (p.view === "creator") {
    if (p.localId && mine.has(p.localId)) return;
    retireChoices();
    sayAfterGame = false;
    addBubble("creator", p.text);
    return;
  }
  if (p.view === "progress") return fresh ? waiting(p) : undefined;
  lastNews = Date.now();
  if (p.view !== "start") allowTip.hidden = true; // MESH steps are getting through, so there's nothing left to allow
  if (fresh && !panel.hidden) toast("New in the chat");
  // After these the AI carries on by itself, so keep showing that it's working.
  const carriesOn = p.view === "plan" || p.view === "data";
  if (!carriesOn) stopWaiting();
  switch (p.view) {
    case "start": addStart(p.idea, p.games); break;
    case "say": {
      const el = addTurn("mesh", h("div", { class: "bubble" }, p.text), choiceButtons(p.choices));
      // Said about the game that just appeared: read it first, then play.
      if (sayAfterGame && card) {
        const bubble = el.querySelector(".bubble")!;
        card.el.insertBefore(bubble, card.el.querySelector(".gamecard"));
        if (!p.choices.length) el.remove(); else el.classList.add("more");
        if (fresh) showTop(card.el);
        else toEnd();
      } else toEnd();
      break;
    }
    case "questions": addAsk(p.intro, p.questions, p.nudges ?? []); break;
    case "plan": addPlan(p.game); break;
    case "data": {
      const r = p.saved.report;
      addLine(r.days ? `Saved ${n(r.days.count)} ${r.days.count === 1 ? "day" : "days"} of puzzles, through ${dayLabel(r.days.last)}.` : `Saved ${n(r.rows)} ${p.saved.name.replace(/[_-]/g, " ")}.`,
        ["Look", () => { studio({ action: "rows", gameId: p.game.id, name: p.saved.name }).catch((e) => toast(e.message)); }]);
      if (card?.g.id === p.game.id) { card.g = p.game; drawGameFoot(); }
      break;
    }
    case "game": {
      const el = addGame(p.game);
      if (fresh) showTop(el);
      break;
    }
    case "designs": addLine(p.round ? `${p.round.designs.length} looks to pick from.` : "Looks for your game.", ["See them", () => openDesigns(p.game, p.round?.round)]); if (fresh) renderDesigns(p.game, p.round); break;
    case "publish": addPublish(p.game); break;
    case "published": addPublished(p.game); break;
    case "stats": addLine(`${n(p.stats.allTimePlays)} plays so far for ${p.game.title}.`, ["See the numbers", () => { studio({ action: "stats", gameId: p.game.id }).catch((e) => toast(e.message)); }]); break;
    case "home": addLine(p.games.length ? "Here's everything you've made." : "Nothing here yet. Tell me about a game you'd want to play.", p.games.length ? ["Your games", () => { studio({ action: "home" }).catch((e) => toast(e.message)); }] : undefined); if (fresh && p.games.length) renderHome(p.games); break;
    default: break;
  }
  sayAfterGame = p.view === "game";
  if (carriesOn && fresh) waiting();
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

function renderLookBrief(g: GameDetail, back: () => void = () => renderGame(g)) {
  stopPreview?.();
  const box = h("textarea", { rows: 3, maxlength: 600, placeholder: "e.g. Like a 90s Sunday paper sports page, bold and a bit messy", "aria-label": "How it should look and feel" }) as HTMLTextAreaElement;
  box.value = g.design.brief;
  const go = btn("Design it", () => void send(), "btn primary", { disabled: !box.value.trim() });
  box.addEventListener("input", () => go.toggleAttribute("disabled", !box.value.trim()));
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); });
  async function send() {
    const t = box.value.trim();
    if (!t) return;
    await ask(`Design the look for "${g.title}" (gameId ${g.id}). How it should look and feel: ${t}`);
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
        : `I'm going with the "${d.title}" design (designId ${d.id}) for "${g.title}" (gameId ${g.id}). Carry on: save the data and build the game in this design.`);
    } catch (e) { failure((e as Error).message, () => renderDesigns(g, r)); }
  };
  const more = (d: DesignCard) => ask(`Make three new designs for "${g.title}" (gameId ${g.id}) based on "${d.title}" (designId ${d.id}).`);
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
    await ask(`Change the "${d.title}" design (designId ${d.id}) for "${g.title}" (gameId ${g.id}): ${t}`);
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
      : h("div", { class: "card stack" }, h("h3", null, "Not built yet"), h("p", { class: "muted" }, "Once the plan looks right, MESH Studio builds the game and you can test it here."), btn("Build it", () => ask(`Build "${g.title}" from the plan.`), "btn primary"));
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
    ? btn("Publish", () => addPublish(g), "btn go")
    : g.changes.any
      ? btn("Publish changes", () => addPublish(g), "btn go")
      : btn("Live and up to date", () => {}, "btn go", { disabled: true });
  return h("div", { class: "actions" }, primary,
    btn("Ask for changes", () => askBox(`What should change in ${g.title}?`, "e.g. Bigger buttons, a timer, team logos next to names", () => renderGame(g), (t) => ask(`Change "${g.title}" (gameId ${g.id}): ${t}`))),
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
    h("div", { class: "actions" }, g.savedPuzzlesEnd ? btn("Add puzzles", () => renderPuzzles(g), "btn primary") : null, btn("Upload a file", () => renderUpload(g), g.savedPuzzlesEnd ? "btn" : "btn primary"), btn("Ask for data", () => askBox("What data should MESH add?", "e.g. 60 more days of puzzles, all 32 teams, players since 2000", () => renderGame(g, { tab: "data" }), (t) => ask(`Add data to "${g.title}" (gameId ${g.id}): ${t}`)))),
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
    h("div", { class: "actions" }, btn("Upload new rows", () => renderUpload(g, d.name), "btn primary"), btn("Ask to edit", () => askBox(`What should change in ${d.name}?`, "e.g. Fix the 2009 rows, swap March 3 and 4", () => renderGame(g, { tab: "data" }), (t) => ask(`Edit the "${d.name}" data in "${g.title}" (gameId ${g.id}): ${t}`)))),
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
      g.built ? btn(live ? "Publish changes" : "Test the game", () => (live ? addPublish(g) : renderGame(g)), live ? "btn go" : "btn primary") : btn("Build the game", () => ask(`Build "${g.title}" from the plan.`), "btn primary"),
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
    const progress = () => show(h("p", { class: "eyebrow" }, "Uploading"), h("h1", null, name), h("div", { class: "card stack" }, progressBar(sent / Math.max(1, parsed!.rows.length)), stepsList([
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

// ---------- pages over the conversation ----------
function render(p: StudioPayload) {
  if (p.account) { accountLabel = `${p.account.name} · ${p.account.email}`; renderTop(); }
  if ("game" in p && card?.g.id === p.game.id && p.game.version === card.g.version) card.g = p.game;
  switch (p.view) {
    case "home": stopPreview?.(); return renderHome(p.games);
    case "designs": return renderDesigns(p.game, p.round);
    case "game": return renderGame(p.game, { checks: p.checks, saved: !!p.saved });
    case "data": stopPreview?.(); return renderSavedData(p.game, p.saved);
    case "stats": return renderGame(p.game, { tab: "plays", stats: p.stats });
    case "rows": return renderGame(p.game, { tab: "data", rows: p.dataset });
    case "versions": return renderGame(p.game, { tab: "versions", versions: p.versions });
    default: return;
  }
}

// ---------- one window ----------
// This window was opened by start_game or open_studio. Later MESH steps don't open windows of their
// own: MESH saves what to show and this window picks it up. A newer Studio window takes over.
let win: { id: string; seq: number } | null = null;
let caughtUp = false;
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
    const f = r.structuredContent as { status: "same" | "new" | "moved"; events?: ThreadEvent[] } | undefined;
    if (f?.status === "moved") return moved();
    if (f?.status === "new" && f.events) {
      const first = !caughtUp;
      caughtUp = true;
      for (const e of f.events) {
        if (e.seq <= win.seq) continue;
        win.seq = e.seq;
        // The first read brings back the whole conversation. Its last entry still counts as new when it just happened.
        arrive(e.payload, !first || (e === f.events[f.events.length - 1] && Date.now() - Date.parse(e.at) < 60_000));
      }
      lastActive = Date.now();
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
  stopWaiting();
  closePanel();
  composer.hidden = true;
  thread.replaceChildren(h("div", { class: "card stack" }, h("h3", null, "This chat moved"), h("p", { class: "muted" }, "MESH is open in a newer window further down. Carry on there.")));
  fit();
}
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
function progressBar(frac: number) {
  const pct = `${Math.round(frac * 100)}`;
  return h("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": pct }, h("i", { style: `width:${pct}%` }));
}

app.ontoolresult = (r) => {
  const text = r.content?.find((c) => c.type === "text");
  if (r.isError) return failure(text && "text" in text ? text.text : "MESH couldn't finish that.");
  const p = r.structuredContent as (StudioPayload & { window?: { id: string; seq: number } }) | undefined;
  if (!p) return;
  // The conversation is read back from MESH, so it's whole again after a reload.
  if (p.window) { win = { id: p.window.id, seq: 0 }; thread.replaceChildren(); lastWho = null; card = null; closePanel(); void poll(); return; }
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

renderTop();
waiting();
work!.title.textContent = "Opening MESH";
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
