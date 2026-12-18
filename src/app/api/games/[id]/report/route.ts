import { z } from "zod";
import { REASON_KEYS, REPORT_LIMITS } from "@/lib/moderation";
import { clientIp, connectionHash } from "@/lib/moderation-keys";
import { PLAYER_ID } from "@/lib/plays";
import { fileReport, ReportError } from "@/lib/reports";

const body = z
  .object({
    reason: z.enum(REASON_KEYS),
    details: z.string().max(REPORT_LIMITS.detailsMax).optional(),
    playerId: z.string().regex(PLAYER_ID).optional(),
  })
  .refine((b) => b.reason !== "other" || (b.details ?? "").trim().length >= 4, { message: "Tell us a little about what's wrong." });

const no = (error: string, status: number) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

// Sent by the Report button on a game's page (same site only: no CORS, so other sites can't file reports).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return no("Reports can only be sent from MESH.", 403);
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return no(parsed.error.issues[0]?.message === "Tell us a little about what's wrong." ? "Tell us a little about what's wrong." : "Pick a reason for the report.", 400);
  try {
    const r = await fileReport(id, connectionHash(clientIp(req.headers)), parsed.data);
    return Response.json({ ok: true, repeat: r.repeat }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof ReportError) return no(e.message, e.status);
    console.error(e);
    return no("Something went wrong on our side. Try again in a moment.", 500);
  }
}
