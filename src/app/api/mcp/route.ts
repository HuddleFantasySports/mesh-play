import { requireMcpAuth } from "@better-auth/mcp";
import { auth, SUSPENDED } from "@/lib/auth";
import { isBanned } from "@/lib/admin";
import { hit } from "@/lib/ratelimit";
import { MCP_URL } from "@/lib/env";
import { mcpHandlerFor } from "@/lib/mcp/server";

// Every MCP request must carry a MESH access token issued to the creator's AI app.
const handler = requireMcpAuth(
  auth,
  async (request, claims) => {
    const userId = typeof claims.sub === "string" ? claims.sub : null;
    if (!userId) return Response.json({ error: "missing user" }, { status: 401 });
    // Access tokens can outlive a suspension, so check on every call.
    if (await isBanned(userId)) return Response.json({ error: "account_suspended", error_description: SUSPENDED }, { status: 403 });
    // A ceiling well above real use (MESH Studio polls every second or two), to stop runaway loops.
    const r = await hit("mcp", userId);
    if (!r.ok) return Response.json({ error: "rate_limited", error_description: r.message }, { status: 429, headers: { "retry-after": String(r.retryAfter) } });
    return mcpHandlerFor(userId)(request);
  },
  { resource: MCP_URL },
);

export { handler as GET, handler as POST, handler as DELETE };
