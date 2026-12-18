import Link from "next/link";
import { REPORT_REASONS, type ReportReason } from "@/lib/moderation";

// Pieces the admin pages share.

export const reasonLabel = (r: string) => REPORT_REASONS[r as ReportReason]?.label ?? r;
export const isSevere = (r: string) => !!REPORT_REASONS[r as ReportReason]?.severe;

export function when(d: Date | string | null | undefined) {
  if (!d) return "";
  const t = new Date(d);
  const mins = Math.round((Date.now() - t.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: t.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

/** A reporter, without their address: a short piece of the salted hash, enough to see repeats. */
export const reporter = (ipHash: string) => `Reporter ${ipHash.slice(0, 6)}`;

const ACTIONS: Record<string, string> = {
  take_down: "Took down",
  take_down_ban: "Took down (ban)",
  auto_hide: "Hidden automatically",
  restore: "Restored",
  dismiss_reports: "Dismissed reports",
  remove_cover: "Removed cover image",
  allow_cover_uploads: "Allowed cover uploads",
  ban: "Banned creator",
  unban: "Unbanned creator",
  payout_hold: "Held payouts",
  payout_release: "Released payouts",
};
export const actionLabel = (a: string) => ACTIONS[a] ?? a;

/** What happened after a button, from ?done= or ?error=. */
export function Flash({ done, error }: { done?: string; error?: string }) {
  if (error) return <p role="alert" className="card !py-3 font-semibold text-red">{error}</p>;
  if (done) return <p role="status" className="card !py-3 font-semibold">{done}</p>;
  return null;
}

/** Signed in, but not an admin: how to become one, without saying anything about the admin pages themselves. */
export function NotAdmin({ id }: { id: string }) {
  return (
    <section className="card flex flex-col gap-3">
      <h1 className="d text-[32px]">Not an admin account</h1>
      <p className="text-ink2">Only MESH admins can use these pages. To make this account an admin, add its id to <code className="rounded bg-surf px-1.5 py-0.5 font-mono text-[13px]">ADMIN_USER_IDS</code> in the project&rsquo;s Vercel settings (comma separated), then redeploy.</p>
      <p className="flex flex-wrap items-center gap-2 text-[14px]">Your account id: <code className="select-all rounded bg-surf px-2 py-1 font-mono text-[13px]">{id}</code></p>
      <Link href="/" className="btn btn-white btn-sm self-start">Back to games</Link>
    </section>
  );
}

type Log = { id: string; action: string; reason: string; createdAt: Date; adminId: string; adminEmail: string | null; gameId: string | null; gameTitle: string | null; userId: string | null };

export function ActionLog({ rows, showGame = true }: { rows: Log[]; showGame?: boolean }) {
  if (!rows.length) return <p className="text-ink2">Nothing yet.</p>;
  return (
    <ol className="flex flex-col">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t border-line py-2.5 text-[14px] first:border-0">
          <b>{actionLabel(r.action)}</b>
          {showGame && r.gameId && <Link href={`/admin/games/${r.gameId}`} className="font-semibold">{r.gameTitle ?? r.gameId}</Link>}
          {showGame && !r.gameId && r.userId && <Link href={`/admin/creators/${r.userId}`} className="font-semibold">Creator</Link>}
          {r.reason && <span className="min-w-0 text-ink2">&ldquo;{r.reason}&rdquo;</span>}
          <span className="ml-auto text-[12.5px] text-ink2">{r.adminId === "system" ? "MESH" : r.adminEmail ?? r.adminId} · {when(r.createdAt)}</span>
        </li>
      ))}
    </ol>
  );
}

export const textArea = "field h-auto min-h-[72px] resize-y py-2.5 text-[15px]";
