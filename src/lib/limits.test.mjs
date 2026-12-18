import { test } from "node:test";
import assert from "node:assert/strict";
import { RATE_LIMITS, retryAfter, windowEnd, windowKey } from "./limits.ts";

const at = Date.UTC(2026, 11, 18, 12, 7, 30); // 12:07:30

test("hits in the same window share a counter; the next window starts fresh", () => {
  const a = windowKey("signUp", "x", 3600, at);
  assert.equal(a, windowKey("signUp", "x", 3600, at + 50 * 60_000), "12:57 is the same hour");
  assert.notEqual(a, windowKey("signUp", "x", 3600, at + 53 * 60_000), "13:00:30 is the next hour");
  assert.notEqual(a, windowKey("signUp", "y", 3600, at), "different people");
  assert.notEqual(a, windowKey("signInIp", "x", 3600, at), "different rules");
});

test("retry-after is the time left in the window", () => {
  assert.equal(retryAfter(600, at), 150, "12:07:30 → 12:10:00");
  assert.equal(retryAfter(3600, at), 52 * 60 + 30);
  assert.equal(retryAfter(600, Date.UTC(2026, 0, 1, 0, 0, 0)), 600, "on the boundary a full window remains");
  assert.ok(retryAfter(600, at + 149_999) >= 1);
});

test("a counter can be dropped when its window ends", () => {
  assert.equal(windowEnd(600, at).toISOString(), "2026-12-18T12:10:00.000Z");
});

test("every rule has a positive limit, a window and a message to show", () => {
  for (const [name, r] of Object.entries(RATE_LIMITS)) {
    assert.ok(Number.isInteger(r.limit) && r.limit > 0, name);
    assert.ok(r.windowSec >= 60, name);
    assert.ok(r.message.length > 10 && !r.message.includes("429"), name);
  }
  // MESH Studio polls about every 1.5 s while a creator works: a busy 10 minutes must fit easily.
  assert.ok(RATE_LIMITS.mcp.limit >= 3 * (600 / 1.5));
});
