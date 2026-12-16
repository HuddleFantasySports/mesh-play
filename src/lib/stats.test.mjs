import { test } from "node:test";
import assert from "node:assert/strict";
import { gameStats, playerHistory, streaks } from "./stats.ts";

const play = (day, score, maxScore = 3, playerId = "p1") => ({ day, score, maxScore, summary: `s ${day}`, createdAt: new Date(`${day}T12:00:00Z`), playerId });

test("streak counts back from today, or from yesterday if today isn't played yet", () => {
  assert.deepEqual(streaks(["2026-12-14", "2026-12-15", "2026-12-16"], "2026-12-16"), { current: 3, best: 3 });
  assert.deepEqual(streaks(["2026-12-14", "2026-12-15"], "2026-12-16"), { current: 2, best: 2 });
  assert.deepEqual(streaks(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-15"], "2026-12-17"), { current: 0, best: 3 });
  assert.deepEqual(streaks([], "2026-12-17"), { current: 0, best: 0 });
});

test("player history: best score, average, streak and today, newest first", () => {
  const h = playerHistory([play("2026-12-15", 1), play("2026-12-16", 3), play("2026-12-14", 0)], "2026-12-16");
  assert.equal(h.played, 3);
  assert.equal(h.best, 3);
  assert.equal(h.average, 44);
  assert.deepEqual(h.streak, { current: 3, best: 3 });
  assert.equal(h.playedToday, true);
  assert.deepEqual(h.plays.map((p) => p.day), ["2026-12-16", "2026-12-15", "2026-12-14"]);
});

test("game stats: players, returning players, 14 days and score spread", () => {
  const s = gameStats([play("2026-12-16", 3, 3, "a"), play("2026-12-15", 0, 3, "a"), play("2026-12-16", 2, 3, "b")], "2026-12-16");
  assert.equal(s.plays, 3);
  assert.equal(s.players, 2);
  assert.equal(s.returningPlayers, 1);
  assert.equal(s.days.length, 14);
  assert.deepEqual(s.today, { day: "2026-12-16", plays: 2, players: 2 });
  assert.deepEqual(s.scoreSpread, [1, 0, 0, 1, 1]);
  assert.equal(s.averageScore, 56);
});
