"use client";
import { MONTHS } from "@/lib/age";

/** Birth month and year pickers. Neutral on purpose: no hint of what age MESH is looking for. */
export function BirthFields({ month, year, onMonth, onYear }: { month: string; year: string; onMonth: (v: string) => void; onYear: (v: string) => void }) {
  const now = new Date().getFullYear();
  const years = Array.from({ length: 101 }, (_, i) => now - i);
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-ink2">When were you born?</legend>
      <div className="grid grid-cols-[3fr_2fr] gap-2">
        <select aria-label="Birth month" required value={month} onChange={(e) => onMonth(e.target.value)} className="field text-ink">
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select aria-label="Birth year" required value={year} onChange={(e) => onYear(e.target.value)} className="field text-ink">
          <option value="">Year</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </fieldset>
  );
}
