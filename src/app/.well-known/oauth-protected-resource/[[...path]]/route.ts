import { metadataCorsOptionsRequestHandler, protectedResourceHandler } from "mcp-handler";
import { AUTH_ISSUER, MCP_URL } from "@/lib/env";

// RFC 9728: tells AI apps which login server issues tokens for the MCP endpoint.
const handler = protectedResourceHandler({ authServerUrls: [AUTH_ISSUER], resourceUrl: MCP_URL });
const options = metadataCorsOptionsRequestHandler();

export { handler as GET, options as OPTIONS };
