import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEdits } from "./edits.ts";
import { mergeRows, rowKeys } from "./merge-rows.ts";
import { questionList } from "./question-list.ts";

test("edits change only what they name, and text with $ stays as written", () => {
  assert.equal(applyEdits("<b>red</b><i>red</i>", [{ find: "<b>red", replace: "<b>$& $1" }]), "<b>$& $1</b><i>red</i>");
  assert.equal(applyEdits("a b a", [{ find: "a", replace: "c", all: true }]), "c b c");
  assert.equal(applyEdits("one two", [{ find: "one", replace: "two2" }, { find: "two2 two", replace: "x" }]), "x");
  assert.equal(applyEdits("keep drop", [{ find: " drop", replace: "" }]), "keep");
});

test("an edit that's missing or fits twice saves nothing and says which", () => {
  assert.throws(() => applyEdits("a b a", [{ find: "b", replace: "c" }, { find: "a", replace: "c" }, { find: "zz", replace: "c" }]), /Edit 2 fits 2 places.*Edit 3 wasn't found/);
  assert.throws(() => applyEdits("a", [{ find: "", replace: "c" }]), /wasn't found/);
});

test("updating rows changes matches, adds new ones and drops removed ones", () => {
  const rows = [{ bank: "qb", name: "Frazier", points: 20, note: "x" }, { bank: "qb", name: "Lord", points: 70 }, { bank: "rb", name: "Lord", points: 5 }];
  const r = mergeRows(rows, [{ bank: "qb", name: "Lord", points: 60 }, { bank: "qb", name: "Dailey", points: 88 }], [{ bank: "qb", name: "Frazier" }], rowKeys(rows, "bank", "all"));
  assert.deepEqual(r.rows, [{ bank: "qb", name: "Lord", points: 60 }, { bank: "rb", name: "Lord", points: 5 }, { bank: "qb", name: "Dailey", points: 88 }]);
  assert.deepEqual([r.changed, r.added, r.removed], [1, 1, 1]);
  assert.deepEqual(rowKeys([{ date: "2027-01-01" }], null, "daily"), ["date"]);
  assert.throws(() => mergeRows(rows, [], [{ name: "Nobody" }], ["bank", "name"]), /No rows match/);
  assert.throws(() => mergeRows(rows, [{ name: "Lord" }], [], ["bank", "name"]), /needs bank and name/);
  assert.throws(() => mergeRows([{ x: 1 }], [{ x: 2 }], [], rowKeys([{ x: 1 }], null, "all")), /nothing to tell them apart/);
});

const daily = (rows) => ({ release: "daily", keyField: "date", rows });
test("a day's questions come with the answers the game takes, best known first", () => {
  const answers = { release: "all", keyField: null, rows: [{ bank: "qb", name: "Lord", points: 70, era: ["00s"] }, { bank: "qb", name: "Frazier", points: 20, era: ["90s"] }, { bank: "qb", name: "Dailey", points: 88, era: "00s" }] };
  const days = daily([
    { date: "2027-01-02", questions: [{ prompt: "2000s QB", bank: "qb", only: { era: "00s" } }, { prompt: "What year?", answer: 1994, unit: "year" }] },
    { date: "2027-01-01", questions: [{ prompt: "Any QB", bank: "qb" }] },
  ]);
  const one = questionList([answers, days], "2027-01-01");
  assert.deepEqual([one.date, one.previous, one.next, one.items[0].answers.map((a) => a.name)], ["2027-01-01", null, "2027-01-02", ["Frazier", "Lord", "Dailey"]]);
  const two = questionList([answers, days], "2027-01-02");
  assert.deepEqual([two.items[0].total, two.items[1].answers[0].name, two.previous], [2, "1994", "2027-01-01"]);
  assert.equal(questionList([answers, days], "2028-01-01").date, "2027-01-02");
});

test("one question a day, clue games and undated questions work too; other data doesn't pretend to be questions", () => {
  assert.equal(questionList([daily([{ date: "2027-01-01", question: "Who?", answer: "Clark", hint: "49ers" }])], "2027-01-01").items[0].clues[0], "49ers");
  assert.equal(questionList([daily([{ date: "2027-01-01", answer: "Clark", clues: ["a", "b"] }])], "2027-01-01").items[0].clues.length, 2);
  assert.equal(questionList([{ release: "all", keyField: null, rows: [{ prompt: "Who?", answer: "Clark" }] }], "2027-01-01").date, null);
  assert.equal(questionList([daily([{ date: "2027-01-01", games: [{ home: "KC" }] }])], "2027-01-01"), null);
  assert.equal(questionList([], "2027-01-01"), null);
});
