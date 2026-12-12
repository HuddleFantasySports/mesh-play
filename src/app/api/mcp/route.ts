import { requireMcpAuth } from "@better-auth/mcp";
import { auth } from "@/lib/auth";
import { MCP_URL } from "@/lib/env";
import { mcpHandlerFor } from "@/lib/mcp/server";

// Every MCP request must carry a MESH access token issued to the creator's AI app.
const handler = requireMcpAuth(
  auth,
  (request, claims) => {
    const userId = typeof claims.sub === "string" ? claims.sub : null;
    if (!userId) return Response.json({ error: "missing user" }, { status: 401 });
    return mcpHandlerFor(userId)(request);
  },
  { resource: MCP_URL },
);

export { handler as GET, handler as POST, handler as DELETE };
