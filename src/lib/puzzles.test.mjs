import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, checkBanks, hasEnded, puzzlesEnd, puzzleState, warningDue } from "./puzzles.ts";
import { rowsFromText } from "./rows-text.ts";
import { takenName } from "./names.ts";
import { puzzleWarning } from "./puzzle-mail.ts";

const daily = (rows) => ({ release: "daily", keyField: "date", rows });
const bank = (name, points) => ({ release: "all", keyField: null, rows: points.map((p, i) => ({ bank: name, name: `Player ${i}`, points: p })) });

test("a game lasts until its first daily set runs out", () => {
  assert.equal(puzzlesEnd([daily([{ date: "2027-01-09" }, { date: "2027-01-02" }]), daily([{ date: "2027-01-05" }])]), "2027-01-05");
  assert.equal(puzzlesEnd([bank("a", [1])]), null);
});

test("a game ends only once its last day has passed everywhere", () => {
  assert.equal(hasEnded("2026-12-24", "2026-12-24"), false);
  assert.equal(hasEnded("2026-12-24", "2026-12-25"), false); // still Dec 24 in Hawaii
  assert.equal(hasEnded("2026-12-24", "2026-12-26"), true);
  assert.equal(hasEnded(null, "2026-12-26"), false);
  assert.deepEqual(puzzleState("2026-12-30", "2026-12-24"), { end: "2026-12-30", daysLeft: 6, ended: false });
});

test("warnings go at 14 days, then every day of the last week", () => {
  const end = "2027-01-31";
  const sent = [];
  for (let left = 20; left >= -2; left--) {
    const due = warningDue(end, addDays(end, -left), sent);
    if (due !== null) sent.push(due);
  }
  assert.deepEqual(sent, [14, 6, 5, 4, 3, 2, 1, 0]);
});

test("a game with fewer than 14 days gets its first warning late, and none goes twice", () => {
  assert.equal(warningDue("2027-01-10", "2027-01-01", []), 9);
  assert.equal(warningDue("2027-01-10", "2027-01-02", [9]), null);
  assert.equal(warningDue("2027-01-10", "2027-01-07", [9, 3]), null);
});

test("questions without an answer list can't go live", () => {
  const p = daily([{ date: "2027-01-01", questions: [{ prompt: "Name one", bank: "a" }, { prompt: "Name two", bank: "b" }] }]);
  const issues = checkBanks([p, bank("a", [20, 30, 45, 60, 70, 80, 90, 100])]);
  assert.deepEqual(issues.map((i) => i.level), ["fail"]);
  assert.match(issues[0].text, /\bb\b/);
});

test("flags short lists, ties, no easy answers and quick repeats", () => {
  const q = (b) => ({ prompt: `Name a ${b}`, bank: b });
  const p = daily([{ date: "2027-01-01", questions: [q("short"), q("flat"), q("hard")] }, { date: "2027-01-05", questions: [q("hard")] }]);
  const text = checkBanks([p, bank("short", [20, 50]), bank("flat", [20, 20, 20, 20, 20, 20, 20, 20]), bank("hard", [60, 70, 80, 85, 90, 95, 99, 100])]).map((i) => i.text).join("\n");
  for (const re of [/Too few answers in short/, /tie on flat/, /No obvious answers in hard/, /within a week: Name a hard/]) assert.match(text, re);
});

test("a question can use part of a list", () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ bank: "qb", name: `P${i}`, points: 20 + i * 4, era: i < 10 ? ["80s", "90s"] : "00s" }));
  const ask = (era) => checkBanks([daily([{ date: "2027-01-01", questions: [{ prompt: "Name one", bank: "qb", only: { era } }] }]), { release: "all", keyField: null, rows }]);
  assert.deepEqual(ask("90s"), []);
  assert.match(ask("70s")[0].text, /qb \(era: 70s\)/);
});

test("answers can be written as short text", () => {
  assert.deepEqual(rowsFromText('bank,name,points,aliases,era,note\n2004,"Griffin III, Robert",20,rg3|rgiii,10s|20s,Won it\n2004,Bo,55,,80s,'), [
    { bank: "2004", name: "Griffin III, Robert", points: 20, aliases: ["rg3", "rgiii"], era: ["10s", "20s"], note: "Won it" },
    { bank: "2004", name: "Bo", points: 55, aliases: [], era: "80s", note: "" },
  ]);
  assert.throws(() => rowsFromText('[{"a":1}]'), /Send JSON as rows/);
});

test("games that ask for one answer aren't checked for lists", () => {
  assert.deepEqual(checkBanks([daily([{ date: "2027-01-01", question: "?", answer: "x" }])]), []);
});

test("another game's exact name is taken, a different one isn't", () => {
  assert.equal(takenName("the WORDLE!"), "Wordle");
  assert.equal(takenName("Immaculate Grid"), "Immaculate Grid");
  assert.equal(takenName("Husker Wordle"), null);
});

test("the warning email says when, and can't be broken by a title", () => {
  const m = puzzleWarning({ title: "<b>Bo & Co", end: "2027-01-10", daysLeft: 1, link: "https://x/studio/1#puzzles" });
  assert.equal(m.subject, "<b>Bo & Co runs out of puzzles tomorrow");
  assert.match(m.html, /&lt;b&gt;Bo &amp; Co/);
  assert.match(puzzleWarning({ title: "Deep", end: "2027-01-10", daysLeft: 0, link: "x" }).subject, /last puzzle/);
});
