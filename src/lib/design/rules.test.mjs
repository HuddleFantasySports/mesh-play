import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDesignHtml, dealThemes, DESIGN_LIMITS, SKILLS, skillInfo } from "./rules.ts";

const T = (slug, genre, keywords) => ({ slug, name: slug, genre, keywords });
const themes = [T("sport", "editorial", ["team", "league", "scoreboard", "match"]), T("arcade", "playful", ["game", "retro", "pixel"]), T("dose", "modern-minimal", ["pharmacy"]), T("riso", "editorial", ["zine"])];
const fixed = () => 0;

test("deals three different themes, led by the ones matching the creator's words", () => {
  const hand = dealThemes(themes, "a retro pixel look", [], 3, fixed);
  assert.equal(hand.length, 3);
  assert.equal(new Set(hand.map((t) => t.slug)).size, 3);
  assert.ok(hand.some((t) => t.slug === "arcade"));
  assert.ok(dealThemes(themes, "like an old scoreboard at a league match", [], 3, fixed).some((t) => t.slug === "sport"));
});
test("never deals a theme the game already used while enough others remain", () => {
  for (let i = 0; i < 20; i++) assert.ok(!dealThemes(themes, "retro pixel", ["arcade"], 2, Math.random).some((t) => t.slug === "arcade"));
});
test("falls back to all themes once too few are fresh, and handles none", () => {
  assert.equal(dealThemes(themes, "x", themes.map((t) => t.slug), 3, fixed).length, 3);
  assert.deepEqual(dealThemes([], "x", [], 3, fixed), []);
});
test("with no match it leans playful", () => {
  assert.equal(dealThemes(themes, "zzz", [], 1, fixed)[0].genre, "playful");
});

const doc = (inner = "", head = "") => `<!doctype html><html><head>${head}</head><body>${inner}</body></html>`;
test("a plain design screen passes", () => {
  assert.deepEqual(checkDesignHtml(doc("<h1>Hi</h1>", '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">')), []);
  assert.deepEqual(checkDesignHtml(doc("", '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')), []);
  assert.equal(checkDesignHtml(doc("", '<link rel="stylesheet" href="https://fonts.gstatic.com.evil.example/x.css">')).length, 1);
  assert.deepEqual(checkDesignHtml(doc('<script src="https://cdn.jsdelivr.net/npm/x@1/x.js"></script><div style="background:url(data:image/png;base64,AA)"></div>')), []);
});
test("flags outside scripts, styles and images, fragments and big screens", () => {
  assert.equal(checkDesignHtml(doc('<script src="https://evil.example/x.js"></script>')).length, 1);
  assert.equal(checkDesignHtml(doc("", '<link rel="stylesheet" href="https://example.com/a.css">')).length, 1);
  assert.equal(checkDesignHtml(doc('<img src="https://example.com/a.png">')).length, 1);
  assert.equal(checkDesignHtml(doc('<div style="background:url(https://example.com/a.png)"></div>')).length, 1);
  assert.equal(checkDesignHtml("<div>just a fragment</div>").length, 1);
  assert.ok(checkDesignHtml(doc("x".repeat(DESIGN_LIMITS.maxHtmlBytes))).some((p) => p.includes("KB")));
});
test("three skills, each credited", () => {
  assert.deepEqual(SKILLS.map((s) => s.id), ["frontend-design", "impeccable", "hallmark"]);
  assert.equal(skillInfo("hallmark").by, "Together AI");
  assert.equal(skillInfo("nope").id, "frontend-design");
});
