import Link from "next/link";
import { notFound } from "next/navigation";
import { Cover } from "@/app/Cover";
import { dataSummary, newestPuzzlesEnd, utcToday } from "@/lib/data";
import { addDays, daysBetween, puzzleState } from "@/lib/puzzles";
import { RIGHTS } from "@/lib/rights";
import { GameError, gameUrls, listVersions, ownedGame, ownGameAnyState, pendingChanges } from "@/lib/games";
import { takenDownMessage } from "@/lib/moderation";
import { statsFor } from "@/lib/plays";
import { requireCreator } from "@/lib/session";
import { goLive, removeGame, restore, takeOffline } from "../actions";
import { BarChart } from "../BarChart";
import { StatusPill } from "../StatusPill";
import { ActionForm, CopyLink } from "../ui";
import { Puzzles } from "./Puzzles";

export const dynamic = "force-dynamic";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const kb = (b: number) => (b >= 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);

function doneNote(done: string | undefined, title: string) {
  if (done === "live") return `${title} is live. Players get the new version the next time they open it.`;
  if (done === "offline") return `${title} is offline. Its link stops working until you go live again. Plays and data are kept.`;
  const m = done?.match(/^restored-(\d+)$/);
  if (m) return `Version ${m[1]} is the newest draft again. Try it, then go live when you're happy.`;
  return null;
}

export default async function StudioGame({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const { id } = await params;
  const { done } = await searchParams;
  const user = await requireCreator(`/studio/${id}`);
  const any = await ownGameAnyState(user.id, id);
  if (!any) notFound();
  if (any.status === "removed") return <TakenDown g={any} />;
  const g = await ownedGame(user.id, id).catch((e) => (e instanceof GameError ? null : Promise.reject(e)));
  if (!g) notFound();
  const built = g.currentVersion > 0;
  const live = g.status === "published";
  const [saved, changes, data, stats, versions] = await Promise.all([
    newestPuzzlesEnd(g.id),
    pendingChanges(g),
    dataSummary(g.id, g.publishedData, live),
    statsFor(user.id, g.id),
    built ? listVersions(user.id, g.id) : Promise.resolve([]),
  ]);
  const today = utcToday();
  const running = live ? puzzleState(g.puzzlesEnd, today) : null;
  const dailySet = data.find((d) => d.release === "daily");
  const urls = gameUrls(g);
  const s = stats.last90Days;
  const latestData = Object.fromEntries(data.map((d) => [d.name, d.version]));
  return (
    <>
      <Link href="/studio" className="self-start text-sm font-bold text-ink2 no-underline hover:text-ink">← All games</Link>
      {doneNote(done, g.title) && <p role="status" className="rounded-[16px] bg-[#e4f7d0] px-4 py-3 font-semibold text-[#1f4d00]">{doneNote(done, g.title)}</p>}
      <header className="flex flex-wrap items-center gap-4">
        <Cover id={g.id} title={g.title} cover={g.cover} previewKey={g.status === "published" ? undefined : g.previewKey} mini className="h-20 w-20 shrink-0 rounded-[16px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-2"><StatusPill g={{ status: g.status, built, hasChanges: changes.any }} />{g.plan?.cadence && <span className="pill">{g.plan.cadence === "daily" ? "Daily" : "Play any time"}</span>}</span>
          <h1 className="d text-[clamp(32px,4.6vw,52px)]">{g.title}</h1>
          {g.description && <p className="text-ink2">{g.description}</p>}
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card flex flex-col gap-3">
          <h2 className="d text-[20px]">Links</h2>
          {live ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Public link</span>
              <span className="flex flex-wrap items-center gap-2"><a href={urls.play} className="btn btn-sm" target="_blank" rel="noopener">Play</a><CopyLink url={urls.play} /></span>
            </div>
          ) : (
            <p className="text-sm text-ink2">No public link while the game is offline. It comes back the same when you go live.</p>
          )}
          {built ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Private preview <span className="font-semibold text-ink2">· newest version, only people with this link</span></span>
              <span className="flex flex-wrap items-center gap-2"><a href={urls.preview} className="btn btn-soft btn-sm" target="_blank" rel="noopener">Try the draft</a><CopyLink url={urls.preview} /></span>
            </div>
          ) : (
            <p className="text-sm text-ink2">Planned, not built yet. Ask your AI to build it and the preview link appears here.</p>
          )}
        </div>

        <div className="card flex flex-col gap-3">
          <h2 className="d text-[20px]">{live ? (changes.any ? "Changes waiting" : "Live") : "Go live"}</h2>
          {!built ? (
            <p className="text-sm text-ink2">Nothing to put live yet.</p>
          ) : changes.any ? (
            <>
              <ul className="flex flex-col gap-1 text-sm">
                {changes.codeChanged && <li>Game code: <b>version {g.currentVersion}</b>{live && g.publishedVersion ? <span className="text-ink2"> (players have version {g.publishedVersion})</span> : null}</li>}
                {changes.dataChanges.map((d) => (
                  <li key={d.name}>Data “{d.name}”: <b>version {d.version}</b>, {d.rows.toLocaleString()} rows{d.live ? <span className="text-ink2"> (players have version {d.live})</span> : null}</li>
                ))}
              </ul>
              <ActionForm action={goLive} fields={{ gameId: g.id, version: g.currentVersion, data: JSON.stringify(latestData) }} label={live ? "Put these live" : "Go live"} busyLabel="Going live…" className="btn btn-lime btn-sm self-start">
                {!g.rightsConfirmedAt && (
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <input type="checkbox" name="rights" required className="mt-0.5 h-5 w-5 shrink-0" />
                    <span>{RIGHTS.text} <Link href="/rules" target="_blank">Read the rules</Link></span>
                  </label>
                )}
              </ActionForm>
              <p className="text-[13px] text-ink2">Everything above goes live together. Try the draft first.</p>
            </>
          ) : (
            <p className="text-sm text-ink2">Players have the newest version of everything.</p>
          )}
          {live && (
            <ActionForm action={takeOffline} fields={{ gameId: g.id }} label="Take offline" className="btn btn-white btn-sm self-start !shadow-[inset_0_0_0_1.5px_var(--color-line)]" confirm={`Take ${g.title} offline? Its link stops working until you go live again. Plays and data are kept.`} />
          )}
        </div>
      </section>

      {dailySet && saved && (
        <section id="puzzles" className="card flex scroll-mt-24 flex-col gap-3">
          <h2 className="d text-[20px]">Puzzles</h2>
          <p>
            {running?.ended ? <b>This game ran out of puzzles on {day(running.end)}, so it’s off MESH for now. Add more to bring it back.</b>
              : running ? <>Players have puzzles through <b>{day(running.end)}</b>{running.daysLeft <= 14 ? <b>, {running.daysLeft === 0 ? "which is today" : `${running.daysLeft} ${running.daysLeft === 1 ? "day" : "days"} away`}</b> : null}.</>
              : <>Puzzles are saved through <b>{day(saved)}</b>.</>}
            {running && saved > running.end ? <> You’ve added more, through {day(saved)}. Put them live above.</> : null}
          </p>
          <Puzzles game={{ id: g.id, title: g.title }} set={dailySet.name} next={saved >= today ? addDays(saved, 1) : today} ahead={Math.max(0, daysBetween(today, saved))} />
        </section>
      )}

      <section aria-labelledby="stats" className="flex flex-col gap-3">
        <h2 id="stats" className="d text-[24px]">Stats <span className="text-[15px] font-semibold text-ink2" style={{ fontFamily: "var(--font-sans)", letterSpacing: 0 }}>last 90 days, plays that count</span></h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Plays", s.plays],
            ["Players", s.players],
            ["Came back", s.returningPlayers],
            ["Avg score", s.averageScore === null ? "–" : `${s.averageScore}%`],
            ["Test plays", stats.testPlays],
          ].map(([l, v]) => (
            <span key={String(l)} className="card flex flex-col !px-4 !py-3">
              <span className="text-xs font-bold text-ink2">{l}</span>
              <b className="d text-[26px] tabular-nums">{typeof v === "number" ? v.toLocaleString() : v}</b>
            </span>
          ))}
        </div>
        {stats.notCounted.length > 0 && (
          <details className="card !py-3 text-[14px]">
            <summary className="cursor-pointer font-semibold">{stats.notCounted.reduce((a, r) => a + r.plays, 0).toLocaleString()} plays didn&rsquo;t count</summary>
            <p className="mt-2 text-ink2">Plays count once per player per day for daily games, and up to 10 a day for unlimited ones. Your own plays, and anything that looks automated, don&rsquo;t count.</p>
            <ul className="mt-2 flex flex-col gap-1">{stats.notCounted.map((r) => <li key={r.reason} className="flex justify-between gap-3"><span>{r.label}</span><b className="tabular-nums">{r.plays.toLocaleString()}</b></li>)}</ul>
          </details>
        )}
        {s.plays > 0 ? (
          <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
            <div className="card flex flex-col gap-3">
              <h3 className="d text-[18px]">Plays per day <span className="text-[13px] font-semibold text-ink2" style={{ fontFamily: "var(--font-sans)", letterSpacing: 0 }}>last 14 days</span></h3>
              <BarChart title="Plays per day" unit="plays" height={180} bars={s.days.map((d) => ({ key: d.day, label: day(d.day), value: d.plays, detail: `${d.players} ${d.players === 1 ? "player" : "players"}` }))} />
            </div>
            <div className="card flex flex-col gap-3">
              <h3 className="d text-[18px]">How scores spread</h3>
              <BarChart title="Rounds by score" unit="rounds" height={180} color="var(--color-cobalt)" bars={s.scoreSpread.map((n, i) => ({ key: String(i), label: i === 4 ? "80–100%" : `${i * 20}–${i * 20 + 19}%`, value: n }))} firstLabel="Low scores" lastLabel="High scores" />
            </div>
          </div>
        ) : (
          <p className="card text-ink2">{live ? "No live plays yet. Share the public link to get the first ones." : "Stats start once the game is live."}</p>
        )}
        {stats.recent.length > 0 && (
          <div className="card flex flex-col gap-1">
            <h3 className="d mb-1 text-[18px]">Latest rounds</h3>
            {stats.recent.map((r, i) => (
              <div key={`${r.at}-${i}`} className="flex items-center gap-3 border-t border-line py-2 text-sm first:border-t-0">
                <span className="w-32 shrink-0 whitespace-nowrap tabular-nums text-ink2">{when(r.at)}</span>
                <span className="min-w-0 flex-1 truncate">{r.summary?.split("\n")[0] || "Finished a round"}</span>
                <b className="shrink-0 tabular-nums">{r.maxScore ? `${r.score}/${r.maxScore}` : (r.score ?? "")}</b>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="data" className="flex flex-col gap-3">
        <h2 id="data" className="d text-[24px]">Data</h2>
        {data.length === 0 ? (
          <p className="card text-ink2">This game has no data sets. Ask your AI to add one (daily puzzles, answer lists) if the game needs it.</p>
        ) : (
          <ul className="card flex flex-col !p-2">
            {data.map((d) => (
              <li key={d.name} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line p-3 first:border-t-0">
                <span className="flex min-w-[180px] flex-1 flex-col">
                  <b>{d.name}</b>
                  <span className="text-[13px] text-ink2">{d.description || (d.release === "daily" ? "One row per day" : "Data set")}</span>
                </span>
                <span className="text-[13px] tabular-nums">{d.rows.toLocaleString()} rows · {kb(d.bytes)}{d.release === "daily" ? " · daily" : ""}</span>
                <span className="pill">{d.live === null ? `v${d.version} · not live` : d.live === d.version ? `v${d.version} · live` : `v${d.version} · players have v${d.live}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {versions.length > 0 && (
        <section aria-labelledby="versions" className="flex flex-col gap-3">
          <h2 id="versions" className="d text-[24px]">Versions</h2>
          <ul className="card flex flex-col !p-2">
            {versions.map((v) => (
              <li key={v.version} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line p-3 first:border-t-0">
                <b className="w-12 tabular-nums">v{v.version}</b>
                <span className="flex min-w-[160px] flex-1 flex-col">
                  <span className="text-sm">{v.note || "Saved by your AI"}</span>
                  <span className="text-[13px] text-ink2">{when(v.createdAt)} · {kb(v.bytes)}</span>
                </span>
                {v.live && <span className="pill bg-lime">Live</span>}
                {v.current && <span className="pill">Newest</span>}
                {!v.current && (
                  <ActionForm action={restore} fields={{ gameId: g.id, version: v.version }} label="Restore" className="btn btn-soft btn-sm" confirm={`Make version ${v.version} the newest draft? Nothing changes for players until you go live.`} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="delete" className="card mb-6 flex flex-col gap-3">
        <h2 id="delete" className="d text-[20px]">Delete this game</h2>
        {live ? (
          <p className="text-sm text-ink2">Take the game offline first. Deleting removes its code, data and every play, and can’t be undone.</p>
        ) : (
          <ActionForm action={removeGame} fields={{ gameId: g.id }} label="Delete for good" className="btn btn-sm self-start !bg-red">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink2">
              Deleting removes its code, data and every play, and can’t be undone. Type “delete” to confirm.
              <input name="confirm" autoComplete="off" className="field max-w-xs !h-11 text-ink" />
            </label>
          </ActionForm>
        )}
      </section>
    </>
  );
}

/** What the creator sees for a game MESH took down: why, and that it's locked. */
function TakenDown({ g }: { g: { id: string; title: string; removedReason: string | null; removedAt: Date | null } }) {
  return (
    <>
      <Link href="/studio" className="self-start text-sm font-bold text-ink2 no-underline hover:text-ink">← All games</Link>
      <header className="flex flex-wrap items-center gap-4">
        <Cover id={g.id} title={g.title} mini className="h-20 w-20 shrink-0 rounded-[16px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex"><StatusPill g={{ status: "removed", built: true }} /></span>
          <h1 className="d text-[clamp(32px,4.6vw,52px)]">{g.title}</h1>
        </div>
      </header>
      <section role="alert" className="card flex flex-col gap-2 border-red/40">
        <h2 className="d text-[20px]">MESH took this game down</h2>
        <p>{takenDownMessage(g)}</p>
        {g.removedAt && <p className="text-[13px] text-ink2">Taken down {g.removedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. Its link, previews and data are off; its code, data and plays are kept.</p>}
        <p className="text-[13px] text-ink2"><Link href="/rules">What&rsquo;s allowed on MESH</Link></p>
      </section>
    </>
  );
}
