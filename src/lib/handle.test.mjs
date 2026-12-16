import { test } from "node:test";
import assert from "node:assert/strict";
import { checkHandle, cleanBio } from "./handle.ts";

test("handles: canonical form and the rules", () => {
  assert.deepEqual(checkHandle(" @Slant_Route "), { handle: "slant_route" });
  assert.ok("error" in checkHandle("ab"));
  assert.ok("error" in checkHandle("a".repeat(21)));
  assert.ok("error" in checkHandle("no spaces"));
  assert.ok("error" in checkHandle("dots.not.ok"));
  assert.ok("error" in checkHandle("admin"));
  assert.ok("error" in checkHandle("MESH_official"));
  assert.ok("error" in checkHandle("studio"));
});

test("bio: one line, 160 characters", () => {
  assert.equal(cleanBio("  Packers\n\nfan  "), "Packers fan");
  assert.equal(cleanBio("x".repeat(300)).length, 160);
});
