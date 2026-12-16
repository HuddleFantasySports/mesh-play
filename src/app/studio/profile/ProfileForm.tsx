"use client";
import { useActionState, useState } from "react";
import { updateProfile } from "../actions";

export function ProfileForm({ handle, bio, origin }: { handle: string; bio: string; origin: string }) {
  const [state, run, pending] = useActionState(updateProfile, null);
  const [h, setH] = useState(handle);
  const [b, setB] = useState(bio);
  const shown = h.trim().replace(/^@/, "").toLowerCase();
  return (
    <form action={run} className="card flex max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink2">
        Handle
        <span className="flex items-center rounded-[14px] bg-surf pl-4">
          <span className="text-[17px] font-bold text-ink2">@</span>
          <input name="handle" value={h} onChange={(e) => setH(e.target.value)} required minLength={3} maxLength={21} pattern="@?[A-Za-z0-9_]{3,20}" autoComplete="off" spellCheck={false} className="field !bg-transparent !pl-1 text-ink" aria-describedby="handle-help" />
        </span>
        <span id="handle-help" className="font-medium">3 to 20 letters, numbers or underscores. Your page: {origin}/u/{shown || "you"}</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink2">
        Bio <span className="font-medium">(optional, {160 - b.length} left)</span>
        <textarea name="bio" value={b} onChange={(e) => setB(e.target.value.slice(0, 160))} rows={2} className="rounded-[14px] bg-surf px-4 py-3 text-[17px] text-ink" placeholder="Packers fan. Daily NFL history games." />
      </label>
      <p className="text-[13px] text-ink2">Your handle and bio are public: they show on your games and your page. Your name and email are never shown.</p>
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="btn">{pending ? "Saving…" : "Save"}</button>
        {handle && (
          <button name="clear" value="1" disabled={pending} formNoValidate className="btn btn-white !shadow-[inset_0_0_0_1.5px_var(--color-line)]">Remove my handle</button>
        )}
      </div>
      {state?.error && <p role="alert" className="rounded-[12px] bg-[#ffe1de] px-3 py-2 text-sm font-semibold text-[#8a1c14]">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-[12px] bg-[#e4f7d0] px-3 py-2 text-sm font-semibold text-[#1f4d00]">{state.ok}</p>}
    </form>
  );
}
