import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { metadataCorsOptionsRequestHandler } from "mcp-handler";
import { auth } from "@/lib/auth";

// RFC 8414: the login server's metadata, served at the root because the auth
// routes live under /api/auth.
const handler = oauthProviderAuthServerMetadata(auth);
const options = metadataCorsOptionsRequestHandler();

export { handler as GET, options as OPTIONS };
