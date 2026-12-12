"use client";
import { useEffect, useRef, useState } from "react";

type Msg = { mesh: 1; type: string; id?: string; payload: Record<string, unknown> };

/** Hosts a sandboxed game and answers its kit calls (save, share, finish, haptic). */
export function GameFrame(props: { gameId: string; src: string; title: string; shareUrl: string; recordPlays: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [result, setResult] = useState<{ summary: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
        case "save":
          try { localStorage.setItem(storeKey(String(p.key)), JSON.stringify(p.value ?? null)); } catch { /* storage blocked */ }
          return reply(m.id, true);
        case "load": {
          let v: unknown = null;
          try { const raw = localStorage.getItem(storeKey(String(p.key))); v = raw ? JSON.parse(raw) : null; } catch { v = null; }
          return reply(m.id, v);
        }
        case "share":
          return void share(String(p.text ?? ""));
        case "haptic":
          try { navigator.vibrate?.(p.pattern as number | number[]); } catch { /* unsupported */ }
          return;
        case "finish":
          setResult({ summary: String(p.summary ?? "") });
          if (props.recordPlays) {
            fetch(`/api/games/${props.gameId}/play`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ score: Math.round(Number(p.score) || 0), maxScore: Math.round(Number(p.maxScore) || 0) }),
            }).catch(() => {});
          }
          return;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [props.gameId, props.shareUrl, props.recordPlays]);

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
        className="min-h-0 w-full flex-1 border-0 bg-[#0b0b12]"
      />
      {result && (
        <div className="flex items-center gap-3 border-t border-white/10 bg-[#12121c] px-4 py-3">
          <p className="min-w-0 flex-1 truncate text-sm text-white/70">{result.summary || "Nice round."}</p>
          <a href="/build" className="shrink-0 text-sm font-semibold text-white/80 underline-offset-4 hover:underline">Make your own</a>
        </div>
      )}
      {toast && (
        <div role="status" className="pointer-events-none absolute inset-x-4 bottom-20 mx-auto max-w-sm rounded-full bg-white px-4 py-2 text-center text-sm font-semibold text-black">
          {toast}
        </div>
      )}
    </div>
  );
}
