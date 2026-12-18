import Link from "next/link";
import { notFound } from "next/navigation";
import { gameForReview, playIntegrity } from "@/lib/admin";
import { resolveCover } from "@/lib/cover";
import { reviewKey } from "@/lib/moderation-keys";
import { requireAdmin } from "@/lib/session";
import { Cover } from "../../../Cover";
import { GameFrame } from "../../../g/GameFrame";
import { StatusPill } from "../../../studio/StatusPill";
import { allowUploadsAction, dismissAction, holdPayoutsAction, releasePayoutsAction, removeCoverAction, restoreAction, takeDownAction } from "../../actions";
import { ActionLog, Flash, isSevere, NotAdmin, reasonLabel, reporter, textArea, when } from "../../ui";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; error?: string }> };

const QUICK = [
  "Sexual content",
  "Hateful or harassing content",
  "Shares someone's personal information",
  "Misleading players or a scam",
  "Uses someone else's work without permission",
];

export default async function ReviewGame({ params, searchParams }: Props) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const back = `/admin/games/${id}`;
  const { user, admin } = await requireAdmin(back);
  if (!admin) return <NotAdmin id={user.id} />;
  const [r, plays] = await Promise.all([gameForReview(id), playIntegrity(id)]);
  if (!r) notFound();
  const g = r.game;
  const key = reviewKey(g.id);
  const open = r.reports.filter((x) => x.status === "open");
  const closed = r.reports.filter((x) => x.status !== "open");
  const hasImage = !!resolveCover(g.id, g.cover).image;
  const version = g.publishedVersion ?? g.currentVersion;

  return (
    <>
      <Link href="/admin" className="self-start text-sm font-bold text-ink2 no-underline hover:text-ink">← Admin</Link>
      <Flash done={q.done} error={q.error} />
      <header className="flex flex-wrap items-center gap-4">
        <Cover id={g.id} title={g.title} cover={g.cover} previewKey={key} mini className="h-20 w-20 shrink-0 rounded-[16px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <StatusPill g={{ status: g.status, built: g.currentVersion > 0 }} />
            {r.banned && <span className="pill bg-[#ffe1de] text-[#8a1c14]">Creator banned</span>}
            {g.coverUploadsBlocked && <span className="pill">Cover uploads off</span>}
            {g.payoutHoldAt && <span className="pill bg-sun">Payouts on hold</span>}
          </span>
          <h1 className="d text-[clamp(30px,4.6vw,48px)]">{g.title}</h1>
          <span className="text-[14px] text-ink2">
            <Link href={`/admin/creators/${g.ownerId}`} className="font-semibold text-ink">{r.ownerHandle ? `@${r.ownerHandle}` : r.ownerEmail ?? "Creator"}</Link>
            {" · "}{g.plays.toLocaleString()} plays · made {when(g.createdAt)}
            {g.status === "published" && <> · <Link href={`/g/${g.slug}`} target="_blank">Open live page</Link></>}
          </span>
        </div>
      </header>

      {g.status === "removed" && (
        <section role="status" className="card flex flex-col gap-1 border-red/40">
          <b>{g.removedSource === "reports" ? "Hidden automatically by reports, waiting for review" : g.removedSource === "ban" ? "Taken down because the creator was banned" : "Taken down by an admin"} · {when(g.removedAt)}</b>
          <span className="text-ink2">The creator sees: &ldquo;{g.removedReason}&rdquo;</span>
          <span className="text-[13px] text-ink2">Restoring puts it back as {g.removedFrom === "published" ? "a live game" : "a draft"}.</span>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <section className="card flex flex-col gap-3" aria-label="Reports">
            <h2 className="d text-[22px]">Reports <span className="text-ink2">({open.length} open · {r.reports.length} total)</span></h2>
            {r.reports.length === 0 ? <p className="text-ink2">No one has reported this game.</p> : (
              <>
                {open.length > 0 && <ReportList reports={open} />}
                {closed.length > 0 && (
                  <details className="text-[14px]">
                    <summary className="cursor-pointer text-ink2">{closed.length} closed report{closed.length === 1 ? "" : "s"}</summary>
                    <div className="opacity-60"><ReportList reports={closed} /></div>
                  </details>
                )}
              </>
            )}
          </section>

          <section className="card flex flex-col gap-3" aria-label="Plays">
            <h2 className="d text-[22px]">Plays <span className="text-ink2">(last 8 days, UTC)</span></h2>
            {plays.flags.map((f) => <p key={f.kind} className="font-semibold text-[#8a1c14] dark:text-red">{f.detail}</p>)}
            {plays.days.length === 0 ? <p className="text-ink2">No live plays in the last 8 days.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-[14px] tabular-nums">
                  <thead><tr className="text-left text-[12.5px] text-ink2"><th className="py-1.5 font-semibold">Day</th><th className="font-semibold">Plays</th><th className="font-semibold">Counted</th><th className="font-semibold">Connections</th><th className="font-semibold">Busiest connection</th></tr></thead>
                  <tbody>
                    {plays.days.map((d) => (
                      <tr key={d.day} className="border-t border-line">
                        <td className="py-1.5">{d.day}</td><td>{d.plays.toLocaleString()}</td><td>{d.counted.toLocaleString()}</td><td>{d.connections.toLocaleString()}</td><td>{d.topConnection.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {plays.notCounted.length > 0 && (
              <div className="flex flex-col gap-1 text-[14px]">
                <b className="text-[13px] text-ink2">Didn&rsquo;t count</b>
                {plays.notCounted.map((n) => <span key={n.reason} className="flex justify-between gap-3"><span>{n.label}</span><b className="tabular-nums">{n.plays.toLocaleString()}</b></span>)}
              </div>
            )}
          </section>

          <section className="card flex flex-col gap-3" aria-label="Play it">
            <h2 className="d text-[22px]">Play it</h2>
            <p className="text-[13px] text-ink2">{version ? `${g.publishedVersion ? "The live version" : "The newest draft"} (v${version}), with the newest data. Your plays here don't count.` : "This game has no code yet."}</p>
            {version > 0 && (
              <div className="mx-auto flex h-[640px] w-full max-w-[430px] flex-col overflow-hidden rounded-[16px] border border-line bg-card">
                <GameFrame gameId={g.id} version={version} src={`/admin/games/${g.id}/frame`} title={g.title} shareUrl="" stage="preview" previewKey={key} />
              </div>
            )}
          </section>

          <section className="card flex flex-col gap-2" aria-label="History">
            <h2 className="d text-[22px]">History</h2>
            <ActionLog rows={r.actions} showGame={false} />
          </section>
        </div>

        <aside className="flex flex-col gap-4" aria-label="Actions">
          {g.status !== "removed" ? (
            <form action={takeDownAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Take it down</h2>
              <p className="text-[13px] text-ink2">It goes off its link, the home page, previews and its data, right away. The creator sees your reason and can&rsquo;t change or publish it until you restore it.</p>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Reason the creator sees
                <textarea name="reason" required minLength={4} maxLength={300} className={textArea} placeholder="e.g. Shares someone's personal information" />
              </label>
              <details className="text-[13px]">
                <summary className="cursor-pointer text-ink2">Common reasons</summary>
                <ul className="mt-2 flex flex-col gap-1 text-ink2">{QUICK.map((t) => <li key={t} className="select-all">{t}</li>)}</ul>
              </details>
              <button className="btn bg-red text-white">Take down</button>
            </form>
          ) : (
            <form action={restoreAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Restore it</h2>
              <p className="text-[13px] text-ink2">Puts it back as {g.removedFrom === "published" ? "a live game" : "a draft"} and closes its open reports. Only newer reports can hide it again.</p>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Note for the log (optional)
                <textarea name="note" maxLength={300} className={textArea} />
              </label>
              <button className="btn" disabled={!!r.banned}>{r.banned ? "Unban the creator first" : "Restore"}</button>
            </form>
          )}

          {open.length > 0 && g.status !== "removed" && (
            <form action={dismissAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Nothing wrong</h2>
              <p className="text-[13px] text-ink2">Closes its {open.length} open report{open.length === 1 ? "" : "s"} and marks it reviewed, so only newer reports can hide it.</p>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Note for the log (optional)
                <textarea name="note" maxLength={300} className={textArea} />
              </label>
              <button className="btn btn-white">Dismiss reports</button>
            </form>
          )}

          {hasImage && (
            <form action={removeCoverAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Remove cover image</h2>
              <p className="text-[13px] text-ink2">Deletes the uploaded image and turns off image uploads for this game. It goes back to drawn art.</p>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Reason, for the log
                <textarea name="reason" required minLength={4} maxLength={300} className={textArea} />
              </label>
              <button className="btn btn-white">Remove image</button>
            </form>
          )}

          {g.coverUploadsBlocked && (
            <form action={allowUploadsAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Cover uploads are off</h2>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <button className="btn btn-white">Turn uploads back on</button>
            </form>
          )}

          {g.payoutHoldAt ? (
            <form action={releasePayoutsAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Payouts on hold</h2>
              <p className="text-[14px]">&ldquo;{g.payoutHoldReason}&rdquo; · {when(g.payoutHoldAt)}</p>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Note for the log (optional)
                <textarea name="note" maxLength={300} className={textArea} />
              </label>
              <button className="btn btn-white">Release hold</button>
            </form>
          ) : (
            <form action={holdPayoutsAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Hold payouts</h2>
              <p className="text-[13px] text-ink2">The game stays up and plays keep counting, but nothing is paid for them until you release the hold.</p>
              <input type="hidden" name="gameId" value={g.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Reason, for the log
                <textarea name="reason" required minLength={4} maxLength={300} className={textArea} placeholder="e.g. Most plays from one connection" />
              </label>
              <button className="btn btn-white">Hold payouts</button>
            </form>
          )}

          <Link href={`/admin/creators/${g.ownerId}`} className="card flex items-center justify-between gap-3 !py-4 no-underline">
            <span><b>Creator</b><br /><span className="text-[14px] text-ink2">{r.ownerEmail}</span></span>
            <span className="btn btn-white btn-sm">Open</span>
          </Link>
        </aside>
      </div>
    </>
  );
}

type Report = { id: string; reason: string; details: string; ipHash: string; createdAt: Date; status: string };

function ReportList({ reports }: { reports: Report[] }) {
  return (
    <ol className="flex flex-col">
      {reports.map((x) => (
        <li key={x.id} className="flex flex-col gap-1 border-t border-line py-3 first:border-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className={`pill !h-6 text-[12px] ${isSevere(x.reason) ? "bg-[#ffe1de] text-[#8a1c14]" : ""}`}>{reasonLabel(x.reason)}</span>
            <span className="text-[13px] text-ink2">{reporter(x.ipHash)} · {when(x.createdAt)}{x.status !== "open" ? ` · ${x.status}` : ""}</span>
          </span>
          {x.details && <p className="whitespace-pre-wrap text-[15px]">{x.details}</p>}
        </li>
      ))}
    </ol>
  );
}
