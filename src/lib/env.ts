// Public origin of the app. Set APP_URL in production (e.g. https://games.meshleagues.com).
// On Vercel previews it falls back to the deployment URL; locally to localhost.
export const APP_URL = (
  process.env.APP_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000")
).replace(/\/$/, "");

export const MCP_URL = `${APP_URL}/api/mcp`;
export const AUTH_BASE_PATH = "/api/auth";
export const AUTH_ISSUER = `${APP_URL}${AUTH_BASE_PATH}`;

// Limits that keep games small and the platform cheap to run.
export const LIMITS = {
  maxGameBytes: 400_000,
  maxDraftsPerUserPerDay: 30,
};
