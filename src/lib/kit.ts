// The MESH Game Kit (window.MESH). Inlined into every game by the play page and
// also served at /kit/v1.js. "__MESH_API__" is replaced with the app origin.
export const KIT_JS = `/* MESH Game Kit v1 (inlined into every game by the play page) — loaded by every game. Games run in a sandboxed frame, so
 * anything that needs the page around them (saving, sharing, scores) goes
 * through postMessage to the MESH play page; data comes from the MESH API. */
(function () {
  "use strict";
  var API = "__MESH_API__";
  // Which game this is and whether it's the public game or the creator's preview. Set by MESH when it serves the game.
  var GAME = __MESH_CONFIG__;
  var pending = {};
  var seq = 0;

  function send(type, payload) {
    window.parent.postMessage({ mesh: 1, type: type, payload: payload || {} }, "*");
  }
  function ask(type, payload, timeoutMs) {
    var id = "r" + ++seq;
    return new Promise(function (resolve) {
      pending[id] = resolve;
      window.parent.postMessage({ mesh: 1, type: type, id: id, payload: payload || {} }, "*");
      setTimeout(function () { if (pending[id]) { delete pending[id]; resolve(null); } }, timeoutMs || 4000);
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

  var dataCache = {};
  function dataSet(name) {
    if (!GAME.id) return Promise.reject(new Error("MESH data is only available when the game runs on MESH."));
    if (!dataCache[name]) {
      dataCache[name] = getJSON("/api/games/" + GAME.id + "/data/" + encodeURIComponent(name) + "?stage=" + GAME.stage + (GAME.data && GAME.data[name] ? "&v=" + GAME.data[name] : "") + (GAME.key ? "&key=" + encodeURIComponent(GAME.key) : "")).catch(function (e) {
        delete dataCache[name];
        throw e;
      });
    }
    return dataCache[name];
  }

  window.MESH = {
    version: 1,
    /** { id, stage: "live" | "preview", version } for the running game. */
    game: GAME,
    /** Call once the game is ready to play. */
    ready: function () { send("ready"); },
    /**
     * Call when a round ends. score/maxScore are numbers; summary is the share text body (emoji squares welcome);
     * detail is optional JSON about the round (answers, guesses), up to 4 KB. MESH stores every finished round.
     */
    finish: function (r) {
      r = r || {};
      var detail = r.detail === undefined ? undefined : r.detail;
      try { if (detail !== undefined && JSON.stringify(detail).length > 4000) detail = undefined; } catch (e) { detail = undefined; }
      send("finish", { score: Number(r.score) || 0, maxScore: Number(r.maxScore) || 0, summary: String(r.summary || "").slice(0, 280), detail: detail, day: r.day || today() });
    },
    /**
     * This player's record in this game: { played, best, average, streak: { current, best }, playedToday,
     * plays: [{ day, score, maxScore, summary, at }] } (newest first), or null if unavailable.
     */
    history: function () { return ask("history", {}, 8000); },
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
    /** The game's own data sets (saved by the creator with save_data). */
    data: {
      /** All rows of a data set: await MESH.data.get("answers") -> [{...}, ...]. Daily sets only include days up to today. */
      get: function (name) { return dataSet(String(name)).then(function (d) { return d.rows; }); },
      /** The row for one day (default today) of a daily data set, or null: await MESH.data.forDay("puzzles"). */
      forDay: function (name, day) {
        day = day || today();
        return dataSet(String(name)).then(function (d) {
          var key = d.keyField || "date";
          for (var i = 0; i < d.rows.length; i++) if (String(d.rows[i][key]) === day) return d.rows[i];
          return null;
        });
      },
    },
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
