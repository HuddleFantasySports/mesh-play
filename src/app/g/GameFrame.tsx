"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { localDay, playerId, type History } from "@/lib/player";
import { standingText, usePlay, type Round } from "./PlaySession";
import { cardUrl, challengeUrl, shareRound } from "./share";

type Msg = { mesh: 1; type: string; id?: string; payload: Record<string, unknown> };

/** Hosts a sandboxed game and answers its kit calls (save, share, finish, history, haptic). */
// previewKey: for draft previews, the game's preview key (test plays are only accepted with it).
export function GameFrame(props: { gameId: string; version: number; src: string; title: string; shareUrl: string; stage: "live" | "preview"; previewKey?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const readyAt = useRef<number | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());
  // Live games: the single-use ticket for the round being played (lib/fairplay.ts). Plays without one don't count.
  const ticket = useRef<Promise<string | null>>(Promise.resolve(null));
  const nextTicket = useCallback(() => {
    const player = props.stage === "live" ? playerId() : null;
    ticket.current = player
      ? fetch(`/api/games/${props.gameId}/ticket`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ playerId: player }) })
          .then((r) => (r.ok ? r.json() : null))
          .then((b: { ticket?: string } | null) => b?.ticket ?? null, () => null)
      : Promise.resolve(null);
  }, [props.gameId, props.stage]);
  useEffect(() => nextTicket(), [nextTicket]);
  const [result, setResult] = useState<{ summary: string } | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const play = usePlay();
  const reportRound = play?.reportRound;
  const reportHistory = play?.reportHistory;
  // The last finished round, so a share from inside the game links to "beat my score".
  const lastRound = useRef<Round | null>(null);

  const loadHistory = useCallback(async (): Promise<History | null> => {
    const player = playerId();
    if (!player) return null;
    try {
      const key = props.previewKey ? `&key=${encodeURIComponent(props.previewKey)}` : "";
      const res = await fetch(`/api/games/${props.gameId}/play?player=${player}&stage=${props.stage}&today=${localDay()}${key}`);
      if (!res.ok) return null;
      const h = (await res.json()) as History;
      setHistory(h);
      if (props.stage === "live") reportHistory?.(h);
      return h;
    } catch {
      return null;
    }
  }, [props.gameId, props.stage, props.previewKey, reportHistory]);

  useEffect(() => {
    const storeKey = (k: string) => `mesh:${props.gameId}:${k}`;
    const reply = (id: string | undefined, payload: unknown) => {
      if (id) frame.current?.contentWindow?.postMessage({ mesh: 1, replyTo: id, payload }, "*");
    };
    const share = async (text: string) => {
      const r = props.stage === "live" ? lastRound.current : null;
      const url = r ? challengeUrl(props.shareUrl, r) : props.shareUrl;
      const out = await shareRound({ text, url });
      if (out === "copied") setToast("Copied. Paste it anywhere.");
      else if (out === "failed") setToast(`${text}\n${url}`.trim());
    };
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const m = e.data as Msg;
      if (!m || m.mesh !== 1) return;
      const p = m.payload ?? {};
      switch (m.type) {
        case "ready":
          readyAt.current = Date.now();
          return;
        case "save":
          try { localStorage.setItem(storeKey(String(p.key)), JSON.stringify(p.value ?? null)); } catch { /* storage blocked */ }
          return reply(m.id, true);
        case "load": {
          let v: unknown = null;
          try { const raw = localStorage.getItem(storeKey(String(p.key))); v = raw ? JSON.parse(raw) : null; } catch { v = null; }
          return reply(m.id, v);
        }
        case "history":
          // A game often asks right after it finishes: wait for that play to be saved so it counts.
          return void saving.current.then(loadHistory).then((h) => reply(m.id, h));
        case "share":
          return void share(String(p.text ?? ""));
        case "haptic":
          try { navigator.vibrate?.(p.pattern as number | number[]); } catch { /* unsupported */ }
          return;
        case "finish": {
          const round: Round = {
            score: Math.round(Number(p.score) || 0),
            maxScore: Math.round(Number(p.maxScore) || 0),
            summary: String(p.summary ?? "").slice(0, 280),
            day: typeof p.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.day) ? p.day : localDay(),
          };
          lastRound.current = round;
          setResult({ summary: round.summary });
          if (props.stage === "live") reportRound?.(round);
          const started = readyAt.current;
          const roundTicket = ticket.current;
          nextTicket();
          saving.current = roundTicket.then((t) => fetch(`/api/games/${props.gameId}/play`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              ticket: t ?? undefined,
              playerId: playerId() ?? undefined,
              stage: props.stage,
              key: props.previewKey,
              gameVersion: props.version,
              day: round.day,
              score: round.score,
              maxScore: round.maxScore,
              summary: round.summary,
              durationMs: started ? Math.min(Date.now() - started, 86_400_000) : undefined,
              detail: p.detail,
            }),
          }))
            .then(() => void loadHistory(), () => undefined);
          readyAt.current = Date.now();
          return;
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [props.gameId, props.shareUrl, props.stage, props.version, props.previewKey, loadHistory, reportRound, nextTicket]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <iframe
        ref={frame}
        src={props.src}
        title={props.title}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        allow="clipboard-write"
        className="min-h-0 w-full flex-1 border-0 bg-white"
      />
      {result && (
        <div className="flex flex-col gap-2 border-t border-line bg-card px-4 py-3">
          {play && standingText(play.standing) && <p className="text-[13px] font-extrabold text-green">{standingText(play.standing)}</p>}
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSheet(true)} className="flex min-w-0 flex-1 items-center gap-4 text-left" aria-label="Your history in this game">
              {history ? (
                <>
                  <Stat label="Streak" value={history.streak.current} />
                  <Stat label="Played" value={history.played} />
                  <Stat label="Best" value={history.best ?? "–"} />
                </>
              ) : (
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink2">{result.summary || "Nice round."}</p>
              )}
            </button>
            {play && play.round ? (
              <ShareButton onToast={setToast} />
            ) : (
              history && <button type="button" onClick={() => setSheet(true)} className="btn btn-soft btn-sm shrink-0">Your history</button>
            )}
          </div>
        </div>
      )}
      {sheet && history && <HistorySheet history={history} title={props.title} onClose={() => setSheet(false)} />}
      {toast && (
        <div role="status" className="pointer-events-none absolute inset-x-4 bottom-20 mx-auto max-w-sm rounded-[12px] bg-ink px-4 py-3 text-center text-sm font-semibold text-onink shadow-[0_10px_30px_rgba(0,0,0,.25)]">
          {toast}
        </div>
      )}
    </div>
  );
}

/** Shares today's result: the card image where the phone can, plus the "beat my score" link. */
export function ShareButton({ onToast, className = "btn btn-lime btn-sm shrink-0", label = "Share" }: { onToast: (t: string) => void; className?: string; label?: string }) {
  const play = usePlay();
  const [busy, setBusy] = useState(false);
  if (!play?.round) return null;
  const r = play.round;
  const onClick = async () => {
    setBusy(true);
    const url = challengeUrl(play.shareUrl, r);
    const text = r.summary ? `${play.title}\n${r.summary}` : `${play.title}: ${r.score}${r.maxScore ? `/${r.maxScore}` : ""}`;
    const out = await shareRound({ text, url, card: cardUrl(play.slug, r), fileName: `${play.slug}.png` });
    setBusy(false);
    if (out === "copied") onToast("Copied your result and link.");
    else if (out === "failed") onToast("Couldn't share from this browser.");
  };
  return (
    <button type="button" onClick={onClick} disabled={busy} className={className}>
      {busy ? "One sec…" : label}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <span className="flex flex-col leading-none">
      <span className="num text-2xl font-semibold">{value}</span>
      <span className="mt-1 text-xs font-bold text-ink2">{label}</span>
    </span>
  );
}

function HistorySheet({ history, title, onClose }: { history: History; title: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={`Your history in ${title}`} className="absolute inset-0 z-10 flex flex-col justify-end bg-[rgba(14,15,18,.55)]" onClick={onClose}>
      <div className="max-h-[85%] overflow-y-auto rounded-t-[20px] bg-card px-5 pb-8 pt-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center gap-3">
          <h2 className="d min-w-0 flex-1 truncate text-[28px]">Your history</h2>
          <button type="button" onClick={onClose} className="btn btn-soft btn-sm">Done</button>
        </div>
        <div className="mb-5 grid grid-cols-2 gap-2">
          {[
            ["Played", history.played],
            ["Streak", history.streak.current],
            ["Best streak", history.streak.best],
            ["Avg", history.average === null ? "–" : `${history.average}%`],
          ].map(([l, v], i) => (
            <div key={l} className={`rounded-[12px] px-4 py-3 ${["bg-lime text-[#0b0c0e]", "bg-surf", "bg-lilac text-[#0b0c0e]", "bg-surf"][i]}`}>
              <div className="num text-3xl font-semibold text-[#0b0c0e]">{v}</div>
              <div className="mt-1 text-[13px] font-bold">{l}</div>
            </div>
          ))}
        </div>
        <ul className="flex flex-col gap-1">
          {history.plays.map((p) => (
            <li key={p.at} className="flex items-center gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
              <span className="w-24 shrink-0 tabular-nums text-ink2">{p.day}</span>
              <span className="min-w-0 flex-1 truncate">{p.summary?.split("\n")[0] || "Played"}</span>
              <span className="num shrink-0 font-semibold">{p.maxScore ? `${p.score}/${p.maxScore}` : p.score ?? ""}</span>
            </li>
          ))}
        </ul>
        <a href="/me" className="btn btn-soft mt-5 w-full">All your MESH games</a>
      </div>
    </div>
  );
}
