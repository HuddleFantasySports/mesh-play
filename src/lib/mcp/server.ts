import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { APP_URL } from "@/lib/env";
import { BUILD_GUIDE } from "./guide";
import { EXAMPLES } from "./examples";
import { createGame, getGameSource, GameError, listGames, publishGame, updateGame } from "@/lib/games";
import { searchPlayers, checkPlayer, roster } from "@/lib/sports/data";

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

/** Builds the MCP handler for one signed-in creator. The connected AI does the thinking; these tools do the storing. */
export function mcpHandlerFor(userId: string) {
  return createMcpHandler(
    (server) => {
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
        async (input) => run(async () => ({ ...(await createGame(userId, input)), next: "Send the creator the preview link. Use update_game for changes and publish_game only when they say it's ready." })),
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
        async (input) => run(() => updateGame(userId, input)),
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
          description: "Make the game public at its play link and list it in the MESH feed. Only call when the creator explicitly says to publish.",
          inputSchema: z.object({ gameId: z.string() }),
        },
        async ({ gameId }) => run(async () => ({ ...(await publishGame(userId, gameId)), next: "Give the creator the play link to share." })),
      );
    },
    {
      serverInfo: { name: "MESH Games", version: "0.1.0" },
      instructions:
        "MESH turns sports game ideas into shareable browser games. When the user wants to make or change a game, call get_build_guide first, follow it, then use create_game / update_game. Never publish without the user's go-ahead.",
    },
  );
}
