// The MESH Game Kit (window.MESH). Inlined into every game by the play page and
// also served at /kit/v1.js. "__MESH_API__" is replaced with the app origin.
export const KIT_JS = `/* MESH Game Kit v1 (inlined into every game by the play page) — loaded by every game. Games run in a sandboxed frame, so
 * anything that needs the page around them (saving, sharing, scores) goes
 * through postMessage to the MESH play page; data comes from the MESH API. */
(function () {
  "use strict";
  var API = "__MESH_API__";
  var pending = {};
  var seq = 0;

  function send(type, payload) {
    window.parent.postMessage({ mesh: 1, type: type, payload: payload || {} }, "*");
  }
  function ask(type, payload) {
    var id = "r" + ++seq;
    return new Promise(function (resolve) {
      pending[id] = resolve;
      window.parent.postMessage({ mesh: 1, type: type, id: id, payload: payload || {} }, "*");
      setTimeout(function () { if (pending[id]) { delete pending[id]; resolve(null); } }, 4000);
    });
  }
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.mesh !== 1 || !d.replyTo || !pending[d.replyTo]) return;
    pending[d.replyTo](d.payload);
    delete pending[d.replyTo];
  });

  function getJSON(path) {
    return fetch(API + path).then(function (r) {
      if (!r.ok) throw new Error("MESH data request failed: " + r.status);
      return r.json();
    });
  }

  // Deterministic randomness so a daily game is the same for everyone.
  function seeded(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  window.MESH = {
    version: 1,
    /** Call once the game is ready to play. */
    ready: function () { send("ready"); },
    /** Call when a round ends. score/maxScore are numbers; summary is the share text body (emoji squares welcome). */
    finish: function (r) {
      r = r || {};
      send("finish", { score: Number(r.score) || 0, maxScore: Number(r.maxScore) || 0, summary: String(r.summary || "").slice(0, 280) });
    },
    /** Opens the share sheet (or copies) with this text plus the game link. */
    share: function (text) { send("share", { text: String(text || "").slice(0, 280) }); },
    /** Short vibration on phones that support it. */
    haptic: function (pattern) { send("haptic", { pattern: pattern || 15 }); },
    /** Per-player storage for this game (streaks, today's progress). Values must be JSON. */
    save: function (key, value) { return ask("save", { key: String(key), value: value }); },
    load: function (key) { return ask("load", { key: String(key) }); },
    /** Daily helpers: MESH.today() -> "2026-12-12"; MESH.random(seed) -> seeded Math.random. */
    today: today,
    random: function (seed) { return seeded(String(seed == null ? today() : seed)); },
    /** Sports data. Facts in games must come from here, never from memory. */
    players: {
      search: function (q, opts) {
        opts = opts || {};
        return getJSON("/api/data/players?q=" + encodeURIComponent(q) + (opts.league ? "&league=" + encodeURIComponent(opts.league) : ""));
      },
      check: function (name, opts) {
        opts = opts || {};
        return getJSON("/api/data/players?check=" + encodeURIComponent(name) + "&team=" + encodeURIComponent(opts.team || "") + "&position=" + encodeURIComponent(opts.position || ""));
      },
      roster: function (team, position) {
        return getJSON("/api/data/players?team=" + encodeURIComponent(team) + "&position=" + encodeURIComponent(position || ""));
      },
    },
  };
})();
`;
