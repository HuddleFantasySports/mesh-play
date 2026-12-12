import { KIT_JS } from "@/lib/kit";
import { APP_URL } from "@/lib/env";

// The kit as a standalone script, for anyone testing a game outside MESH.
export function GET() {
  return new Response(KIT_JS.replace("__MESH_API__", APP_URL), {
    headers: { "content-type": "text/javascript; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=300, s-maxage=3600" },
  });
}
