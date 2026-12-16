import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { APP_URL } from "@/lib/env";
import { BUILD_GUIDE } from "./guide";
import { EXAMPLES } from "./examples";
import { createGame, getAccount, getGameSource, GameError, listGames, publishGame, publishTarget, updateGame } from "@/lib/games";
import { searchPlayers, checkPlayer, roster } from "@/lib/sports/data";
import { accountLabel, AFTER_PUBLISH, publishConfirmation } from "./publish";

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

const OPENER = "What kind of game are you looking to build?";

/** Builds the MCP handler for one signed-in creator. The connected AI does the thinking; these tools do the storing. */
export function mcpHandlerFor(userId: string) {
  // Every save names the account, so a creator signed in to the wrong one notices before they publish.
  const savedTo = async () => accountLabel(await getAccount(userId));

  return createMcpHandler(
    (server) => {
      server.registerPrompt(
        "new_game",
        {
          title: "Start a MESH game",
          description: "Start building a new sports game with MESH.",
        },
        () => ({
          messages: [{ role: "user" as const, content: { type: "text" as const, text: "I want to build a game with MESH." } }],
        }),
      );

      server.registerTool(
        "get_account",
        {
          title: "Which MESH account is connected",
          description: "The MESH account this connection is signed in to (name, email, how many games). Games are saved and published under this account. Use it when the creator asks which account they're on, or before publishing if you haven't shown them yet.",
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        async () => run(() => getAccount(userId)),
      );

      server.registerTool(
        "get_build_guide",
        {
          title: "Read the MESH build guide",
          description: "Read this FIRST, before designing or writing any MESH game. Explains the game format, the MESH Game Kit API, the rules and the quality checklist.",
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        async () => text(guide),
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
          title: "Look up sports data",
          description: "Check facts while designing: search players by name, check whether a player fits a team and position, or list a team's players at a position. Games must use the same data at play time through MESH.players.",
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
        "create_game",
        {
          title: "Create a MESH game (draft)",
          description: "Save a new game as a private draft and get a preview link to send the creator. html must be one complete self-contained HTML document that follows the build guide.",
          inputSchema: z.object({
            title: z.string().min(2).max(60),
            description: z.string().max(200).describe("One line shown in the MESH feed and link previews"),
            html: z.string().min(50),
          }),
        },
        async (input) =>
          run(async () => ({
            ...(await createGame(userId, input)),
            savedTo: await savedTo(),
            next: "Send the creator the preview link and say which MESH account it's saved to (savedTo). Use update_game for changes and publish_game only when they say it's ready.",
          })),
      );

      server.registerTool(
        "update_game",
        {
          title: "Update a game",
          description: "Save a new version of a game the creator owns. Send the FULL HTML (not a diff) when changing the game. Title/description can be changed alone.",
          inputSchema: z.object({
            gameId: z.string(),
            html: z.string().min(50).optional(),
            title: z.string().min(2).max(60).optional(),
            description: z.string().max(200).optional(),
            note: z.string().max(120).optional().describe("What changed, for version history"),
          }),
        },
        async (input) =>
          run(async () => {
            const saved = await updateGame(userId, input);
            const next =
              saved.status === "published"
                ? "Saved as a new draft version. Players still see the live version until the creator says to publish again (publish_game)."
                : "Send the creator the preview link to try the new version.";
            return { ...saved, savedTo: await savedTo(), next };
          }),
      );

      server.registerTool(
        "get_game",
        {
          title: "Get a game's current source",
          description: "Returns the current HTML of one of the creator's games, to edit it.",
          inputSchema: z.object({ gameId: z.string() }),
          annotations: { readOnlyHint: true },
        },
        async ({ gameId }) => run(() => getGameSource(userId, gameId)),
      );

      server.registerTool(
        "list_my_games",
        {
          title: "List my games",
          description: "The creator's games with status, plays and links.",
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        async () => run(() => listGames(userId)),
      );

      server.registerTool(
        "publish_game",
        {
          title: "Publish a game",
          description:
            "Make the game public at its play link and list it in the MESH feed. Only when the creator says to publish. " +
            "Two steps: call it first without confirmed to get the title, version and account it will publish under; show those to the creator; " +
            "then call it again with confirmed: true once they say yes.",
          inputSchema: z.object({
            gameId: z.string(),
            confirmed: z.boolean().optional().describe("true only after the creator has seen the title, version and account and said yes"),
          }),
          annotations: { openWorldHint: true },
        },
        async ({ gameId, confirmed }) =>
          run(async () => {
            if (!confirmed) return publishConfirmation(await publishTarget(userId, gameId), await getAccount(userId));
            return { published: true, ...(await publishGame(userId, gameId)), account: await savedTo(), next: AFTER_PUBLISH };
          }),
      );
    },
    {
      serverInfo: { name: "MESH Games", version: "0.1.0" },
      instructions:
        "MESH turns sports game ideas into shareable browser games. When the user wants to make or change a game, call get_build_guide first, follow it, then use create_game / update_game. " +
        `If they want to make a game but haven't said what kind (for example "I want to build a game with MESH"), reply with just: "${OPENER}" ` +
        "Never publish without the user's go-ahead, and confirm the account first (publish_game explains how).",
    },
  );
}
