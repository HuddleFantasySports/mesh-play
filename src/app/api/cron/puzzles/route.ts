import { sendPuzzleWarnings } from "@/lib/puzzle-alerts";

export const dynamic = "force-dynamic";

/** Runs once a day (vercel.json). Vercel sends CRON_SECRET with it; nobody else can start it. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed" }, { status: 401 });
  return Response.json(await sendPuzzleWarnings());
}
