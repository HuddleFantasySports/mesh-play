"use client";
import { useState } from "react";
import { BirthFields } from "./BirthFields";
import { saveAgeAction } from "./actions";

/** The age question for accounts that haven't answered it (Google sign-ups, accounts from before it existed). */
export function AgeForm({ next }: { next: string }) {
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await saveAgeAction(year, month);
    setBusy(false);
    if (r.ok) return void (window.location.href = next);
    if (r.blocked) return setDone(r.error);
    setError(r.error);
  }

  if (done) return <p role="status" className="rounded-[14px] bg-surf px-4 py-3 font-semibold">{done}</p>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <BirthFields month={month} year={year} onMonth={setMonth} onYear={setYear} />
      {error && <p role="alert" className="rounded-[14px] bg-[#ffe1de] px-3.5 py-2.5 text-sm font-semibold text-[#8a1c14]">{error}</p>}
      <button disabled={busy || !month || !year} className="btn mt-1 !h-14 text-base">{busy ? "One sec…" : "Continue"}</button>
    </form>
  );
}
