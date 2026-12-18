import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTicket, countDecision, dayNear, FAIR_PLAY, issueTicket, playFlags } from "./fairplay.ts";

const SALT = "test-salt-test-salt-test-salt-1234";
const t0 = Date.UTC(2026, 11, 18, 12, 0, 0);

test("a ticket checks out for its game and player once the round has run a few seconds", () => {
  const tk = issueTicket("g1", "p_player01", t0, SALT);
  assert.deepEqual(checkTicket(tk, "g1", "p_player01", t0 + 20_000, SALT), { ok: true, issuedAt: t0 });
  assert.deepEqual(checkTicket(tk, "g1", "p_player01", t0 + 1_000, SALT), { ok: false, reason: "too_fast" });
  assert.equal(checkTicket(tk, "g2", "p_player01", t0 + 20_000, SALT).ok, false, "other game");
  assert.equal(checkTicket(tk, "g1", "p_player02", t0 + 20_000, SALT).ok, false, "other player");
  assert.equal(checkTicket(tk, "g1", "p_player01", t0 + FAIR_PLAY.ticketMaxAgeMs + 1, SALT).ok, false, "too old");
  assert.equal(checkTicket(tk, "g1", "p_player01", t0 + 20_000, SALT + "x").ok, false, "other secret");
});

test("tickets can't be forged or edited", () => {
  const tk = issueTicket("g1", "p_player01", t0, SALT);
  const parts = tk.split(".");
  const older = [parts[0], parts[1], (t0 - 3600_000).toString(36), parts[3], parts[4]].join(".");
  assert.deepEqual(checkTicket(older, "g1", "p_player01", t0 + 20_000, SALT), { ok: false, reason: "bad_ticket" });
  assert.equal(checkTicket("nonsense", "g1", "p_player01", t0, SALT).ok, false);
  assert.equal(checkTicket(tk + "x", "g1", "p_player01", t0 + 20_000, SALT).ok, false);
  assert.notEqual(issueTicket("g1", "p_player01", t0, SALT), tk, "each ticket is new");
});

const ok = { ok: true, issuedAt: t0 };
const base = { ticket: ok, isCreator: false, hasPlayer: true, dayOk: true, cadence: "daily", playerToday: 0, connectionToday: 0 };

test("a fair first play counts", () => {
  assert.deepEqual(countDecision(base), { counted: true });
});

test("plays without a good ticket don't count", () => {
  assert.deepEqual(countDecision({ ...base, ticket: null }), { counted: false, reason: "no_ticket" });
  assert.deepEqual(countDecision({ ...base, ticket: { ok: false, reason: "too_fast" } }), { counted: false, reason: "too_fast" });
});

test("creators' own plays don't count", () => {
  assert.deepEqual(countDecision({ ...base, isCreator: true }), { counted: false, reason: "creator" });
});

test("a daily game counts once per player per day; unlimited up to the cap", () => {
  assert.deepEqual(countDecision({ ...base, playerToday: 1 }), { counted: false, reason: "repeat" });
  assert.deepEqual(countDecision({ ...base, cadence: null, playerToday: 1 }), { counted: false, reason: "repeat" }, "no plan reads as daily");
  assert.deepEqual(countDecision({ ...base, cadence: "unlimited", playerToday: 9 }), { counted: true });
  assert.deepEqual(countDecision({ ...base, cadence: "unlimited", playerToday: 10 }), { counted: false, reason: "player_cap" });
});

test("a play dated far from today doesn't count", () => {
  assert.deepEqual(countDecision({ ...base, dayOk: false }), { counted: false, reason: "bad_day" });
  assert.equal(dayNear("2026-12-18", t0), true);
  assert.equal(dayNear("2026-12-17", t0), true);
  assert.equal(dayNear("2026-12-19", t0), true);
  assert.equal(dayNear("2026-12-20", t0), false);
  assert.equal(dayNear("2026-12-16", t0), false);
  assert.equal(dayNear(undefined, t0), false);
  assert.equal(dayNear("2026-13-45", t0), false);
});

test("one connection can only add so many counted plays a day", () => {
  assert.deepEqual(countDecision({ ...base, connectionToday: 29 }), { counted: true });
  assert.deepEqual(countDecision({ ...base, connectionToday: 30 }), { counted: false, reason: "connection_cap" });
});

const day = (d, plays, counted, topConnection = 1, connections = plays) => ({ day: d, plays, counted, connections, topConnection });

test("quiet games and normal days raise no flags", () => {
  assert.deepEqual(playFlags([]), []);
  assert.deepEqual(playFlags([day("2026-12-18", 40, 5, 40)]), [], "under 50 plays");
  assert.deepEqual(playFlags([day("2026-12-18", 300, 280, 10), day("2026-12-17", 280, 260), day("2026-12-16", 250, 240)]), []);
});

test("flags: most plays not counting, one connection, a sudden spike", () => {
  assert.deepEqual(playFlags([day("2026-12-18", 100, 30)]).map((f) => f.kind), ["uncounted"]);
  assert.deepEqual(playFlags([day("2026-12-18", 100, 90, 45)]).map((f) => f.kind), ["one_connection"]);
  const spike = playFlags([day("2026-12-18", 900, 800, 20), day("2026-12-17", 60, 50), day("2026-12-16", 55, 45)]);
  assert.deepEqual(spike.map((f) => f.kind), ["spike"]);
  assert.match(spike[0].detail, /800 counted plays, against 48 a day/);
});
