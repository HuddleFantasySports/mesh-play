import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeRows, releasedRows, reportData } from "./data-report.ts";

const daily = (from, n, extra = {}) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(`${from}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return { date: d.toISOString().slice(0, 10), question: `Q${i}`, ...extra };
  });

test("plain values become { value } rows", () => {
  assert.deepEqual(normalizeRows(["Tom Brady", 12, { name: "x" }]), [{ value: "Tom Brady" }, { value: 12 }, { name: "x" }]);
});

test("reports fields with how full they are", () => {
  const r = reportData([{ name: "A", team: "GB" }, { name: "B" }], { release: "all", today: "2026-12-16" });
  assert.equal(r.rows, 2);
  assert.deepEqual(r.fields.map((f) => [f.name, f.filled, f.type]), [["name", 2, "text"], ["team", 1, "text"]]);
  assert.equal(r.keyField, null);
  assert.deepEqual(r.issues, []);
});

test("daily data: coverage, days ahead, no issues when well stocked", () => {
  const r = reportData(daily("2026-12-10", 30), { release: "daily", today: "2026-12-16" });
  assert.equal(r.keyField, "date");
  assert.deepEqual(r.days, { first: "2026-12-10", last: "2027-01-08", count: 30, gaps: [], aheadOfToday: 23 });
  assert.deepEqual(r.issues, []);
});

test("daily data: gaps, running out, and duplicates are flagged", () => {
  const rows = [...daily("2026-12-15", 2), ...daily("2026-12-19", 2), { date: "2026-12-15", question: "dup" }];
  const r = reportData(rows, { release: "daily", today: "2026-12-16" });
  assert.deepEqual(r.days.gaps, ["2026-12-17", "2026-12-18"]);
  assert.deepEqual(r.duplicateKeys, ["2026-12-15"]);
  const text = r.issues.map((i) => i.text).join(" | ");
  assert.match(text, /Missing 2 days/);
  assert.match(text, /run out on 2026-12-20/);
  assert.match(text, /more than one row/);
  assert.ok(r.issues.every((i) => i.level === "warn"));
});

test("daily data with bad dates or missing dates fails", () => {
  const r = reportData([{ date: "Dec 16" }, { question: "no date" }], { release: "daily", today: "2026-12-16" });
  assert.equal(r.issues.filter((i) => i.level === "fail").length, 2);
});

test("all-past daily data warns that players see nothing new", () => {
  const r = reportData(daily("2026-11-01", 3), { release: "daily", today: "2026-12-16" });
  assert.match(r.issues.map((i) => i.text).join(), /has passed/);
});

test("limits: empty and oversized rows fail", () => {
  assert.equal(reportData([], { release: "all", today: "2026-12-16" }).issues[0].level, "fail");
  const big = reportData([{ x: "y".repeat(21_000) }], { release: "all", today: "2026-12-16" });
  assert.match(big.issues.map((i) => i.text).join(), /Row 1 is over 20 KB/);
});

test("released rows stop at tomorrow for daily data, everything for the rest", () => {
  const rows = daily("2026-12-15", 5);
  assert.deepEqual(releasedRows(rows, "daily", "date", "2026-12-16").map((r) => r.date), ["2026-12-15", "2026-12-16", "2026-12-17"]);
  assert.equal(releasedRows(rows, "all", null, "2026-12-16").length, 5);
});
