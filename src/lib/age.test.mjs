import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFrom, checkBirth, MIN_CREATOR_AGE, PAYOUT_AGE } from "./age.ts";

const now = new Date(Date.UTC(2026, 11, 18)); // December 18, 2026

test("age counts the birthday as passed only after the birth month", () => {
  assert.equal(ageFrom(2013, 11, now), 13, "born Nov 2013: 13");
  assert.equal(ageFrom(2013, 12, now), 12, "born Dec 2013: maybe not 13 yet, so 12");
  assert.equal(ageFrom(2008, 1, now), 18);
  assert.equal(ageFrom(2008, 12, now), 17);
});

test("birth dates must be real and in the past", () => {
  assert.deepEqual(checkBirth(2000, 5, now), { ok: true, age: 26 });
  assert.equal(checkBirth(2000, 0, now).ok, false);
  assert.equal(checkBirth(2000, 13, now).ok, false);
  assert.equal(checkBirth("", 5, now).ok, false);
  assert.equal(checkBirth(1800, 5, now).ok, false);
  assert.equal(checkBirth(2027, 1, now).ok, false);
  assert.deepEqual(checkBirth(2026, 12, now), { ok: true, age: -1 }, "this month is fine as a date, just young");
  assert.equal(checkBirth("2001", "7", now).ok, true, "form values arrive as strings");
});

test("the limits are 13 to create and 18 for payouts", () => {
  assert.equal(MIN_CREATOR_AGE, 13);
  assert.equal(PAYOUT_AGE, 18);
});
