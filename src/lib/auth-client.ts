"use client";
import { createAuthClient } from "better-auth/react";
import { oauthProviderClient } from "@better-auth/oauth-provider/client";

// The OAuth client plugin carries the pending "connect your AI" request through
// sign-in, so after logging in the user lands back in the authorization flow.
export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [oauthProviderClient()],
});
