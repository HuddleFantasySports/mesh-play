import Link from "next/link";
import { adminCounts, flaggedGames, recentActions, reportQueue, searchAdmin, takenDownGames } from "@/lib/admin";
import { reviewKey } from "@/lib/moderation-keys";
import { requireAdmin } from "@/lib/session";
import { Cover } from "../Cover";
import { StatusPill } from "../studio/StatusPill";
import { ActionLog, Flash, isSevere, NotAdmin, reasonLabel, when } from "./ui";

export const dynamic = "force-dynamic";

const TABS = [
  ["reports", "Reports"],
  ["down", "Taken down"],
  ["plays", "Plays"],
  ["search", "Search"],
  ["log", "Log"],
] as const;
type Tab = (typeof TABS)[number][0];

type Props = { searchParams: Promise<{ tab?: string; q?: string; done?: string; error?: string }> };

export default async function AdminHome({ searchParams }: Props) {
  const q = await searchParams;
  const tab: Tab = TABS.some(([t]) => t === q.tab) ? (q.tab as Tab) : "reports";
  const { user, admin } = await requireAdmin(`/admin${tab === "reports" ? "" : `?tab=${tab}`}`);
  if (!admin) return <NotAdmin id={user.id} />;
  const counts = await adminCounts();

  return (
    <>
      <header className="flex flex-col gap-3">
        <span className="eyebrow">Signed in as {user.email}</span>
        <h1 className="d text-[clamp(40px,6vw,64px)]">Admin</h1>
      </header>
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([t, label]) => (
          <Link key={t} href={t === "reports" ? "/admin" : `/admin?tab=${t}`} aria-current={tab === t ? "page" : undefined} className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[15px] font-semibold no-underline ${tab === t ? "border-ink text-ink" : "border-transparent text-ink2 hover:text-ink"}`}>
            {label}
            {t === "reports" && counts.reportedGames > 0 && <span className="pill !h-5 bg-red !px-1.5 text-[11.5px] text-white">{counts.reportedGames}</span>}
            {t === "down" && counts.takenDown > 0 && <span className="pill !h-5 !px-1.5 text-[11.5px]">{counts.takenDown}</span>}
            {t === "plays" && counts.held > 0 && <span className="pill !h-5 bg-sun !px-1.5 text-[11.5px]">{counts.held}</span>}
          </Link>
        ))}
      </nav>
      <Flash done={q.done} error={q.error} />
      {tab === "reports" && <Reports />}
      {tab === "down" && <TakenDown />}
      {tab === "plays" && <Plays />}
      {tab === "search" && <Search q={q.q ?? ""} />}
      {tab === "log" && <LogTab />}
    </>
  );
}

function Owner({ g }: { g: { ownerHandle: string | null; ownerEmail: string | null } }) {
  return <span className="text-ink2">{g.ownerHandle ? `@${g.ownerHandle}` : g.ownerEmail ?? "Unknown creator"}</span>;
}

async function Reports() {
  const queue = await reportQueue();
  if (!queue.length) return <section className="card"><p className="font-semibold">No open reports.</p><p className="text-ink2">When players report a game it shows up here, most serious first.</p></section>;
  return (
    <section className="flex flex-col gap-3" aria-label="Reported games">
      {queue.map((g) => {
        const tally = new Map<string, number>();
        for (const r of g.reports) tally.set(r.reason, (tally.get(r.reason) ?? 0) + 1);
        return (
          <Link key={g.id} href={`/admin/games/${g.id}`} className="card flex items-center gap-4 !py-4 no-underline hover:border-line2">
            <Cover id={g.id} title={g.title} cover={g.cover} previewKey={reviewKey(g.id)} mini className="h-14 w-14 shrink-0 rounded-[10px]" />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <b className="truncate text-[17px]">{g.title}</b>
                <StatusPill g={{ status: g.status, built: true }} />
                {g.removedSource === "reports" && <span className="pill bg-sun">Hidden by reports</span>}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {[...tally].map(([r, n]) => (
                  <span key={r} className={`pill !h-6 text-[12px] ${isSevere(r) ? "bg-[#ffe1de] text-[#8a1c14]" : ""}`}>{reasonLabel(r)}{n > 1 ? ` ×${n}` : ""}</span>
                ))}
              </span>
              <span className="text-[13px]"><Owner g={g} /> · {g.people} {g.people === 1 ? "person" : "people"} · latest {when(g.latest)}</span>
            </span>
            <span className="btn btn-white btn-sm shrink-0 max-sm:hidden">Review</span>
          </Link>
        );
      })}
    </section>
  );
}

async function TakenDown() {
  const games = await takenDownGames();
  if (!games.length) return <section className="card"><p className="font-semibold">Nothing is taken down.</p></section>;
  return (
    <section className="flex flex-col gap-3" aria-label="Taken-down games">
      {games.map((g) => (
        <Link key={g.id} href={`/admin/games/${g.id}`} className="card flex items-center gap-4 !py-4 no-underline hover:border-line2">
          <Cover id={g.id} title={g.title} cover={g.cover} previewKey={reviewKey(g.id)} mini className="h-12 w-12 shrink-0 rounded-[10px]" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="truncate">{g.title}</b>
            <span className="truncate text-[14px] text-ink2">{g.removedReason}</span>
            <span className="text-[13px]"><Owner g={g} /> · {g.removedSource === "reports" ? "hidden by reports" : g.removedSource === "ban" ? "creator banned" : "by an admin"} · {when(g.removedAt)}</span>
          </span>
        </Link>
      ))}
    </section>
  );
}

async function Plays() {
  const games = await flaggedGames();
  return (
    <section className="flex flex-col gap-3" aria-label="Games whose plays look off">
      <p className="text-[14px] text-ink2">Live games whose plays look off today (most plays not counting, one connection sending a lot, or a sudden spike), and games with payouts on hold. Counted plays only become payable after 7 days, so there&rsquo;s time to look.</p>
      {games.length === 0 ? <div className="card"><p className="font-semibold">Nothing looks off.</p></div> : games.map((g) => (
        <Link key={g.id} href={`/admin/games/${g.id}`} className="card flex items-center gap-4 !py-4 no-underline hover:border-line2">
          <Cover id={g.id} title={g.title} cover={g.cover} previewKey={reviewKey(g.id)} mini className="h-12 w-12 shrink-0 rounded-[10px]" />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <b className="truncate">{g.title}</b>
              {g.payoutHoldAt && <span className="pill bg-sun">Payouts on hold</span>}
            </span>
            {g.flags.map((f) => <span key={f.kind} className="text-[14px] text-[#8a1c14] dark:text-red">{f.detail}</span>)}
            {g.payoutHoldReason && <span className="text-[13px] text-ink2">Hold: {g.payoutHoldReason}</span>}
            <span className="text-[13px]"><Owner g={g} />{g.today ? ` · ${g.today.plays.toLocaleString()} plays on ${g.today.day}, ${g.today.counted.toLocaleString()} counted` : ""}</span>
          </span>
        </Link>
      ))}
    </section>
  );
}

async function Search({ q }: { q: string }) {
  const r = q ? await searchAdmin(q) : null;
  return (
    <section className="flex flex-col gap-4">
      <form action="/admin" className="flex gap-2">
        <input type="hidden" name="tab" value="search" />
        <input name="q" defaultValue={q} placeholder="Game title, link name or id, creator email, @handle or id" aria-label="Search" className="field" autoFocus />
        <button className="btn shrink-0">Search</button>
      </form>
      {r && q.trim().length < 2 && <p className="text-ink2">Type at least two characters.</p>}
      {r && q.trim().length >= 2 && (
        <>
          <div className="card flex flex-col gap-1">
            <h2 className="d text-[20px]">Games</h2>
            {r.games.length === 0 ? <p className="text-ink2">No games match.</p> : <div className="flex flex-col">{r.games.map((g) => (
              <Link key={g.id} href={`/admin/games/${g.id}`} className="flex items-center gap-3 border-t border-line py-2.5 no-underline first:border-0">
                <Cover id={g.id} title={g.title} cover={g.cover} previewKey={reviewKey(g.id)} mini className="h-10 w-10 shrink-0 rounded-[8px]" />
                <span className="min-w-0 flex-1 truncate font-semibold">{g.title}</span>
                <span className="text-[13px] max-sm:hidden"><Owner g={g} /></span>
                <StatusPill g={{ status: g.status, built: true }} />
              </Link>
            ))}</div>}
          </div>
          <div className="card flex flex-col gap-1">
            <h2 className="d text-[20px]">Creators</h2>
            {r.creators.length === 0 ? <p className="text-ink2">No creators match.</p> : <div className="flex flex-col">{r.creators.map((c) => (
              <Link key={c.id} href={`/admin/creators/${c.id}`} className="flex items-center gap-3 border-t border-line py-2.5 no-underline first:border-0">
                <span className="min-w-0 flex-1 truncate"><b>{c.handle ? `@${c.handle}` : c.name}</b> <span className="text-ink2">{c.email}</span></span>
                {c.banned && <span className="pill bg-[#ffe1de] text-[#8a1c14]">Banned</span>}
              </Link>
            ))}</div>}
          </div>
        </>
      )}
    </section>
  );
}

async function LogTab() {
  const rows = await recentActions(150);
  return <section className="card"><ActionLog rows={rows} /></section>;
}
