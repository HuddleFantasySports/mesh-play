"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { localDay, playerId, type History } from "@/lib/player";

type Msg = { mesh: 1; type: string; id?: string; payload: Record<string, unknown> };

/** Hosts a sandboxed game and answers its kit calls (save, share, finish, history, haptic). */
// previewKey: for draft previews, the game's preview key (test plays are only accepted with it).
export function GameFrame(props: { gameId: string; version: number; src: string; title: string; shareUrl: string; stage: "live" | "preview"; previewKey?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const readyAt = useRef<number | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const [result, setResult] = useState<{ summary: string } | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadHistory = useCallback(async (): Promise<History | null> => {
    const player = playerId();
    if (!player) return null;
    try {
      const key = props.previewKey ? `&key=${encodeURIComponent(props.previewKey)}` : "";
      const res = await fetch(`/api/games/${props.gameId}/play?player=${player}&stage=${props.stage}&today=${localDay()}${key}`);
      if (!res.ok) return null;
      const h = (await res.json()) as History;
      setHistory(h);
      return h;
    } catch {
      return null;
    }
  }, [props.gameId, props.stage, props.previewKey]);

  useEffect(() => {
    const storeKey = (k: string) => `mesh:${props.gameId}:${k}`;
    const reply = (id: string | undefined, payload: unknown) => {
      if (id) frame.current?.contentWindow?.postMessage({ mesh: 1, replyTo: id, payload }, "*");
    };
    const share = async (text: string) => {
      const full = `${text}\n${props.shareUrl}`.trim();
      try {
        if (navigator.share) { await navigator.share({ text: full }); return; }
      } catch { /* closed or not allowed: fall back to copy */ }
      try { await navigator.clipboard.writeText(full); setToast("Copied. Paste it anywhere."); } catch { setToast(full); }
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
          setResult({ summary: String(p.summary ?? "") });
          const started = readyAt.current;
          saving.current = fetch(`/api/games/${props.gameId}/play`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              playerId: playerId() ?? undefined,
              stage: props.stage,
              key: props.previewKey,
              gameVersion: props.version,
              day: typeof p.day === "string" ? p.day : localDay(),
              score: Math.round(Number(p.score) || 0),
              maxScore: Math.round(Number(p.maxScore) || 0),
              summary: String(p.summary ?? "").slice(0, 280),
              durationMs: started ? Math.min(Date.now() - started, 86_400_000) : undefined,
              detail: p.detail,
            }),
          })
            .then(() => void loadHistory(), () => undefined);
          readyAt.current = Date.now();
          return;
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [props.gameId, props.shareUrl, props.stage, props.version, props.previewKey, loadHistory]);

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
        <div className="flex items-center gap-3 border-t border-line bg-white px-4 py-3">
          <button type="button" onClick={() => setSheet(true)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
            {history ? (
              <>
                <Stat label="Streak" value={history.streak.current} />
                <Stat label="Played" value={history.played} />
                <Stat label="Best" value={history.best ?? "–"} />
                <span className="btn btn-soft btn-sm ml-auto shrink-0">Your history</span>
              </>
            ) : (
              <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink2">{result.summary || "Nice round."}</p>
            )}
          </button>
        </div>
      )}
      {sheet && history && <HistorySheet history={history} title={props.title} onClose={() => setSheet(false)} />}
      {toast && (
        <div role="status" className="pointer-events-none absolute inset-x-4 bottom-20 mx-auto max-w-sm rounded-2xl bg-ink px-4 py-3 text-center text-sm font-bold text-white shadow-[0_10px_30px_rgba(0,0,0,.25)]">
          {toast}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <span className="flex flex-col leading-none">
      <span className="d text-2xl tabular-nums">{value}</span>
      <span className="mt-1 text-xs font-bold text-ink2">{label}</span>
    </span>
  );
}

function HistorySheet({ history, title, onClose }: { history: History; title: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={`Your history in ${title}`} className="absolute inset-0 z-10 flex flex-col justify-end bg-[rgba(14,15,18,.55)]" onClick={onClose}>
      <div className="max-h-[85%] overflow-y-auto rounded-t-[28px] bg-white px-5 pb-8 pt-6" onClick={(e) => e.stopPropagation()}>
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
            <div key={l} className={`rounded-[18px] px-4 py-3 ${["bg-lime", "bg-surf", "bg-lilac", "bg-surf"][i]}`}>
              <div className="d text-3xl tabular-nums">{v}</div>
              <div className="mt-1 text-[13px] font-bold">{l}</div>
            </div>
          ))}
        </div>
        <ul className="flex flex-col gap-1">
          {history.plays.map((p) => (
            <li key={p.at} className="flex items-center gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
              <span className="w-24 shrink-0 tabular-nums text-ink2">{p.day}</span>
              <span className="min-w-0 flex-1 truncate">{p.summary?.split("\n")[0] || "Played"}</span>
              <span className="d shrink-0 tabular-nums">{p.maxScore ? `${p.score}/${p.maxScore}` : p.score ?? ""}</span>
            </li>
          ))}
        </ul>
        <a href="/me" className="btn btn-soft mt-5 w-full">All your MESH games</a>
      </div>
    </div>
  );
}
