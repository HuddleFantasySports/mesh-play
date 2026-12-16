import { test } from "node:test";
import assert from "node:assert/strict";
import { batches, guessDaily, nameFromFile, parseFile } from "./parse.ts";

test("CSV with quotes, commas, blank lines and types", () => {
  const p = parseFile("Puzzles.csv", '﻿date,question,answer,points,zip\r\n2026-12-16,"Who threw ""the"" pass, then?",Montana,3,02134\r\n\r\n2026-12-17,Who?,Rice,,00501\n');
  assert.equal(p.format, "csv");
  assert.deepEqual(p.columns, ["date", "question", "answer", "points", "zip"]);
  assert.deepEqual(p.rows[0], { date: "2026-12-16", question: 'Who threw "the" pass, then?', answer: "Montana", points: 3, zip: "02134" });
  assert.equal(p.rows[1].points, null);
  assert.equal(guessDaily(p), "date");
});

test("TSV and JSON (a list, or an object holding one)", () => {
  assert.deepEqual(parseFile("a.tsv", "name\tteam\nRice\tSF").rows, [{ name: "Rice", team: "SF" }]);
  assert.deepEqual(parseFile("a.json", '[{"a":1},"x"]').rows, [{ a: 1 }, { value: "x" }]);
  assert.deepEqual(parseFile("a.json", '{"answers":[{"name":"Rice"}]}').rows, [{ name: "Rice" }]);
});

test("a CSV without data rows is refused", () => {
  assert.throws(() => parseFile("a.csv", "just,a,header"), /header row and at least one row/);
});

test("names and batches", () => {
  assert.equal(nameFromFile("Week 3 Puzzles.csv"), "week-3-puzzles");
  assert.equal(nameFromFile("2026.csv"), "data-2026");
  const rows = Array.from({ length: 2500 }, (_, i) => ({ i }));
  assert.deepEqual(batches(rows).map((b) => b.length), [1000, 1000, 500]);
  assert.equal(batches([{ x: "y".repeat(200_000) }, { x: "y".repeat(200_000) }]).length, 2);
});
