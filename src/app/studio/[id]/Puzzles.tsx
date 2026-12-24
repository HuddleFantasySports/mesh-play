"use client";
import { useRef, useState, useTransition } from "react";
import { morePuzzlesPrompt } from "@/lib/puzzle-mail";
import { MAX_DAYS_AHEAD } from "@/lib/puzzles";
import { parseFile } from "@/studio/parse";
import { uploadPuzzles } from "../actions";

const LENGTHS = [[30, "1 month"], [90, "3 months"], [180, "6 months"]] as const;

/** Adds puzzles to a daily game: made in Claude on the creator's own plan, or from their own file. */
export function Puzzles(props: { game: { id: string; title: string }; set: string; next: string; ahead: number }) {
  const room = MAX_DAYS_AHEAD - props.ahead;
  const [days, setDays] = useState<number>(30);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const prompt = morePuzzlesPrompt(props.game, Math.min(days, room), props.next);
  const upload = (f: File) => start(async () => {
    try {
      if (f.size > 900_000) throw new Error("That file is over 900 KB. Add fewer days at a time.");
      const { rows } = parseFile(f.name, await f.text());
      const r = await uploadPuzzles(props.game.id, props.set, rows);
      setNote(r?.error ? { ok: false, text: r.error } : { ok: true, text: r?.ok ?? "Added." });
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    }
    if (file.current) file.current.value = "";
  });
  if (room < 1) return <p className="text-sm text-ink2">You’re six months ahead already, which is as far as puzzles go.</p>;
  return (
    <>
      <div className="seg self-start" role="group" aria-label="How many puzzles">
        {LENGTHS.map(([v, l]) => <button key={v} type="button" aria-pressed={days === v} onClick={() => setDays(v)}>{l}</button>)}
      </div>
      <span className="flex flex-wrap items-center gap-2">
        <a className="btn btn-lime btn-sm" href={`https://claude.ai/new?q=${encodeURIComponent(prompt)}`} target="_blank" rel="noopener">Generate more puzzles</a>
        <button type="button" className="btn btn-white btn-sm" disabled={busy} onClick={() => file.current?.click()}>{busy ? "Adding…" : "Upload your own"}</button>
        <input ref={file} type="file" accept=".csv,.tsv,.json" className="sr-only" aria-label="Puzzle file" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
      </span>
      <p className="text-[13px] text-ink2">Generating opens Claude with the request ready to send, and uses your own Claude plan. A file needs one row per day, in the same shape as your current puzzles. Rosters and records change, so shorter runs stay more accurate.</p>
      {note && <p role={note.ok ? "status" : "alert"} className={`rounded-[12px] px-3 py-2 text-sm font-semibold ${note.ok ? "bg-[#e4f7d0] text-[#1f4d00]" : "bg-[#ffe1de] text-[#8a1c14]"}`}>{note.text}</p>}
    </>
  );
}
