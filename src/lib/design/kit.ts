// What the creator's AI reads before it draws a design round: what to make, how MESH Studio shows it,
// and the guidance of the three design skills (vendored in design-skills/, packed at build time).
import { FRONTEND_DESIGN, HALLMARK, HALLMARK_GENRES, HALLMARK_THEMES, IMPECCABLE } from "./skills.generated";
import { dealThemes, SCREEN, skillInfo } from "./rules";
import type { GamePlan } from "@/lib/db/schema";

export type KitInput = {
  title: string;
  plan: GamePlan | null;
  brief: string;
  round: number;
  /** For a round made from one design: that design, and the creator's change if they asked for one. */
  parent: { id: string; title: string; skill: string; notes: string; html: string; theme: string | null } | null;
  change: string | null;
  usedThemes: string[];
};

const credit = (id: string) => { const s = skillInfo(id); return `${s.name} by ${s.by} (${s.url})`; };

export function designKit(k: KitInput) {
  const fresh = !k.parent;
  const hand = fresh ? dealThemes(HALLMARK_THEMES, `${k.brief} ${k.title} ${k.plan?.pitch ?? ""}`, k.usedThemes) : [];
  const game = [
    `Game: "${k.title}"`,
    k.plan ? `Pitch: ${k.plan.pitch}` : null,
    k.plan ? `How it plays: ${k.plan.howToPlay.join(" / ")}` : null,
    k.plan ? `Cadence: ${k.plan.cadence === "daily" ? "one shared puzzle a day" : "play any time"}` : null,
  ].filter(Boolean).join("\n");

  const task = fresh
    ? `Make three designs of one screen of this game, one per design skill below. Each skill designs its own look from the creator's words: three clearly different ideas (different palette, type and layout), not three variations of one.`
    : k.change
      ? `The creator likes "${k.parent!.title}" and wants this changed: "${k.change}".\nMake three versions of that change. Each keeps the design's general look (its idea, palette, type and layout) and changes what they asked, in its own way, using its skill's guidance for the details. Change nothing else they didn't ask for.`
      : `The creator picked "${k.parent!.title}" to continue from. Make three new designs based on it. Each keeps what makes it work (its idea, palette family and type voice) and takes it somewhere new through its own skill: a different layout idea, a bolder or calmer treatment, a sharper signature moment. They should feel like three siblings of "${k.parent!.title}", each clearly different from the others.`;

  const parts = [
    `# MESH Design step: round ${k.round} for "${k.title}"`,
    game,
    `The creator's look and feel, in their words: "${k.brief || "not given: infer it from the game and say what you chose in each design's notes"}"`,
    `## What to make\n${task}`,
    `## The screen
- The game mid-round on a phone, ${SCREEN.width} x ${SCREEN.height}: its most characteristic moment (a question with answers mid-guess, a grid partly filled, a guess just scored...). Show the game's name, the play area and the main controls, as a player would see them.
- Real-looking content from this game: real team and player names and plausible numbers. It's a picture of the game, not the game: no MESH kit or data calls; a few lines of inline JavaScript at most, for a tap or hover state.
- One complete HTML document: inline CSS; fonts from Google Fonts only (when a skill or theme names a font from elsewhere, use the nearest Google Fonts face); no outside images (draw with CSS and inline SVG). No real players' photos or likenesses, no league or team logos.
- Phone first: fills the width from 360 to 430 px with no sideways scrolling; buttons at least 44 px tall; reading text at least 16 px.
- Don't fall back on MESH's own look (white, Archivo, ink pill buttons) unless the creator asked for it.
- The creator's words win over any skill's taste. Every skill below says the same.
- Name each design in two or three plain words a friend would use ("Ticket stub", "Night game") and write one plain sentence on how it looks and why it fits this game. No design jargon: the creator isn't a designer.`,
    `## How
1. Call show_progress now (title "Designing 3 looks", one step per design) and again as each design is done.
2. For each design, read its skill's guidance below and follow it. Steps that run scripts or commands, open a browser, take screenshots, write files (PRODUCT.md, DESIGN.md, tokens.css), present choices or ask questions don't apply here: MESH Studio shows the creator the designs and collects their choice. Do the thinking those steps describe yourself and skip the rest.
3. Call show_designs once with all three (gameId, ${fresh ? "" : `basedOn "${k.parent!.id}", ${k.change ? "change, " : ""}`}${hand.length ? `theme (the Hallmark theme you built in), ` : ""}designs in this order: frontend-design, impeccable, hallmark). MESH Studio explains to the creator how choosing works.`,
  ];
  if (k.parent) parts.push(`## The design it's based on: "${k.parent.title}" (${credit(k.parent.skill)})\n${k.parent.notes}\n\n\`\`\`html\n${k.parent.html}\n\`\`\``);

  parts.push(`---\n## Design 1: ${credit("frontend-design")}\n\n${FRONTEND_DESIGN}`);
  parts.push(`---\n## Design 2: ${credit("impeccable")}\n\nMESH notes: this screen is in Impeccable's Experience mode (the player is inside the game). Its sub-commands and scripts don't run here; its principles, world-finding and craft floor below do.\n\n${IMPECCABLE}`);
  const hallmarkNotes = hand.length
    ? `MESH notes: Floor items 15 and 16 (the CSS stamp and sloplint) don't apply; item 12's "hero" is the top of this screen. In place of Hallmark's deal script, MESH dealt ${hand.length} themes for this round: ${hand.map((t) => `**${t.name}** (${t.genre}: ${t.material})`).join("; ")}. As Hallmark does, pick the one whose material can best carry the creator's words, build in it (palette, type, surfaces, controls: its rules, never its page layout, translated for a game screen), and pass its slug as theme to show_designs. The voice of each dealt theme's genre is below too.`
    : `MESH notes: Floor items 15 and 16 (the CSS stamp and sloplint) don't apply; item 12's "hero" is the top of this screen. This round builds on "${k.parent!.title}"${k.parent!.theme ? ` (made in Hallmark's ${k.parent!.theme} theme)` : ""}: keep its world and hold it to Hallmark's Floor and craft below.`;
  const dealt = hand.map((t, i) => `## Dealt theme ${i + 1} of ${hand.length}: ${t.name} (slug "${t.slug}", genre ${t.genre})\n\n${t.text}`).join("\n\n");
  const genres = [...new Set(hand.length ? hand.map((t) => t.genre) : ["playful"])].map((g) => HALLMARK_GENRES[g] ?? "").join("\n\n");
  parts.push(`---\n## Design 3: ${credit("hallmark")}\n\n${hallmarkNotes}\n\n${HALLMARK}\n\n${genres}${dealt ? `\n\n${dealt}` : ""}`);
  return { text: parts.join("\n\n"), themes: hand.map((t) => t.slug) };
}
