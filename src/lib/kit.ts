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
      // A game can load before the page around it is listening, so keep asking until it answers.
      // Saving, loading and history can all be asked twice safely.
      function post() { window.parent.postMessage({ mesh: 1, type: type, id: id, payload: payload || {} }, "*"); }
      post();
      var again = setInterval(function () { if (pending[id]) post(); else clearInterval(again); }, 300);
      setTimeout(function () { clearInterval(again); if (pending[id]) { delete pending[id]; resolve(null); } }, timeoutMs || 10000);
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

  // Typed answers: forgiving about capitals, accents, punctuation, last names and small misspellings.
  function plain(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/\\b(jr|sr|ii|iii|iv)\\b\\.?/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\\s+/g, " ").trim(); }
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var older = null, prev = [], cur;
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      cur = [i];
      for (var k = 1; k <= b.length; k++) {
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
        if (older && i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) cur[k] = Math.min(cur[k], older[k - 2] + 1);
      }
      older = prev; prev = cur;
    }
    return prev[b.length];
  }
  /** The answers a question takes: its bank, narrowed by "only". */
  function pool(question, answers) {
    var only = (question && question.only) || {};
    return (answers || []).filter(function (r) {
      return r.bank === question.bank && Object.keys(only).every(function (k) { return [].concat(r[k]).map(String).indexOf(String(only[k])) >= 0; });
    });
  }
  function match(guess, rows) {
    var g = plain(guess), none = { row: null, tied: [] };
    if (!g) return none;
    var list = (rows || []).map(function (r) {
      var full = plain(r.name);
      return { row: r, full: full, last: full.split(" ").slice(1).join(" "), end: full.split(" ").pop(), aliases: [].concat(r.aliases || []).map(plain).filter(Boolean) };
    });
    var pick = function (test) {
      var hits = list.filter(test), seen = {}, names = [];
      hits.forEach(function (h) { if (!seen[h.full]) { seen[h.full] = 1; names.push(h.row.name); } });
      if (names.length === 1) return { row: hits[0].row, tied: [] };
      return names.length ? { row: null, tied: names } : null;
    };
    var tight = function (s) { return s.replace(/ /g, ""); };
    var exact = pick(function (x) { return tight(x.full) === tight(g); }) || pick(function (x) { return x.aliases.some(function (a) { return tight(a) === tight(g); }); }) || pick(function (x) { return x.last === g || (x.full !== x.end && x.end === g); });
    if (exact) return exact;
    var slack = function (s) { return s.length >= 8 ? 2 : s.length >= 5 ? 1 : 0; };
    var near = function (s) { var m = slack(s); return m > 0 && distance(g, s, m) <= m; };
    return pick(function (x) { return near(x.full) || x.aliases.some(near); }) || pick(function (x) { return x.full !== x.last && x.last && near(x.last); }) || none;
  }
  // The text a player sends to the group chat: a square per question, the score, the game and the day.
  function scorecard(r) {
    r = r || {};
    var squares = [].concat(r.marks || []).slice(0, 10).map(function (m) { m = Number(m) || 0; return m <= 0 ? "\u2B1B" : m < 0.34 ? "\u{1F7E8}" : m < 0.67 ? "\u{1F7E9}" : m < 0.9 ? "\u{1F7E6}" : "\u{1F7EA}"; }).join("");
    var score = (Number(r.score) || 0) + (r.maxScore ? "/" + r.maxScore : "");
    var d = new Date(), months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return (squares ? squares + " " : "") + score + "\\n" + (r.title ? r.title + ", " : "") + months[d.getMonth()] + " " + d.getDate();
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
    /** Finds a typed answer in rows of { name, aliases }: { row, tied }. tied lists the names when a last name fits several. */
    match: match,
    pool: pool,
    /** The share text for a round: scorecard({ title, score, maxScore, marks: [0..1 per question] }). */
    scorecard: scorecard,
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
