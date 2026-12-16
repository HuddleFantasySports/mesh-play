import { kitScript } from "@/lib/frame";

// The kit as a standalone script, for anyone testing a game outside MESH.
export function GET() {
  return new Response(kitScript({ id: null, stage: "preview", version: null }), {
    headers: { "content-type": "text/javascript; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=300, s-maxage=3600" },
  });
}
