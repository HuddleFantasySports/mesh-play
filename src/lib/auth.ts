import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { jwt } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { db, schema } from "./db";
import { APP_URL, AUTH_BASE_PATH, MCP_URL } from "./env";

/** What a suspended account is told wherever it tries to sign in or use MESH. */
export const SUSPENDED = "This MESH account is suspended. If you think this is a mistake, contact the MESH team.";

// MESH creator accounts + the OAuth server AI apps use when a creator connects MESH.
export const auth = betterAuth({
  baseURL: APP_URL,
  basePath: AUTH_BASE_PATH,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  socialProviders: process.env.GOOGLE_CLIENT_ID
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        },
      }
    : undefined,
  // A suspended account can't sign in, by any method: no session is created for it.
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const [b] = await db.select({ userId: schema.accountBans.userId }).from(schema.accountBans).where(eq(schema.accountBans.userId, session.userId));
          if (b) throw new APIError("FORBIDDEN", { message: SUSPENDED });
        },
      },
    },
  },
  plugins: [
    jwt(),
    mcp({
      loginPage: "/login",
      consentPage: "/consent",
      resource: MCP_URL,
      // Most AI apps today register themselves on the fly (2025-era clients).
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
    }),
    // Newer clients identify themselves with a metadata URL instead (MCP 2026-07-28).
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
  ],
});
