"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { playerId } from "@/lib/player";
import { REASON_KEYS, REPORT_LIMITS, REPORT_REASONS, type ReportReason } from "@/lib/moderation";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

/** Lets a player tell MESH something is wrong with a game. MESH reviews it; the creator never sees who sent it. */
export function ReportButton({ gameId, title, className = "" }: { gameId: string; title: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const needsDetails = reason === "other" && details.trim().length < 4;

  function openIt() {
    if (state.kind === "sent") {
      setState({ kind: "idle" });
      setReason(null);
      setDetails("");
    }
    dialog.current?.showModal();
  }
  const close = () => dialog.current?.close();

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!reason || needsDetails || state.kind === "sending") return;
    setState({ kind: "sending" });
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/report`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason, details: details.trim() || undefined, playerId: playerId() ?? undefined }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setState(res.ok ? { kind: "sent" } : { kind: "error", message: body.error ?? "That didn't go through. Try again in a moment." });
    } catch {
      setState({ kind: "error", message: "You look offline. Check your connection and try again." });
    }
  }

  return (
    <>
      <button type="button" onClick={openIt} className={`inline-flex shrink-0 items-center gap-1.5 rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-ink2 hover:bg-surf hover:text-ink ${className}`} aria-haspopup="dialog">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 14.5V2M3 2.5h8.5l-1.8 3 1.8 3H3" /></svg>
        Report
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={heading}
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[18px] border border-line bg-card p-0 text-ink shadow-[0_30px_80px_rgba(0,0,0,.25)] backdrop:bg-[rgba(14,15,18,.55)]"
      >
        {state.kind === "sent" ? (
          <div className="flex flex-col gap-3 p-6" role="status">
            <h2 id={heading} className="d text-[26px]">Thanks for telling us</h2>
            <p className="text-[15px] text-ink2">MESH will take a look at &ldquo;{title}&rdquo;. The creator won&rsquo;t see who reported it.</p>
            <div className="flex justify-end pt-1"><button type="button" className="btn btn-sm" onClick={close} autoFocus>Done</button></div>
          </div>
        ) : (
          <form onSubmit={send} className="flex max-h-[min(640px,calc(100dvh-32px))] flex-col">
            <div className="flex flex-col gap-1 px-6 pt-6 pb-3">
              <h2 id={heading} className="d text-[26px]">Report this game</h2>
              <p className="text-[14px] text-ink2">What&rsquo;s wrong with &ldquo;{title}&rdquo;?</p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-1">
              <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
                <legend className="sr-only">Reason</legend>
                {REASON_KEYS.map((k) => (
                  <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2.5 text-[15px] ${reason === k ? "bg-surf font-semibold" : "hover:bg-surf"}`}>
                    <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} className="h-4 w-4 shrink-0 accent-[var(--color-ink)]" />
                    {REPORT_REASONS[k].label}
                  </label>
                ))}
              </fieldset>
              {reason && (
                <label className="mt-2 flex flex-col gap-1.5 px-2 text-[13px] font-semibold text-ink2">
                  {reason === "other" ? "Tell us what's wrong" : "Anything else we should know? (optional)"}
                  <textarea
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    maxLength={REPORT_LIMITS.detailsMax}
                    rows={3}
                    className="field h-auto resize-none py-2.5 text-[15px] font-normal"
                    placeholder={reason === "broken" ? "Which question or answer is wrong?" : ""}
                  />
                </label>
              )}
            </div>
            <div className="flex flex-col gap-3 px-6 pt-4 pb-6">
              <p className="text-[12.5px] text-ink2">MESH reviews every report. The creator doesn&rsquo;t see who sent it. <Link href="/rules" target="_blank" className="font-semibold text-ink">What&rsquo;s allowed on MESH</Link></p>
              {state.kind === "error" && <p role="alert" className="text-[14px] font-semibold text-red">{state.message}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-white btn-sm" onClick={close}>Cancel</button>
                <button type="submit" className="btn btn-sm" disabled={!reason || needsDetails || state.kind === "sending"}>{state.kind === "sending" ? "Sending…" : "Send report"}</button>
              </div>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
