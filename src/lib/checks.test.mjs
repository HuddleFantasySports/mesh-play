import { test } from "node:test";
import assert from "node:assert/strict";
import { checkGame, datasetsUsed, failures } from "./checks.ts";

const good = `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><script>
MESH.ready(); MESH.data.forDay("puzzles").then(()=>{}); MESH.history(); MESH.share("x"); MESH.finish({score:1,maxScore:1})</script></body></html>`;
const level = (checks, id) => checks.find((c) => c.id === id)?.level;

test("a complete daily game passes every check", () => {
  const checks = checkGame(good, { datasets: ["puzzles"], cadence: "daily" });
  assert.deepEqual(failures(checks), []);
  assert.equal(checks.filter((c) => c.level === "warn").length, 0);
});

test("finds the data sets a game reads", () => {
  assert.deepEqual(datasetsUsed(`MESH.data.get('answers'); MESH.data.forDay("puzzles"); MESH.data.get("answers")`), ["answers", "puzzles"]);
});

test("a game that reads a data set nobody saved fails", () => {
  const c = checkGame(good, { datasets: [] });
  assert.equal(level(c, "data"), "fail");
  assert.match(c.find((x) => x.id === "data").detail, /Missing data set: puzzles/);
});

test("forms, localStorage and unknown script hosts fail; they break inside MESH", () => {
  const c = checkGame(good + `<form></form><script>localStorage.x=1</script><script src="https://evil.example/x.js"></script>`, { datasets: ["puzzles"] });
  assert.equal(level(c, "forms"), "fail");
  assert.equal(level(c, "storage"), "fail");
  assert.equal(level(c, "scripts"), "fail");
});

test("the kit script tag and allowed CDNs are fine", () => {
  const c = checkGame(good + `<script src="https://mesh-play.vercel.app/kit/v1.js"></script><script src="https://cdn.jsdelivr.net/npm/x"></script>`, { datasets: ["puzzles"] });
  assert.equal(level(c, "scripts"), "pass");
});

test("missing ready/finish fail; missing share and viewport only warn", () => {
  const c = checkGame("<html><body><script>1</script></body></html>", { datasets: [] });
  assert.equal(level(c, "ready"), "fail");
  assert.equal(level(c, "finish"), "fail");
  assert.equal(level(c, "share"), "warn");
  assert.equal(level(c, "mobile"), "warn");
});

test("over 400 KB fails", () => {
  assert.equal(level(checkGame(good + "x".repeat(400_001), { datasets: ["puzzles"] }), "size"), "fail");
});

test("daily games without a daily pick or replay handling get suggestions", () => {
  const c = checkGame(`<html><body><script>MESH.ready();MESH.finish({});MESH.share("")</script></body></html>`, { datasets: [], cadence: "daily" });
  assert.equal(level(c, "daily"), "warn");
  assert.equal(level(c, "replay"), "warn");
});
