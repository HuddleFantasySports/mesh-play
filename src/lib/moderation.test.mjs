import { test } from "node:test";
import assert from "node:assert/strict";
import { adminIds, REASON_KEYS, REPORT_LIMITS, REPORT_REASONS, shouldAutoHide, takenDownMessage, urgency } from "./moderation.ts";
import { clientIp, connectionHash, reviewKey } from "./moderation-keys.ts";

const SALT = "test-salt-test-salt-test-salt-1234";
const now = new Date("2026-12-18T12:00:00Z");
const ago = (h) => new Date(now.getTime() - h * 3600_000);
const rep = (ipHash, reason = "hate", h = 1, status = "open") => ({ ipHash, reason, createdAt: ago(h), status });

test("every reason has a label, and only sexual, hate and violence are severe", () => {
  assert.deepEqual(REASON_KEYS, Object.keys(REPORT_REASONS));
  for (const k of REASON_KEYS) assert.ok(REPORT_REASONS[k].label.length > 5);
  assert.deepEqual(REASON_KEYS.filter((k) => REPORT_REASONS[k].severe).sort(), ["hate", "sexual", "violence"]);
});

test("three different people reporting something severe hides a game", () => {
  assert.equal(shouldAutoHide([rep("a"), rep("b")], { now }), false);
  assert.equal(shouldAutoHide([rep("a"), rep("b"), rep("c", "sexual")], { now }), true);
});

test("one person reporting many times counts once", () => {
  assert.equal(shouldAutoHide([rep("a"), rep("a", "violence"), rep("a", "sexual"), rep("b")], { now }), false);
});

test("reports that aren't severe never hide a game on their own", () => {
  const many = ["a", "b", "c", "d", "e"].map((p) => rep(p, "broken"));
  assert.equal(shouldAutoHide(many, { now }), false);
  assert.equal(shouldAutoHide([...many, rep("f", "scam"), rep("g", "hate")], { now }), false);
});

test("old, closed or pre-review reports don't count", () => {
  assert.equal(shouldAutoHide([rep("a"), rep("b"), rep("c", "hate", 25)], { now }), false, "older than a day");
  assert.equal(shouldAutoHide([rep("a"), rep("b"), rep("c", "hate", 1, "dismissed")], { now }), false, "dismissed");
  assert.equal(shouldAutoHide([rep("a", "hate", 5), rep("b", "hate", 5), rep("c")], { now, reviewedAt: ago(2) }), false, "before the review");
  assert.equal(shouldAutoHide([rep("a"), rep("b"), rep("c")], { now, reviewedAt: ago(2) }), true, "after the review");
  assert.equal(REPORT_LIMITS.autoHideReporters, 3);
});

test("the queue puts severe reports first, then more people", () => {
  const severe = urgency([rep("a", "hate")]);
  const crowd = urgency([rep("a", "broken"), rep("b", "broken"), rep("c", "scam")]);
  assert.ok(severe > crowd);
  assert.equal(urgency([rep("a", "hate"), rep("a", "hate")]), 101, "one person, counted once");
  assert.equal(urgency([]), 0);
});

test("connection hashes are stable, salted, and don't contain the address", () => {
  const h = connectionHash("203.0.113.7", SALT);
  assert.equal(h, connectionHash(" 203.0.113.7 ", SALT));
  assert.notEqual(h, connectionHash("203.0.113.8", SALT));
  assert.notEqual(h, connectionHash("203.0.113.7", SALT + "x"));
  assert.match(h, /^[0-9a-f]{32}$/);
  assert.ok(!h.includes("203"));
});

test("the client address is the first forwarded one", () => {
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" })), "198.51.100.4");
  assert.equal(clientIp(new Headers({ "x-real-ip": "198.51.100.5" })), "198.51.100.5");
  assert.equal(clientIp(new Headers()), "unknown");
});

test("review keys are per game and depend on the secret", () => {
  const k = reviewKey("game1", SALT);
  assert.equal(k, reviewKey("game1", SALT));
  assert.notEqual(k, reviewKey("game2", SALT));
  assert.notEqual(k, reviewKey("game1", SALT + "x"));
  assert.equal(k.length, 40);
});

test("admins come from a comma-separated list of ids", () => {
  assert.deepEqual([...adminIds(" abc , def,,")], ["abc", "def"]);
  assert.equal(adminIds("").size, 0);
});

test("creators are told what was taken down and why", () => {
  assert.equal(
    takenDownMessage({ title: "Packers Pick", removedReason: "Shares someone's personal information." }),
    `MESH took "Packers Pick" down: Shares someone's personal information. It can't be changed or published while it's down. If you think this is a mistake, contact the MESH team.`,
  );
  assert.match(takenDownMessage({ title: "X", removedReason: null }), /^MESH took "X" down\. It can't/);
});
