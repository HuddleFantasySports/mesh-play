import { createMcpHandler } from "mcp-handler";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { APP_URL } from "@/lib/env";
import { BUILD_GUIDE } from "./guide";
import { EXAMPLES } from "./examples";
import {
  createGame, getAccount, getGameSource, GameError, listGames, listVersions, planGame, publishGame, publishTarget, restoreVersion, unpublishGame, updateGame,
} from "@/lib/games";
import { getDataSet, questionsFor, saveData } from "@/lib/data";
import { setCoverArt, setCoverImage } from "@/lib/covers";
import { COVERS, PATTERNS } from "@/lib/cover";
import { statsFor } from "@/lib/plays";
import { searchPlayers, checkPlayer, roster } from "@/lib/sports/data";
import { accountLabel, AFTER_PUBLISH, publishConfirmation } from "./publish";
import { chooseDesign, designRound, getDesign, nextRoundInput, saveRound } from "@/lib/design/designs";
import { designKit } from "@/lib/design/kit";
import { DESIGN_LIMITS } from "@/lib/design/rules";
import { alreadySuggested, creatorSaid, gameDetail, openStudio, STUDIO_CSP, STUDIO_HTML, STUDIO_URI, studioPoll, studioResult, toStudio } from "./studio";
import { rowsFromText } from "@/lib/rows-text";
import { bankIssues, utcToday } from "@/lib/data";

const KIT_URL = `${APP_URL}/kit/v1.js`;
const guide = BUILD_GUIDE.replaceAll("__KIT_URL__", KIT_URL);

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const fail = (e: unknown) => ({
  isError: true,
  content: [{ type: "text" as const, text: e instanceof GameError ? e.message : "Something went wrong on MESH. Try again." }],
});
async function run<T>(fn: () => Promise<T>) {
  try { return text(await fn()); } catch (e) { if (!(e instanceof GameError)) console.error(e); return fail(e); }
}
/** Runs a tool whose result MESH Studio renders. */
async function studioRun(fn: () => Promise<{ content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown> }>) {
  try { return await fn(); } catch (e) { if (!(e instanceof GameError)) console.error(e); return fail(e); }
}

const SHORT = "It's in the MESH window. If there's something to tell the creator, use say; don't write it in your own chat.";
const AFTER_CHANGE = "Now say in one line what changed, and offer a next move or two as choices.";
const ui = { ui: { resourceUri: STUDIO_URI } };
const appOnly = { ui: { resourceUri: STUDIO_URI, visibility: ["app" as const] } };

const rowSchema = z.union([z.record(z.string(), z.unknown()), z.string(), z.number(), z.boolean()]);
const planSchema = z.object({
  pitch: z.string().min(10).max(400).describe("One or two sentences a player would read: what the game is and why it's fun"),
  howToPlay: z.array(z.string().max(160)).min(1).max(6).describe("Short steps, as the game will teach them"),
  cadence: z.enum(["daily", "unlimited"]).describe("daily: one shared puzzle per day; unlimited: play any time"),
  datasets: z.array(z.object({
    name: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/).describe('e.g. "puzzles", "answers", "regions"'),
    description: z.string().max(200).describe("What each row holds, e.g. one row per day: date, question, answers"),
  })).max(12).describe("The data the game reads. Facts live in data sets, not in the game's code."),
  locked: z.array(z.string().max(160)).max(10).describe("Everything the creator asked for, one per line, close to their words. The game keeps every one of these exactly. Leave out what you decided yourself"),
});

/** Builds the MCP handler for one signed-in creator. The connected AI does the thinking; MESH stores, checks, serves and tracks. */
export function mcpHandlerFor(userId: string) {
  const savedTo = async () => accountLabel(await getAccount(userId));

  return createMcpHandler(
    (server) => {
      registerAppResource(server, "MESH Studio", STUDIO_URI, { description: "Plan, build, test, publish and track MESH games." }, async () => ({
        // preferredDisplayMode: Claude opens MESH Studio in its side panel by itself (its own extension to MCP Apps).
        // Full screen needs a click, which MESH Studio's Full screen button gives.
        contents: [{ uri: STUDIO_URI, mimeType: RESOURCE_MIME_TYPE, text: STUDIO_HTML, _meta: { ui: { csp: STUDIO_CSP, prefersBorder: false, preferredDisplayMode: "fullscreen" } } }],
      }));

      server.registerPrompt(
        "new_game",
        { title: "Start a MESH game", description: "Start building a new sports game with MESH." },
        () => ({ messages: [{ role: "user" as const, content: { type: "text" as const, text: "I want to build a game with MESH." } }] }),
      );

      server.registerTool(
        "get_account",
        {
          title: "Which MESH account is connected",
          description: "The MESH account this connection is signed in to (name, email, how many games). Games are saved and published under this account.",
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        async () => run(() => getAccount(userId)),
      );

      server.registerTool(
        "get_build_guide",
        {
          title: "Read the MESH build guide",
          description: "Read this FIRST, before planning or writing any MESH game. Explains the creator flow, the game format, game data, the MESH Game Kit API, the rules and the quality checklist.",
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        async () => text(guide.replaceAll("__TODAY__", utcToday())),
      );

      server.registerTool(
        "get_example_game",
        {
          title: "Get an example game",
          description: `Returns a complete working MESH game to adapt. Available: ${Object.entries(EXAMPLES).map(([k, v]) => `${k} (${v.description})`).join("; ")}`,
          inputSchema: z.object({ name: z.enum(Object.keys(EXAMPLES) as [string, ...string[]]) }),
          annotations: { readOnlyHint: true },
        },
        async ({ name }) => text(EXAMPLES[name].html.replaceAll("__KIT_URL__", KIT_URL)),
      );

      server.registerTool(
        "lookup_players",
        {
          title: "Look up MESH sports data",
          description: "MESH's built-in player data. For now a small test sample (about 30 NFL and NBA players), so most players won't be found: put the facts a game needs in its own data sets instead.",
          inputSchema: z.object({
            search: z.string().optional().describe("Name or part of a name"),
            check: z.string().optional().describe("Exact player name to check against team/position"),
            team: z.string().optional(),
            position: z.string().optional(),
            league: z.enum(["NFL", "NBA", "MLB", "NHL"]).optional(),
          }),
          annotations: { readOnlyHint: true },
        },
        async ({ search, check, team, position, league }) => {
          if (check) return text(checkPlayer(check, team, position));
          if (team) return text({ players: roster(team, position) });
          return text({ players: searchPlayers(search ?? "", league) });
        },
      );

      server.registerTool(
        "plan_game",
        {
          title: "MESH · Game plan",
          description:
            "Save the game as a private draft once the idea is clear, and get its gameId: title, pitch, how it plays, what the creator asked for (locked) and the data it needs. " +
            "The creator sees a short summary. It isn't an approval step: carry on and build. Pass gameId to revise an existing game.",
          inputSchema: z.object({
            gameId: z.string().optional(),
            title: z.string().min(2).max(60),
            description: z.string().max(200).describe("One line shown in the MESH feed and link previews"),
            plan: planSchema,
            cover: z.object({ pattern: z.enum(PATTERNS), palette: z.number().int().min(0).max(COVERS.length - 1) }).optional()
              .describe(`A starting cover the creator can change in the MESH window. pattern: ${PATTERNS.join(", ")}. palette 0-${COVERS.length - 1}: ${COVERS.map((c, i) => `${i} ${c[0]}`).join(", ")}`),
          }),
                  },
        async (input) =>
          studioRun(async () => {
            const { cover, ...plan } = input;
            const g = await planGame(userId, plan);
            if (cover) await setCoverArt(userId, g.id, cover);
            return toStudio(userId, `Draft saved for "${input.title}" (gameId ${g.id}). Don't wait for approval: gather and check the data, save_data, build, review it as the three friends, then create_game with this gameId. Keep exactly: ${plan.plan.locked.join("; ") || "(nothing specific asked for)"}.`, {
              view: "plan",
              game: await gameDetail(userId, g.id),
            });
          }),
      );

      server.registerTool(
        "get_design_kit",
        {
          title: "MESH · Design guidance",
          description:
            "Only when the creator asks to see looks side by side, after they have played a first version: read this before drawing designs. Returns what to make (one phone screen of the game, three designs, one per design skill) " +
            "and the guidance of the three design skills MESH uses (Frontend Design by Anthropic, Impeccable by Paul Bakaus, Hallmark by Together AI). Also shows the creator that the designs are on their way. " +
            "brief: how the creator wants the game to look and feel, in their words. For a new round from one design, pass basedOn (its designId) and, if they asked for a change, change.",
          inputSchema: z.object({
            gameId: z.string(),
            brief: z.string().max(600).optional().describe("How the game should look and feel, in the creator's words. Saved with the game; leave out to keep the one they gave before"),
            basedOn: z.string().optional().describe("The designId to build the new round from (\"continue from this one\" or \"change this\")"),
            change: z.string().max(600).optional().describe("With basedOn: what the creator wants changed, in their words"),
          }),
          annotations: { readOnlyHint: true },
        },
        async ({ gameId, brief, basedOn, change }) =>
          studioRun(async () => {
            const r = await nextRoundInput(userId, gameId, { brief, basedOn });
            const kit = designKit({
              title: r.game.title, plan: r.game.plan ?? null, brief: r.brief, round: r.round, usedThemes: r.usedThemes,
              parent: r.parent ? { id: r.parent.id, title: r.parent.title, skill: r.parent.skill, notes: r.parent.notes, html: r.parent.html, theme: r.parent.theme } : null,
              change: r.parent ? change?.trim() || null : null,
            });
            const what = !r.parent ? "Designing 3 looks" : change ? `Changing ${r.parent.title}` : `3 more like ${r.parent.title}`;
            await toStudio(userId, "", {
              view: "progress",
              title: `${what} for ${r.game.title}`.slice(0, 60),
              steps: [
                { label: "Reading your look and feel", status: "done" },
                { label: "Frontend Design look", status: "doing" },
                { label: "Impeccable look", status: "todo" },
                { label: "Hallmark look", status: "todo" },
              ],
              estimateSeconds: 150,
            });
            return text(kit.text);
          }),
      );

      server.registerTool(
        "show_designs",
        {
          title: "MESH · Designs",
          description:
            "Show the creator a round of designs in the MESH window: three single-screen looks for their game, one per design skill, from the guidance get_design_kit gave you. " +
            "They appear side by side in the chat, and the creator can go with one, ask for more like it, or say what to change. Their choice arrives as their next message. " +
            `Each html is one complete self-contained HTML document under ${DESIGN_LIMITS.maxHtmlBytes / 1000} KB: inline CSS, Google Fonts only, no outside images.`,
          inputSchema: z.object({
            gameId: z.string(),
            basedOn: z.string().optional().describe("The designId this round was made from, if any"),
            change: z.string().max(600).optional().describe("With basedOn: the change the creator asked for"),
            theme: z.string().max(40).optional().describe("The Hallmark theme get_design_kit dealt, if any"),
            designs: z.array(z.object({
              skill: z.enum(["frontend-design", "impeccable", "hallmark"]),
              title: z.string().min(2).max(40).describe('Two or three plain words, e.g. "Ticket stub"'),
              notes: z.string().min(10).max(240).describe("One plain sentence: how it looks and why it fits this game"),
              html: z.string().min(50).max(DESIGN_LIMITS.maxHtmlBytes),
            })).min(1).max(3),
          }),
        },
        async (input) =>
          studioRun(async () => {
            const saved = await saveRound(userId, input);
            return toStudio(
              userId,
              `Showing design round ${saved.round} in the MESH window: ${saved.ids.map((d) => `"${d.title}" (${d.skill}, designId ${d.id})`).join(", ")}. ${SHORT} ` +
                "Wait for the creator. They'll pick one (then get_design gives you its screen, and update_game rebuilds the game in it), ask for three more based on one, or ask for changes to one (call get_design_kit with basedOn, and change if any).",
              { view: "designs", game: await gameDetail(userId, input.gameId), round: await designRound(userId, input.gameId, saved.round) },
            );
          }),
      );

      server.registerTool(
        "get_design",
        {
          title: "Get a game's design",
          description: "The design the creator chose for a game (or another one by designId): its name, notes and screen HTML. Build the game to look like it: its palette, type, layout and feel, carried through every screen of the game.",
          inputSchema: z.object({ gameId: z.string(), designId: z.string().optional() }),
          annotations: { readOnlyHint: true },
        },
        async ({ gameId, designId }) => run(() => getDesign(userId, gameId, designId)),
      );

      server.registerTool(
        "save_data",
        {
          title: "MESH · Load game data",
          description:
            "Save rows into one of a game's data sets (daily puzzles, answer banks, map spots...). Rows are any JSON objects; every row of a set should have the same fields. " +
            'release "daily" means one row per day with a YYYY-MM-DD field (keyField, default "date"); players only receive each day\'s row once that day arrives. ' +
            'mode "replace" (default) makes a new version with exactly these rows; "append" adds them to the newest version; ' +
            '"update" is for small changes: it changes only the rows you send (matched by date, or by bank and name) and leaves the rest alone. ' +
            "Send at most 2,000 rows per call; for more, send several calls with the same batchId (they build up one version). " +
            "Each save is a draft version: players see it once the game is published. MESH checks every row and reports problems.",
          inputSchema: z.object({
            gameId: z.string(),
            name: z.string().describe('Data set name, lower case, e.g. "puzzles"'),
            rows: z.array(rowSchema).min(1).max(2000).optional().describe("The rows as JSON. Use this or text"),
            text: z.string().max(400_000).optional().describe('The rows as comma-separated lines, field names first: much shorter to write, so use it for answer lists. "|" separates several values, quotes hold a comma. E.g. "bank,name,points,aliases,era\\nneb-qb,Tommie Frazier,20,touchdown tommie,90s"'),
            mode: z.enum(["replace", "append", "update"]).optional(),
            remove: z.array(z.record(z.string(), z.unknown())).max(200).optional().describe('With mode "update": rows to drop, each named by fields that match it, e.g. [{ "bank": "neb-qb", "name": "Joe Dailey" }]'),
            release: z.enum(["all", "daily"]).optional(),
            keyField: z.string().max(40).optional().describe('Field that identifies a row; for daily data, the date field (default "date")'),
            description: z.string().max(200).optional(),
            batchId: z.string().max(40).optional(),
            totalRows: z.number().int().min(1).max(100000).optional().describe("With batchId: how many rows the whole batch will have, so the MESH window can show progress"),
            note: z.string().max(120).optional(),
          }),
                  },
        async (input) =>
          studioRun(async () => {
            const { totalRows, text, rows: given, ...rest } = input;
            if (given && text) throw new GameError("Send the rows as either rows or text, not both.");
            if (!given && !text && !(input.mode === "update" && input.remove?.length)) throw new GameError("Send the rows as either rows or text.");
            let rows = given;
            if (text) {
              try { rows = rowsFromText(text); } catch (e) { throw new GameError((e as Error).message); }
              if (rows.length > 2000) throw new GameError("Send up to 2,000 rows at a time, with the same batchId.");
            }
            const data = { ...rest, rows: rows ?? [] };
            const saved = await saveData(userId, data);
            const partial = !!(totalRows && input.batchId && saved.report.rows < totalRows);
            const warnings = [...saved.report.issues, ...(partial ? [] : await bankIssues(input.gameId))].map((i) => i.text);
            if (partial) {
              return toStudio(userId, `Saved ${saved.report.rows} of ${totalRows} rows of "${saved.name}" so far. Send the next batch with the same batchId.`, {
                view: "progress",
                title: `Loading ${saved.name}`,
                steps: [
                  { label: "Gathering rows", status: "done" },
                  { label: "Saving and checking rows", status: "doing", detail: `${saved.report.rows} / ${totalRows}` },
                ],
                estimateSeconds: null,
                rows: { done: saved.report.rows, total: totalRows },
              });
            }
            return toStudio(
              userId,
              `Saved "${saved.name}" version ${saved.version}${saved.updated ? ` (${saved.updated.changed} changed, ${saved.updated.added} added, ${saved.updated.removed} removed)` : ""}: ${saved.report.rows} rows${saved.report.days ? `, daily ${saved.report.days.first} to ${saved.report.days.last}` : ""}.` +
                (warnings.length ? ` MESH flagged: ${warnings.join(" ")}` : " No problems found.") + ` ${SHORT}`,
              { view: "data", game: await gameDetail(userId, input.gameId), saved },
            );
          }),
      );

      server.registerTool(
        "get_data",
        {
          title: "Read game data",
          description: "Read a page of one of a game's data sets (newest version), with MESH's data report: fields, row count, daily coverage and problems. Use it before editing data.",
          inputSchema: z.object({ gameId: z.string(), name: z.string(), offset: z.number().int().min(0).optional(), limit: z.number().int().min(1).max(200).optional() }),
          annotations: { readOnlyHint: true },
        },
        async ({ gameId, name, offset, limit }) => run(() => getDataSet(userId, gameId, name, { offset, limit })),
      );

      server.registerTool(
        "show_questions",
        {
          title: "MESH · Questions",
          description:
            "Show the creator a day's questions in the MESH window, with the answers each one takes, read from the game's saved data. They can page through the days and tap a question to change it. " +
            "Use it when they ask what's in the game, and after you change questions.",
          inputSchema: z.object({ gameId: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Which day, YYYY-MM-DD (default today)") }),
          annotations: { readOnlyHint: true },
        },
        async ({ gameId, date }) =>
          studioRun(async () => {
            const list = await questionsFor(userId, gameId, date);
            if (!list) return text("This game's data isn't a list of questions and answers, so MESH can't show it as one. Describe a few examples of what's in it with say instead.");
            return toStudio(userId, `Showing ${list.date ?? "the questions"} in the MESH window: ${list.items.map((q, i) => `${i + 1}. ${q.prompt} (${q.total} ${q.total === 1 ? "answer" : "answers"})`).join(" ")} Don't list them again.`, { view: "questionlist", game: await gameDetail(userId, gameId), list });
          }),
      );

      server.registerTool(
        "create_game",
        {
          title: "MESH · Build",
          description:
            "Save a first version of a game as a private draft, and put a playable test in the MESH window. Pass gameId from plan_game. Review the draft first and fix what you find (review). " +
            "html must be one complete self-contained HTML document that follows the build guide. MESH runs its build checks on every save.",
          inputSchema: z.object({
            gameId: z.string().optional().describe("The planned game's id from plan_game"),
            title: z.string().min(2).max(60),
            description: z.string().max(200).describe("One line shown in the MESH feed and link previews"),
            html: z.string().min(50),
            review: z.array(z.object({
              friend: z.enum(["superfan", "casual", "only opened it because you sent it"]),
              hit: z.string().min(5).max(300).describe("Where this friend would get bored, stuck or quit in your draft"),
              fixed: z.string().min(3).max(300).describe("What you changed in the html because of it"),
            })).length(3).describe("Your review of the draft before the creator sees it: read it through as each of the three friends would meet it, then fix what they'd hit. Only write what you really found and changed; if a friend is fine, say so. The creator doesn't see this."),
          }),
                  },
        async ({ review, ...input }) =>
          studioRun(async () => {
            void review; // Asking for it is the point: the AI has to do the review before it can save a first version.
            const saved = await createGame(userId, input);
            const advice = (saved.checks ?? []).filter((c) => c.level === "warn" && c.detail).map((c) => c.detail);
            return toStudio(
              userId,
              `Built "${saved.title}" version ${saved.version} (gameId ${saved.id}), saved to ${await savedTo()}. It's in the MESH window, ready to play.${advice.length ? ` Worth fixing (code with update_game, data with save_data): ${advice.join(" ")}` : ""} Now hand it over with one say: it's a first pass, the look is a starting point, what to notice, then two or three next moves only this game could have, as choices (not Look, Questions, Gameplay or Publish: the window has those). Then end your turn. Use update_game with edits for changes, and publish_game only when they say it's ready.`,
              { view: "game", game: await gameDetail(userId, saved.id), checks: saved.checks, saved: { version: saved.version } },
            );
          }),
      );

      server.registerTool(
        "update_game",
        {
          title: "MESH · Update",
          description:
            "Change a game's code, title or description. For most changes send edits: each finds an exact piece of the newest version and puts another in its place, so you only write what changes. " +
            "Send html (the full document) only when most of the game changes. Change only what the creator asked for. Saves as a draft: players keep the live version until the creator publishes again.",
          inputSchema: z.object({
            gameId: z.string(),
            edits: z.array(z.object({
              find: z.string().min(1).max(20_000).describe("Exact text from the current code, spaces and line breaks included. It has to fit one place only"),
              replace: z.string().max(100_000).describe("What goes there instead. Empty to remove it"),
              all: z.boolean().optional().describe("Change every place it appears, e.g. a colour"),
            })).min(1).max(40).optional().describe("The pieces to change, made in order. If one doesn't fit, nothing is saved"),
            html: z.string().min(50).optional().describe("The full document, instead of edits"),
            backTo: z.number().int().min(1).optional().describe("Go back to the code of this earlier version, when the creator doesn't like a change. On its own, without edits or html. The questions and answers stay as they are"),
            title: z.string().min(2).max(60).optional(),
            description: z.string().max(200).optional(),
            note: z.string().max(120).optional().describe("What changed, for version history"),
          }),
                  },
        async (input) =>
          studioRun(async () => {
            const { backTo, ...change } = input;
            if (backTo && (change.html || change.edits)) throw new GameError("Send backTo on its own, then make other changes after it.");
            const saved = backTo ? await restoreVersion(userId, input.gameId, backTo) : await updateGame(userId, change);
            const live = saved.status === "published" ? " Players still see the live version until the creator publishes again." : "";
            return toStudio(userId, `Saved "${saved.title}" version ${saved.version}.${live} It's in the MESH window. ${AFTER_CHANGE}`, {
              view: "game",
              game: await gameDetail(userId, saved.id),
              checks: saved.checks,
              saved: { version: saved.version },
            });
          }),
      );

      server.registerTool(
        "get_game",
        {
          title: "Get a game's current code",
          description: "Returns the current HTML and plan of one of the creator's games, to edit it.",
          inputSchema: z.object({ gameId: z.string() }),
          annotations: { readOnlyHint: true },
        },
        async ({ gameId }) => run(() => getGameSource(userId, gameId)),
      );

      server.registerTool(
        "list_my_games",
        {
          title: "List my games",
          description: "The creator's games with status, plays, unpublished changes and links (text). To show them in the MESH window, use open_studio.",
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        async () => run(() => listGames(userId)),
      );

      registerAppTool(
        server,
        "start_game",
        {
          title: "MESH · New game",
          description:
            "Call this FIRST, before anything else, whenever the user wants to make a game with MESH or just invokes MESH. " +
            "Opens the MESH window: one chat where the creator says what they want, plays the game and publishes it. " +
            "Pass idea only if they already described their game in the same message. Don't ask the question in the chat.",
          inputSchema: z.object({ idea: z.string().max(500).optional().describe("Their game idea, if they already said it") }),
          annotations: { readOnlyHint: true },
          _meta: ui,
        },
        async ({ idea }) =>
          studioRun(async () => {
            const games = (await listGames(userId)).filter((g) => g.status !== "removed").slice(0, 3);
            return openStudio(
              userId,
              idea
                ? "The MESH window is open with their idea in it. Read get_build_guide now and follow it. Reply to them with say, not in your own chat."
                : "The MESH window is open and asking how they want to start. Their answer arrives as their next message, so if you haven't read get_build_guide, read it first. Then end your turn with at most a few words, like \"In the MESH window.\"",
              { view: "start", idea: idea ?? null, games },
            );
          }),
      );

      server.registerTool(
        "show_progress",
        {
          title: "MESH · Progress",
          description:
            "Show the creator what you're working on in the MESH window while you do something that takes a while: gathering data, writing or changing a game. " +
            "Call it before the long step and again as steps finish. List the steps in order, each done, doing or todo. Cheap: no reply needed.",
          inputSchema: z.object({
            title: z.string().min(2).max(60).describe('e.g. "Building QB Guess"'),
            steps: z.array(z.object({
              label: z.string().min(2).max(60),
              status: z.enum(["done", "doing", "todo"]),
              detail: z.string().max(40).optional().describe('e.g. "60 days" or "2 of 3"'),
            })).min(1).max(6),
            estimateSeconds: z.number().int().min(5).max(900).optional().describe("Roughly how long is left, if you know"),
          }),
          annotations: { readOnlyHint: true },
        },
        async ({ title, steps, estimateSeconds }) =>
          studioRun(() => toStudio(userId, "Shown in the MESH window. Carry on.", { view: "progress", title, steps, estimateSeconds: estimateSeconds ?? null })),
      );

      server.registerTool(
        "say",
        {
          title: "MESH · Say",
          description:
            "Talk to the creator in the MESH window. Use this for everything you'd otherwise write in your own chat: reacting to their idea, answering a question, handing over the game. " +
            "One or two sentences, like a friend who's a sharp game designer: casual, specific, an opinion with a short reason. Plain text. " +
            "choices: up to four quick replies to tap, or ideas to pick from (label plus one line of detail). The one they tap arrives as their next message.",
          inputSchema: z.object({
            text: z.string().min(1).max(600),
            choices: z.array(z.object({ label: z.string().min(1).max(60), detail: z.string().max(160).optional() })).max(4).optional(),
          }),
          annotations: { readOnlyHint: true },
        },
        async ({ text: said, choices }) =>
          studioRun(() => toStudio(userId, `Shown in the MESH window. Don't repeat it in your own chat.${choices?.length ? " End your turn and wait for their pick." : " If you're waiting on them, end your turn."}`, { view: "say", text: said, choices: choices ?? [] })),
      );

      server.registerTool(
        "ask_creator",
        {
          title: "MESH · Questions and suggestions",
          description:
            "The one stop before building: up to two questions that change the game, and up to three suggestions, together in the MESH window. " +
            "suggestions: only for things that would make a friend quit. Each is a specific swap and a short reason, and the creator can turn each one off. MESH allows suggestions once per game. " +
            "Their answers arrive as their next message.",
          inputSchema: z.object({
            intro: z.string().max(240).optional().describe("One or two short lines above them, reacting to something specific in their idea"),
            suggestions: z.array(z.object({
              swap: z.string().min(3).max(90).describe('What you\'d do instead, e.g. "5 questions instead of 20"'),
              reason: z.string().min(3).max(120).describe('Why, in a few words, e.g. "so it moves faster"'),
            })).max(3).optional(),
            questions: z.array(z.object({
              id: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
              question: z.string().min(3).max(140),
              options: z.array(z.string().min(1).max(60)).min(2).max(4),
              other: z.boolean().default(true).describe("Also offer \"Something else\" with a text box"),
            })).max(2).optional(),
          }),
          annotations: { readOnlyHint: true },
        },
        async ({ intro, questions = [], suggestions = [] }) =>
          studioRun(async () => {
            if (!questions.length && !suggestions.length) throw new GameError("Nothing to ask. Use say to talk to the creator.");
            if (suggestions.length && (await alreadySuggested(userId))) throw new GameError("You already made suggestions for this game, and the creator decided. Build it their way, as well as you can, and don't bring those up again. You can still ask a question.");
            return toStudio(userId, "Shown in the MESH window. The creator's answers arrive as their next message. End your turn now, without repeating any of it in your own chat.", {
              view: "questions",
              intro: intro ?? null,
              questions: questions.map((q) => ({ ...q, other: q.other ?? true })),
              nudges: suggestions,
            });
          }),
      );

      registerAppTool(
        server,
        "open_studio",
        {
          title: "MESH",
          description: "Open a MESH window: the creator's games, or one game (gameId) to carry on with it. Only when the MESH window isn't open in this chat yet, or the creator asks to see their games: every other MESH step already shows in the open Studio window.",
          inputSchema: z.object({ gameId: z.string().optional() }),
          annotations: { readOnlyHint: true },
          _meta: { ...ui, "openai/ui": { entrypoints: [{ type: "global" }] } },
        },
        async ({ gameId }) =>
          studioRun(async () =>
            gameId
              ? openStudio(userId, `Opened this game in the MESH window. ${SHORT}`, { view: "game", game: await gameDetail(userId, gameId) })
              : openStudio(userId, `Opened the MESH window. ${SHORT}`, { view: "home", games: await listGames(userId) }),
          ),
      );

      server.registerTool(
        "get_game_stats",
        {
          title: "MESH · Stats",
          description: "A game's plays, players, returning players, average score, the last 14 days and how scores spread (public plays; the creator's test plays are counted apart).",
          inputSchema: z.object({ gameId: z.string() }),
          annotations: { readOnlyHint: true },
                  },
        async ({ gameId }) =>
          studioRun(async () => {
            const stats = await statsFor(userId, gameId);
            const d = stats.last90Days;
            return toStudio(userId, `${stats.title}: ${stats.allTimePlays} plays all time; last 90 days ${d.plays} plays by ${d.players} ${d.players === 1 ? "player" : "players"} (${d.returningPlayers} came back), average score ${d.averageScore ?? "n/a"}%.${stats.notCounted.length ? ` ${stats.notCounted.reduce((x, r) => x + r.plays, 0)} more plays didn't count (repeat plays, the creator's own, or automated).` : ""} ${SHORT}`, {
              view: "stats",
              game: await gameDetail(userId, gameId),
              stats,
            });
          }),
      );

      server.registerTool(
        "publish_game",
        {
          title: "MESH · Publish",
          description:
            "Make the game public at its play link, with the current code and the newest version of every data set. Only when the creator says to publish. " +
            "Two steps: call it first without confirmed; The MESH window shows the title, version, account and what changes, with a Go live button. " +
            "The first time, the creator has to tick a box there about the rights to names and images; only they can. After that, if they confirm in the chat instead, call it again with confirmed: true.",
          inputSchema: z.object({
            gameId: z.string(),
            confirmed: z.boolean().optional().describe("true only after the creator has seen the title, version and account and said yes"),
          }),
          annotations: { openWorldHint: true },
                  },
        async ({ gameId, confirmed }) =>
          studioRun(async () => {
            if (!confirmed) {
              const c = publishConfirmation(await publishTarget(userId, gameId), await getAccount(userId));
              return toStudio(userId, JSON.stringify({ ...c, next: `${c.next} In the MESH window they can press Go live themselves. ${SHORT}` }), { view: "publish", game: await gameDetail(userId, gameId), effect: c.effect });
            }
            const p = await publishGame(userId, gameId);
            return toStudio(userId, `"${p.title}" is live at ${p.play} under ${await savedTo()}. ${AFTER_PUBLISH} ${SHORT}`, { view: "published", game: await gameDetail(userId, gameId) });
          }),
      );

      server.registerTool(
        "unpublish_game",
        {
          title: "MESH · Unpublish",
          description: "Take a game off its public link and out of the MESH feed. Its code, data, versions and plays are kept, and it can be published again. Only when the creator asks.",
          inputSchema: z.object({ gameId: z.string() }),
          annotations: { destructiveHint: true },
                  },
        async ({ gameId }) =>
          studioRun(async () => {
            const g = await unpublishGame(userId, gameId);
            return toStudio(userId, `"${g.title}" is no longer public. ${SHORT}`, { view: "game", game: await gameDetail(userId, gameId) });
          }),
      );

      // MESH Studio's own actions: navigation, data uploads from files, restoring versions. Hidden from the AI.
      registerAppTool(
        server,
        "studio",
        {
          title: "MESH Studio action",
          description: "Used by MESH Studio itself.",
          inputSchema: z.object({
            action: z.enum(["poll", "said", "home", "open", "game", "questions", "stats", "versions", "restore", "upload", "publish", "cover", "designs", "choose"]),
            round: z.number().int().min(1).optional(),
            designId: z.string().max(40).optional(),
            pattern: z.enum(PATTERNS).optional(),
            palette: z.number().int().min(0).max(COVERS.length - 1).optional(),
            image: z.string().max(560_000).optional(),
            mime: z.string().max(20).optional(),
            windowId: z.string().max(64).optional(),
            since: z.number().int().min(0).optional(),
            text: z.string().max(4000).optional(),
            localId: z.string().max(40).optional(),
            suggestions: z.object({ taken: z.array(z.string().max(120)).max(3), declined: z.array(z.string().max(120)).max(3) }).optional(),
            rights: z.boolean().optional(),
            gameId: z.string().optional(),
            name: z.string().optional(),
            offset: z.number().int().min(0).optional(),
            version: z.number().int().min(1).optional(),
            rows: z.array(rowSchema).max(2000).optional(),
            mode: z.enum(["replace", "append"]).optional(),
            release: z.enum(["all", "daily"]).optional(),
            keyField: z.string().max(40).optional(),
            batchId: z.string().max(40).optional(),
            date: z.string().max(10).optional(),
            post: z.boolean().optional().describe("Also add the result to the conversation"),
          }),
          _meta: appOnly,
        },
        async (a) =>
          studioRun(async () => {
            if (a.action === "poll") {
              const r = await studioPoll(userId, a.windowId ?? "", a.since ?? 0);
              return { content: [{ type: "text" as const, text: r.status }], structuredContent: r as unknown as Record<string, unknown> };
            }
            if (a.action === "said") {
              const seq = await creatorSaid(userId, a.windowId ?? "", { text: a.text ?? "", localId: a.localId, suggestions: a.suggestions });
              return { content: [{ type: "text" as const, text: "Noted." }], structuredContent: { seq } };
            }
            if (a.action === "home") return studioResult(userId, "MESH Studio home.", { view: "home", games: await listGames(userId) });
            if (!a.gameId) throw new GameError("Pick a game first.");
            const gameId = a.gameId;
            switch (a.action) {
              case "game":
                return studioResult(userId, "Game opened.", { view: "game", game: await gameDetail(userId, gameId) });
              case "open": {
                // Carrying on with a game from "Your games": it joins the conversation, ready to play.
                const game = await gameDetail(userId, gameId);
                await toStudio(userId, "", game.built ? { view: "game", game } : { view: "plan", game });
                await toStudio(userId, "", { view: "say", text: game.built ? `Here's ${game.title}. What do you want to change?` : `We planned ${game.title} but never built it. Want to pick it back up?`, choices: game.built ? [] : [{ label: "Build it" }, { label: "Change the idea first" }] });
                return studioResult(userId, "Game opened.", { view: "game", game });
              }
              case "questions": {
                const list = await questionsFor(userId, gameId, a.date);
                const shown = { view: "questionlist" as const, game: await gameDetail(userId, gameId), list };
                if (a.post && list) await toStudio(userId, "", shown);
                return studioResult(userId, "Questions opened.", shown);
              }
              case "stats": {
                const shown = { view: "stats" as const, game: await gameDetail(userId, gameId), stats: await statsFor(userId, gameId) };
                if (a.post) await toStudio(userId, "", shown);
                return studioResult(userId, "Stats opened.", shown);
              }
              case "versions":
                return studioResult(userId, "Versions opened.", { view: "versions", game: await gameDetail(userId, gameId), versions: await listVersions(userId, gameId) });
              case "restore": {
                const saved = await restoreVersion(userId, gameId, a.version ?? 0);
                const shown = { view: "game" as const, game: await gameDetail(userId, gameId), checks: saved.checks, saved: { version: saved.version } };
                await toStudio(userId, "", shown);
                return studioResult(userId, `Restored as version ${saved.version}.`, shown);
              }
              case "designs":
                return studioResult(userId, "Designs opened.", { view: "designs", game: await gameDetail(userId, gameId), round: await designRound(userId, gameId, a.round) });
              case "choose": {
                const d = await chooseDesign(userId, gameId, a.designId ?? "");
                return studioResult(userId, `Chose "${d.title}".`, { view: "designs", game: await gameDetail(userId, gameId), round: await designRound(userId, gameId, d.round) });
              }
              case "cover": {
                if (a.image) await setCoverImage(userId, gameId, a.mime ?? "", a.image);
                else await setCoverArt(userId, gameId, { pattern: a.pattern ?? "field", palette: a.palette ?? 0 });
                return studioResult(userId, "Cover saved.", { view: "game", game: await gameDetail(userId, gameId) });
              }
              case "publish": {
                const p = await publishGame(userId, gameId, undefined, a.rights === true);
                const live = { view: "published" as const, game: await gameDetail(userId, gameId) };
                await toStudio(userId, "", live);
                return studioResult(userId, `"${p.title}" is live at ${p.play}.`, live);
              }
              case "upload": {
                const saved = await saveData(userId, { gameId, name: a.name ?? "", rows: a.rows ?? [], mode: a.mode, release: a.release, keyField: a.keyField, batchId: a.batchId, note: "uploaded in the MESH window" });
                const shown = { view: "data" as const, game: await gameDetail(userId, gameId), saved, uploaded: true };
                if (a.post) await toStudio(userId, "", shown);
                return studioResult(userId, `Uploaded ${saved.added} rows to "${saved.name}".`, shown);
              }
            }
          }),
      );
    },
    {
      serverInfo: { name: "MESH", version: "0.3.0" },
      instructions:
        "MESH turns sports game ideas into daily games people send to their group chats. " +
        "As soon as the user wants to make a game with MESH, or invokes MESH, call start_game before anything else, even before reading the guide. It opens the MESH window: one chat, with a text box, that the creator uses from start to finish. Then call get_build_guide and follow it. " +
        "The creator is looking at the MESH window, not at your chat. Say everything through say, ask everything through ask_creator, and keep your own chat empty or to a few words. Their replies in the window reach you as their messages. " +
        "Keep everything they asked for exactly as they asked. Get to a playable first version fast: no plan to approve and no design to pick first. Then refine the look, the questions and the gameplay with them in the chat, a small change at a time. " +
        "Never publish without the user's go-ahead.",
    },
  );
}
