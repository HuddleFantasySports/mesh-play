# MESH Play

Sports games anyone can build by describing them to their own AI. Creators connect
MESH to Claude (or any app that supports MCP), say what they want, and their AI builds
the game with MESH's tools. Players open a link and play in the browser, no account.

The creator's AI does the thinking, so MESH pays no AI tokens. MESH stores games,
serves them, checks facts against its sports data, and handles sharing and plays.

## How it fits together

| Piece | Where | What it does |
| --- | --- | --- |
| MCP server | `src/app/api/mcp`, `src/lib/mcp/` | Tools the creator's AI calls: plan, save data, build, update, publish, stats |
| MESH Studio | `src/studio/`, `src/lib/mcp/studio.ts` | The MCP App: the MESH screen that shows inside Claude for plan, data, build, test play, publish, stats and versions |
| Build guide | `src/lib/mcp/guide.ts` | The instructions every AI reads first. The main lever for game quality |
| Game Kit | `src/lib/kit.ts` | `window.MESH`, inlined into every game: game data, history, daily seed, save/load, finish, share |
| Game data | `src/lib/data.ts`, `src/lib/data-report.ts`, `/api/games/[id]/data/[name]` | Versioned data sets per game (answer banks, daily puzzles, map targets). Daily rows are served only once their day arrives |
| Build checks | `src/lib/checks.ts` | What MESH checks before saving a game; failures block the save |
| Plays | `src/lib/plays.ts`, `src/lib/stats.ts`, `/api/games/[id]/play`, `/me` | Every play, with an anonymous player id: player history and streaks, creator stats |
| Auth | `src/lib/auth.ts`, `/login`, `/consent` | MESH accounts and the OAuth flow AI apps use to connect (better-auth + MCP plugin) |
| Play pages | `/g/[slug]`, `/preview/[id]` | The page around a game: header, share, plays |
| Game frame | `src/lib/frame.ts` | Serves a game as a sandboxed document with its own opaque origin |
| Sports data | `src/lib/sports/data.ts`, `/api/data/players` | Placeholder sample data. Replace with the real player database |
| Database | `src/lib/db/` | Postgres via Drizzle: games, versions, plays, plus auth tables |

A game is one HTML file stored in Postgres (every version kept), plus any data sets it reads
(every version kept too). Publishing pins a code version and a version of each data set; edits
and new data stay drafts until the next publish. Previews always use the newest drafts, and
test plays (`stage = preview`) never count toward stats. The play page shows it in
an iframe whose response carries a CSP `sandbox`, so game code can't read MESH cookies or
pages and can only call the MESH data API.

### MESH Studio (the MCP App)

Hosts that support [MCP Apps](https://modelcontextprotocol.io/docs/extensions/apps) show MESH Studio in
the chat whenever a creator plans, loads data, builds, publishes or checks stats. It is plain
TypeScript in `src/studio/`, bundled by `scripts/build-studio.mjs` (runs before `dev`, `build` and
`typecheck`) into `src/lib/studio/bundle.generated.ts`, and served as the `ui://mesh/studio/<hash>`
resource. The card calls the app-only `studio` tool for its own actions and fetches game source,
data and plays from the API directly. Test plays run in a nested sandboxed frame inside the card.
Hosts without MCP Apps get the same tools with text results.

The window is one conversation. The creator types there, the AI answers through `say` and `ask_creator`,
and each message is kept in `studio_events`. Look, Questions, Gameplay and Publish sit above the message box
once there's a game, and each one starts in the chat. Only side jobs (your games, the cover, a file, older
versions) open a page over it. Small changes stay small: `update_game` takes `edits`, and `save_data` has mode
`update`.

### Puzzles running out

A daily game can hold up to six months of puzzles. `/api/cron/puzzles` runs once a day (`vercel.json`) and
emails creators at 14 days left, then daily for the last week. It needs `CRON_SECRET`, `RESEND_API_KEY` and
`MAIL_FROM`; without them nothing is sent. Once puzzles run out, the game comes off Home and Play until more
are published. The rules are in `src/lib/puzzles.ts`.

## Run it locally

1. `npm install`
2. Create a free Postgres database on [Neon](https://neon.tech) and copy its connection string.
3. `cp .env.example .env.local` and fill in `DATABASE_URL` and `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).
4. `npm run db:migrate` to create the tables.
5. `npm run dev` and open http://localhost:3000.

To try the MCP flow locally, point an MCP client at `http://localhost:3000/api/mcp`
(for example `npx @modelcontextprotocol/inspector`). Claude's connectors need a public
HTTPS URL, so test those on a Vercel deployment.

## Deploy (Vercel)

1. Import the repo in Vercel.
2. Set environment variables: `DATABASE_URL` (Neon pooled connection string), `BETTER_AUTH_SECRET`,
   and `APP_URL` + `BETTER_AUTH_URL` set to the production URL (e.g. `https://play.meshleagues.com`).
3. Deploy. The `vercel-build` script runs `drizzle-kit migrate` first, so tables are created and
   updated automatically on every deploy.
4. In Claude: Settings → Connectors → Add custom connector → `https://<your domain>/api/mcp`.

Schema changes: edit `src/lib/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`.

## Scripts

- `npm run dev` / `build` / `start`
- `npm run typecheck`, `npm run lint`, `npm test` (unit tests for checks, data reports, stats, file parsing)
- `npm run studio:build` (bundle MESH Studio; runs automatically before dev, build and typecheck)
- `npm run db:push` (sync schema), `db:generate` / `db:migrate` (migration files)
- `npm run auth:generate` (regenerate `src/lib/db/auth-schema.ts` after changing auth plugins)

## Next up

- Real player database behind `src/lib/sports/data.ts` (same function signatures).
- Share images (OG cards per game and per result).
- Leaderboards from the `plays` table (history and creator stats are done).
- Creator profiles and a game page in the feed with plays and remix.
- Ads on play pages; creator payouts.
- Moderation: report button, review queue, takedowns.
- More example games in `src/lib/mcp/examples.ts` (trivia, pick'em, rarity, grid).
