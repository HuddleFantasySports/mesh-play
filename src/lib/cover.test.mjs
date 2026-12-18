import { test } from "node:test";
import assert from "node:assert/strict";
import { COVERS, coverArtSvg, parseCover, PATTERNS, resolveCover } from "./cover.ts";
import { checkCoverImage } from "./cover-image.ts";

const fail = (m) => { throw new Error(m); };

test("a game without a cover keeps the same picked cover", () => {
  const a = resolveCover("abc123");
  assert.deepEqual(a, resolveCover("abc123", null));
  assert.equal(a.image, null);
  assert.ok(PATTERNS.includes(a.pattern));
});

test("a creator's cover wins, and bad stored covers are ignored", () => {
  const c = resolveCover("abc123", { kind: "art", pattern: "rink", palette: 3 });
  assert.equal(c.pattern, "rink");
  assert.equal(c.bg, COVERS[3][0]);
  assert.equal(resolveCover("x", { kind: "image", v: 7, palette: 1 }).image, 7);
  assert.equal(parseCover({ kind: "art", pattern: "<script>", palette: 1 }), null);
  assert.equal(parseCover({ kind: "image", v: -1 }), null);
  assert.equal(parseCover({ kind: "art", pattern: "grid", palette: 99 }).palette, 0);
});

test("cover art is markup for every pattern", () => {
  for (const p of PATTERNS) assert.match(coverArtSvg(p, "#fff", "#000"), /^<(rect|g|path|ellipse)/);
});

test("cover images must be real, small images", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
  assert.equal(checkCoverImage("image/jpeg", jpeg, fail).length, 7);
  assert.throws(() => checkCoverImage("image/png", jpeg, fail), /isn't the kind of image/);
  assert.throws(() => checkCoverImage("image/svg+xml", jpeg, fail), /WebP, JPEG or PNG/);
  assert.throws(() => checkCoverImage("image/jpeg", "not base64!", fail), /didn't come through/);
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(400_001)]).toString("base64");
  assert.throws(() => checkCoverImage("image/jpeg", big, fail), /too big/);
});
