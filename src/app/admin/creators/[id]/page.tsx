import Link from "next/link";
import { notFound } from "next/navigation";
import { creatorForReview } from "@/lib/admin";
import { reviewKey } from "@/lib/moderation-keys";
import { requireAdmin } from "@/lib/session";
import { Cover } from "../../../Cover";
import { StatusPill } from "../../../studio/StatusPill";
import { banAction, unbanAction } from "../../actions";
import { ActionLog, Flash, NotAdmin, textArea, when } from "../../ui";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; error?: string }> };

export default async function ReviewCreator({ params, searchParams }: Props) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const back = `/admin/creators/${id}`;
  const { user, admin } = await requireAdmin(back);
  if (!admin) return <NotAdmin id={user.id} />;
  const c = await creatorForReview(id);
  if (!c) notFound();

  return (
    <>
      <Link href="/admin" className="self-start text-sm font-bold text-ink2 no-underline hover:text-ink">← Admin</Link>
      <Flash done={q.done} error={q.error} />
      <header className="flex flex-col gap-2">
        <span className="flex flex-wrap items-center gap-2">
          {c.ban && <span className="pill bg-[#ffe1de] text-[#8a1c14]">Banned {when(c.ban.createdAt)}</span>}
          {c.isAdmin && <span className="pill bg-ink text-onink">Admin</span>}
        </span>
        <h1 className="d text-[clamp(30px,4.6vw,48px)]">{c.handle ? `@${c.handle}` : c.name}</h1>
        <span className="text-[14px] text-ink2">{c.email} · joined {when(c.createdAt)} · id <code className="select-all font-mono text-[12.5px]">{c.id}</code>{c.handle && !c.ban && <> · <Link href={`/u/${c.handle}`} target="_blank">Public page</Link></>}</span>
        {c.bio && <p className="text-[15px]">{c.bio}</p>}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <section className="card flex flex-col gap-1" aria-label="Games">
            <h2 className="d text-[22px]">Games <span className="text-ink2">({c.games.length})</span></h2>
            {c.games.length === 0 ? <p className="text-ink2">No games.</p> : <div className="flex flex-col">{c.games.map((g) => (
              <Link key={g.id} href={`/admin/games/${g.id}`} className="flex items-center gap-3 border-t border-line py-2.5 no-underline first:border-0">
                <Cover id={g.id} title={g.title} cover={g.cover} previewKey={reviewKey(g.id)} mini className="h-10 w-10 shrink-0 rounded-[8px]" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate">{g.title}</b>
                  <span className="truncate text-[13px] text-ink2">{g.plays.toLocaleString()} plays{g.openReports > 0 ? ` · ${g.openReports} open report${g.openReports === 1 ? "" : "s"}` : ""}{g.removedReason ? ` · ${g.removedReason}` : ""}</span>
                </span>
                <StatusPill g={{ status: g.status, built: true }} />
              </Link>
            ))}</div>}
          </section>
          <section className="card flex flex-col gap-2" aria-label="History">
            <h2 className="d text-[22px]">History</h2>
            <ActionLog rows={c.actions} />
          </section>
        </div>

        <aside className="flex flex-col gap-4" aria-label="Actions">
          {c.ban ? (
            <form action={unbanAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Banned</h2>
              <p className="text-[14px]">&ldquo;{c.ban.reason}&rdquo;</p>
              <p className="text-[13px] text-ink2">Unbanning lets them sign in again and restores the games that came down with the ban. Games taken down on their own stay down.</p>
              <input type="hidden" name="userId" value={c.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Note for the log (optional)
                <textarea name="note" maxLength={300} className={textArea} />
              </label>
              <button className="btn">Unban</button>
            </form>
          ) : c.isAdmin ? (
            <section className="card text-[14px] text-ink2">This is an admin account. Remove it from ADMIN_USER_IDS before banning it.</section>
          ) : (
            <form action={banAction} className="card flex flex-col gap-3">
              <h2 className="d text-[22px]">Ban this creator</h2>
              <p className="text-[13px] text-ink2">Signs them out everywhere, disconnects their AI app from MESH, blocks signing in, and takes down {(() => { const n = c.games.filter((g) => g.status !== "removed").length; return n === 0 ? "no games (they have none up)" : n === 1 ? "their 1 game" : `all ${n} of their games`; })()}. Their games and data are kept, so unbanning puts them back.</p>
              <input type="hidden" name="userId" value={c.id} />
              <input type="hidden" name="back" value={back} />
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink2">
                Reason, for the log
                <textarea name="reason" required minLength={4} maxLength={300} className={textArea} />
              </label>
              <label className="flex items-center gap-2 text-[14px] font-semibold">
                <input type="checkbox" name="confirm" value="yes" required className="h-4 w-4 accent-[var(--color-red)]" />
                Ban {c.email}
              </label>
              <button className="btn bg-red text-white">Ban</button>
            </form>
          )}
        </aside>
      </div>
    </>
  );
}
