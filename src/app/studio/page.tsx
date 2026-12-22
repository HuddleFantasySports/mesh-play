import Link from "next/link";
import { Cover } from "@/app/Cover";
import { getProfile } from "@/lib/creators";
import { requireCreator } from "@/lib/session";
import { creatorOverview } from "@/lib/studio-web";
import { BarChart } from "./BarChart";
import { StatusPill } from "./StatusPill";

export const dynamic = "force-dynamic";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return m <= 1 ? "just now" : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} ${d === 1 ? "day" : "days"} ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export default async function StudioHome({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requireCreator("/studio");
  const [o, profile, q] = await Promise.all([creatorOverview(user.id), getProfile(user.id), searchParams]);
  const anyPlays = o.series.some((d) => d.plays > 0);
  return (
    <>
      {q.deleted && <p role="status" className="card !py-3 font-semibold">Deleted {q.deleted}.</p>}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-3">
          <span className="font-bold text-ink2">{profile ? `@${profile.handle}` : user.name} · {o.games.length} {o.games.length === 1 ? "game" : "games"}</span>
          <h1 className="d text-[clamp(40px,6vw,72px)]">Your studio</h1>
        </div>
        <Link href="/build" className="btn btn-lime">Build a new one</Link>
      </header>

      {!profile && (
        <Link href="/studio/profile" className="card flex flex-wrap items-center gap-3 !py-4 no-underline">
          <span className="min-w-0 flex-1"><b>Pick a handle.</b> <span className="text-ink2">Players see “by @you” on your games and can find the rest on your page. Until then your games show no name.</span></span>
          <span className="btn btn-sm">Pick one</span>
        </Link>
      )}

      {o.games.length === 0 ? (
        <section className="card flex flex-col items-start gap-3">
          <span className="d text-[28px]">No games yet</span>
          <span className="max-w-xl text-ink2">Connect MESH to your AI and describe a game. It shows up here as soon as your AI plans it, and you can see its stats, versions and data here any time.</span>
          <Link href="/build" className="btn">How to build one</Link>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="This week">
            {[
              ["Plays", o.week.plays, "last 7 days", "bg-lime"],
              ["Players", o.week.players, "last 7 days", "bg-card"],
              ["Live games", o.live, `${o.drafts} ${o.drafts === 1 ? "draft" : "drafts"}`, "bg-lilac"],
              ["All-time plays", o.allTimePlays, "every live game", "bg-card"],
            ].map(([l, v, s, bg]) => (
              <div key={String(l)} className={`flex flex-col gap-1 rounded-[22px] p-5 ${bg}${bg === "bg-card" ? "" : " text-[#12312b]"}`}>
                <b className="text-sm">{l}</b>
                <b className="d text-[clamp(30px,3.4vw,40px)] tabular-nums">{Number(v).toLocaleString()}</b>
                <span className={`text-[13px] font-semibold ${bg === "bg-card" ? "text-ink2" : "opacity-75"}`}>{s}</span>
              </div>
            ))}
          </section>

          <section className="card flex flex-col gap-3" aria-labelledby="per-day">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="per-day" className="d text-[20px]">Plays per day</h2>
              <span className="text-[13px] font-semibold text-ink2">All your live games · last 30 days (UTC)</span>
            </div>
            {anyPlays ? (
              <BarChart title="Plays per day" unit="plays" bars={o.series.map((d) => ({ key: d.day, label: day(d.day), value: d.plays, detail: `${d.players.toLocaleString()} ${d.players === 1 ? "player" : "players"}` }))} />
            ) : (
              <p className="text-ink2">No plays in the last 30 days yet. Share a game’s link to get the first ones.</p>
            )}
          </section>

          <section aria-labelledby="games" className="flex flex-col gap-3 pb-6">
            <h2 id="games" className="d text-[24px]">Games</h2>
            <ul className="card flex flex-col !p-2">
              {o.games.map((g) => {
                return (
                  <li key={g.id} className="border-t border-line first:border-t-0">
                    <Link href={`/studio/${g.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[16px] p-3 no-underline hover:bg-surf">
                      <Cover id={g.id} title={g.title} cover={g.status === "removed" ? null : g.cover} previewKey={g.status === "published" ? undefined : g.preview.split("/preview/")[1]} mini className="h-12 w-12 shrink-0 rounded-[9px]" />
                      <span className="flex min-w-[180px] flex-1 flex-col">
                        <b className="truncate">{g.title}</b>
                        <span className="truncate text-[13px] text-ink2">{g.removedReason !== null ? `Taken down by MESH${g.removedReason ? `: ${g.removedReason}` : ""}` : g.description || (g.built ? `Version ${g.version}` : "Not built yet")}</span>
                      </span>
                      <StatusPill g={g} />
                      <span className="flex w-[200px] flex-col text-right text-[13px] max-sm:w-auto max-sm:text-left">
                        <b className="tabular-nums">{g.playsWeek.toLocaleString()} plays · {g.playersWeek.toLocaleString()} players</b>
                        <span className="text-ink2">this week · {g.plays.toLocaleString()} all time</span>
                      </span>
                      <span className="w-[90px] text-right text-[13px] text-ink2 max-sm:hidden">{ago(g.updatedAt)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
