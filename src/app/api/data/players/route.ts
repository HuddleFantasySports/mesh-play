import { checkPlayer, roster, searchPlayers } from "@/lib/sports/data";

// Public read-only data for games. Games run on an opaque sandbox origin, so allow any origin.
const headers = {
  "access-control-allow-origin": "*",
  "cache-control": "public, s-maxage=300, stale-while-revalidate=3600",
};

export function GET(req: Request) {
  const u = new URL(req.url);
  const q = u.searchParams;
  if (q.get("check")) return Response.json(checkPlayer(q.get("check")!, q.get("team") ?? undefined, q.get("position") ?? undefined), { headers });
  if (q.get("team")) return Response.json({ players: roster(q.get("team")!, q.get("position") ?? undefined) }, { headers });
  return Response.json({ players: searchPlayers(q.get("q") ?? "", q.get("league") ?? undefined) }, { headers });
}

export function OPTIONS() {
  return new Response(null, { headers: { ...headers, "access-control-allow-methods": "GET", "access-control-allow-headers": "*" } });
}
