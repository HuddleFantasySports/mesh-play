import { test } from "node:test";
import assert from "node:assert/strict";
import { beatPercent, homeSections, pickLineup } from "./rank.ts";

const now = new Date("2026-12-16T15:00:00Z");
const daysAgo = (n) => new Date(now.getTime() - n * 864e5);
const g = (id, o = {}) => ({ id, slug: id, title: id, description: "", plays: 0, publishedAt: daysAgo(60), cadence: "daily", playersWeek: 0, playersToday: 0, ...o });

test("lineup: two most-played daily games, then the newest daily game", () => {
  const games = [g("a", { playersWeek: 50 }), g("b", { playersWeek: 90 }), g("c", { playersWeek: 10 }), g("new", { publishedAt: daysAgo(2) }), g("old", { playersWeek: 5 })];
  assert.deepEqual(pickLineup(games, now).map((x) => x.id), ["b", "a", "new"]);
});

test("lineup: without a new game, the third slot rotates day by day", () => {
  const games = [g("a", { playersWeek: 50 }), g("b", { playersWeek: 40 }), g("c", { playersWeek: 3 }), g("d", { playersWeek: 2 })];
  const today = pickLineup(games, now)[2].id;
  const tomorrow = pickLineup(games, new Date(now.getTime() + 864e5))[2].id;
  assert.notEqual(today, tomorrow);
  assert.deepEqual([today, tomorrow].sort(), ["c", "d"]);
});

test("lineup: ranks by players, not raw plays, and fills with unlimited games", () => {
  const games = [g("spam", { plays: 99999, playersWeek: 1 }), g("real", { plays: 50, playersWeek: 40 }), g("free", { cadence: "unlimited", playersWeek: 500 })];
  assert.deepEqual(pickLineup(games, now).map((x) => x.id), ["real", "spam", "free"]);
});

test("lineup: fewer than three games is fine", () => {
  assert.deepEqual(pickLineup([g("a", { cadence: null })], now).map((x) => x.id), ["a"]);
  assert.deepEqual(pickLineup([], now), []);
});

test("home sections: popular skips the lineup only when there are enough games", () => {
  const few = [g("a"), g("b"), g("c"), g("d")];
  assert.equal(homeSections(few, now).popular.length, 4);
  const many = Array.from({ length: 10 }, (_, i) => g("g" + i, { playersWeek: 100 - i }));
  const s = homeSections(many, now);
  assert.ok(s.popular.every((x) => !s.lineup.some((l) => l.id === x.id)));
});

test("home sections: new games not shown elsewhere, newest first", () => {
  const many = Array.from({ length: 16 }, (_, i) => g("g" + i, { playersWeek: 100 - i }));
  const s = homeSections([...many, g("n1", { publishedAt: daysAgo(3) }), g("n2", { publishedAt: daysAgo(1) }), g("n3", { publishedAt: daysAgo(30) })], now);
  assert.equal(s.lineup[2].id, "n2");
  assert.deepEqual(s.fresh.map((x) => x.id), ["n1"]);
});

test("beat percent", () => {
  assert.equal(beatPercent(0, 0), null);
  assert.equal(beatPercent(4, 3), 75);
  assert.equal(beatPercent(3, 0), 0);
});
