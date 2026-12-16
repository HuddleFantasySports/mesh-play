import { test } from "node:test";
import assert from "node:assert/strict";
import { planSave } from "./data-batch.ts";

const v = (over = {}) => ({ version: 3, batchId: "b1", recent: true, pinned: false, ...over });

test("a first save makes a fresh version", () => {
  assert.deepEqual(planSave(null, { mode: "replace" }), { kind: "new", start: "fresh" });
  assert.deepEqual(planSave(null, { mode: "append", batchId: "b1" }), { kind: "new", start: "fresh" });
});

test("replace makes a fresh version, append keeps the old rows", () => {
  assert.deepEqual(planSave(v(), { mode: "replace" }), { kind: "new", start: "fresh" });
  assert.deepEqual(planSave(v(), { mode: "append" }), { kind: "new", start: "keep" });
});

test("the next batch of an open upload adds to its version", () => {
  assert.deepEqual(planSave(v(), { mode: "replace", batchId: "b1" }), { kind: "add" });
});

test("a different batch id starts a new upload", () => {
  assert.deepEqual(planSave(v(), { mode: "replace", batchId: "b2" }), { kind: "new", start: "fresh" });
});

test("a late batch is refused instead of replacing the earlier batches", () => {
  const plan = planSave(v({ recent: false }), { mode: "replace", batchId: "b1" });
  assert.equal(plan.kind, "error");
  assert.match(plan.message, /new batchId/);
});

test("the live version is never changed in place", () => {
  assert.deepEqual(planSave(v({ pinned: true }), { mode: "replace", batchId: "b1" }), { kind: "new", start: "keep" });
});
