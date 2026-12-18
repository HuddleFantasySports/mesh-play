import Link from "next/link";
import { notFound } from "next/navigation";
import { gameForReview } from "@/lib/admin";
import { resolveCover } from "@/lib/cover";
import { reviewKey } from "@/lib/moderation-keys";
import { requireAdmin } from "@/lib/session";
import { Cover } from "../../../Cover";
import { GameFrame } from "../../../g/GameFrame";
import { StatusPill } from "../../../studio/StatusPill";
import { allowUploadsAction, dismissAction, removeCoverAction, restoreAction, takeDownAction } from "../../actions";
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
  const r = await gameForReview(id);
  if (!r) notFound();
  const g = r.game;
  const key = reviewKey(g.id);
  const open = r.reports.filter((x) => x.status === "open");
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
              <ol className="flex flex-col">
                {r.reports.map((x) => (
                  <li key={x.id} className={`flex flex-col gap-1 border-t border-line py-3 first:border-0 ${x.status === "open" ? "" : "opacity-60"}`}>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={`pill !h-6 text-[12px] ${isSevere(x.reason) ? "bg-[#ffe1de] text-[#8a1c14]" : ""}`}>{reasonLabel(x.reason)}</span>
                      <span className="text-[13px] text-ink2">{reporter(x.ipHash)} · {when(x.createdAt)}{x.status !== "open" ? ` · ${x.status}` : ""}</span>
                    </span>
                    {x.details && <p className="whitespace-pre-wrap text-[15px]">{x.details}</p>}
                  </li>
                ))}
              </ol>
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

          <Link href={`/admin/creators/${g.ownerId}`} className="card flex items-center justify-between gap-3 !py-4 no-underline">
            <span><b>Creator</b><br /><span className="text-[14px] text-ink2">{r.ownerEmail}</span></span>
            <span className="btn btn-white btn-sm">Open</span>
          </Link>
        </aside>
      </div>
    </>
  );
}
