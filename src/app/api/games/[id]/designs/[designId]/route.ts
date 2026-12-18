import { timingSafeEqual } from "node:crypto";
import { designForFrame } from "@/lib/design/designs";
import { clientIp, connectionHash, reviewKey } from "@/lib/moderation-keys";
import { CORS, preflight } from "@/lib/cors";
import { limitResponse } from "@/lib/ratelimit";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// One design screen from a game's Design step, for MESH Studio to show inside the AI app. Needs the
// game's preview key (?key=), like its draft. Sent as plain text with a sandbox policy, like a draft's
// source, so opening this address in a browser never runs it on MESH's own origin.
export async function GET(req: Request, { params }: { params: Promise<{ id: string; designId: string }> }) {
  const { id, designId } = await params;
  const limited = await limitResponse("readIp", connectionHash(clientIp(req.headers)), CORS);
  if (limited) return limited;
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const html = key ? await designForFrame(id, designId, same(key, reviewKey(id)) ? { review: true } : { previewKey: key }) : null;
  if (!html) return new Response("Design not found", { status: 404, headers: CORS });
  return new Response(html, {
    headers: {
      ...CORS,
      "content-type": "text/plain; charset=utf-8",
      "content-security-policy": "sandbox; default-src 'none'",
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=300",
    },
  });
}

export const OPTIONS = preflight;
