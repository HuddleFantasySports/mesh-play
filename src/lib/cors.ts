// Public, cookie-free endpoints. Games run on an opaque sandbox origin and MESH Studio runs
// inside the AI app (e.g. *.claudemcpcontent.com), so these allow any origin.
export const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST, OPTIONS" };
export const preflight = () => new Response(null, { status: 204, headers: { ...CORS, "access-control-max-age": "86400" } });
export const json = (body: unknown, init: { status?: number; cache?: string } = {}) =>
  Response.json(body, { status: init.status ?? 200, headers: { ...CORS, "cache-control": init.cache ?? "no-store" } });
