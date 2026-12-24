import { test } from "node:test";
import assert from "node:assert/strict";
import { KIT_JS } from "./kit.ts";

// Run the kit the way a game does, with a stand-in for the browser.
const window = { parent: { postMessage() {} }, addEventListener() {} };
new Function("window", KIT_JS.replace("__MESH_API__", "").replace("__MESH_CONFIG__", "{}"))(window);
const { match, pool, scorecard } = window.MESH;
const rows = [
  { name: "Tommie Frazier", aliases: ["Touchdown Tommie"] }, { name: "Eric Crouch" }, { name: "Scott Frost" }, { name: "Ndamukong Suh" },
  { name: "Ahman Green" }, { name: "Roy Helu Jr." }, { name: "Mike Rozier" }, { name: "Alex Green" }, { name: "Ja'Marr Chase" }, { name: "Equanimeous St. Brown" }, { name: "Bo" }, { name: "José Ramírez" },
];
const name = (g) => match(g, rows).row?.name ?? null;

test("finds typed answers the way people type them", () => {
  for (const [typed, want] of [
    ["tommie frazier", "Tommie Frazier"], ["touchdown tommie", "Tommie Frazier"], ["frazier", "Tommie Frazier"], ["Fraizer", "Tommie Frazier"],
    ["Eric Crouch ", "Eric Crouch"], ["crouhc", "Eric Crouch"], ["ndamakong suh", "Ndamukong Suh"], ["roy helu", "Roy Helu Jr."], ["jamarr chase", "Ja'Marr Chase"],
    ["St Brown", "Equanimeous St. Brown"], ["jose ramirez", "José Ramírez"], ["bo", "Bo"],
  ]) assert.equal(name(typed), want, typed);
});
test("doesn't give points for someone else", () => {
  for (const g of ["", "Tom Brady", "eric", "frosty the snowman", "suhh", "b"]) assert.equal(name(g), null, g);
});
test("asks which one when a last name fits several", () => {
  assert.deepEqual(match("green", rows), { row: null, tied: ["Ahman Green", "Alex Green"] });
});
test("a question gets its own part of a list", () => {
  const all = [{ bank: "qb", name: "A", era: ["80s", "90s"] }, { bank: "qb", name: "B", era: "80s" }, { bank: "rb", name: "C", era: "90s" }];
  assert.deepEqual(pool({ bank: "qb", only: { era: "90s" } }, all).map((r) => r.name), ["A"]);
  assert.deepEqual(pool({ bank: "qb" }, all).map((r) => r.name), ["A", "B"]);
});
test("the scorecard has a square per question, the score and the game", () => {
  const [line, below] = scorecard({ title: "Husker Deep Cuts", score: 245, maxScore: 500, marks: [0.2, 0.5, 0.8, 1, 0] }).split("\n");
  assert.equal(line, "🟨🟩🟦🟪⬛ 245/500");
  assert.match(below, /^Husker Deep Cuts, [A-Z][a-z]{2} \d+$/);
  assert.ok([...line].length <= 16, "short enough for the share card");
});
test("keeps asking for a saved result until the page is listening", async () => {
  let asked = 0, hear;
  const w = { addEventListener: (_, fn) => { hear = fn; }, parent: { postMessage(m) { if (m.type === "load" && ++asked === 2) hear({ data: { mesh: 1, replyTo: m.id, payload: { score: 7 } } }); } } };
  new Function("window", KIT_JS.replace("__MESH_API__", "").replace("__MESH_CONFIG__", "{}"))(w);
  assert.deepEqual(await w.MESH.load("result"), { score: 7 });
  await new Promise((r) => setTimeout(r, 700));
  assert.equal(asked, 2);
});
