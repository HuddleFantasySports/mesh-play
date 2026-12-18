import { test } from "node:test";
import assert from "node:assert/strict";
import { inferSport } from "./sport.ts";

test("reads the sport from a game's words", () => {
  assert.equal(inferSport("Five Clues", "Guess the NFL player from five clues"), "nfl");
  assert.equal(inferSport("Hoops Grid", "Name a player for each square"), "nba");
  assert.equal(inferSport("Ruth or Bonds", "Higher or lower on career home runs"), "mlb");
  assert.equal(inferSport("Puck Clues", "Guess the hockey player"), "nhl");
  assert.equal(inferSport("Bowl Season", "Guess the college football bowl game winner"), "college");
});

test("the title counts more than the description", () => {
  assert.equal(inferSport("NBA Draft Night", "Players who also played football in high school"), "nba");
});

test("unsure means other", () => {
  assert.equal(inferSport("Daily Trivia", "One question a day"), "other");
  assert.equal(inferSport("", null, undefined), "other");
});

test("whole words only", () => {
  assert.equal(inferSport("Second Guess", "A secret every day"), "other");
});
