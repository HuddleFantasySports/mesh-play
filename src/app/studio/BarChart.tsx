"use client";
import { useState } from "react";

export type Bar = { key: string; label: string; value: number; detail?: string };

/** A nice axis maximum and step for 0..max: 1, 2 or 5 times a power of ten. */
function axis(max: number) {
  if (max <= 0) return { top: 4, step: 1 };
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
  return { top: Math.ceil(max / step) * step, step };
}

const fmt = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : String(n));

/**
 * One series of bars (plays per day, players per score band). Thin rounded bars on a baseline, a faint grid,
 * the peak labelled, a tooltip on hover or focus, and the numbers as a table for screen readers and anyone who wants them.
 */
export function BarChart(props: { title: string; bars: Bar[]; unit: string; height?: number; color?: string; firstLabel?: string; lastLabel?: string }) {
  const { bars, unit } = props;
  const height = props.height ?? 220;
  const color = props.color ?? "var(--color-green)";
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...bars.map((b) => b.value));
  const { top, step } = axis(max);
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const peak = max > 0 ? bars.findIndex((b) => b.value === max) : -1;
  const shown = hover ?? null;
  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="relative mt-5 flex" style={{ height }}>
        <div className="relative w-10 shrink-0 text-right text-[11px] font-semibold text-ink2" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 -translate-y-1/2 tabular-nums" style={{ bottom: `${(t / top) * 100}%` }}>{fmt(t)}</span>
          ))}
        </div>
        <div className="relative flex-1" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <i key={t} aria-hidden="true" className="absolute inset-x-0 block h-px bg-line" style={{ bottom: `${(t / top) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]" role="img" aria-label={`${props.title}. Highest: ${max} ${unit}${peak >= 0 ? ` on ${bars[peak].label}` : ""}.`}>
            {bars.map((b, i) => (
              <button
                key={b.key}
                type="button"
                className="relative flex h-full min-w-0 flex-1 items-end focus-visible:outline-offset-0"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${b.label}: ${b.value} ${unit}${b.detail ? `, ${b.detail}` : ""}`}
              >
                <span
                  className="block w-full rounded-t-[4px] transition-opacity"
                  style={{ height: b.value > 0 ? `max(2px, ${(b.value / top) * 100}%)` : 0, background: color, opacity: shown === null || shown === i ? 1 : 0.45 }}
                />
                {i === peak && shown === null && (
                  <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold tabular-nums" style={{ bottom: `calc(${(b.value / top) * 100}% + 4px)` }}>{fmt(b.value)}</span>
                )}
              </button>
            ))}
          </div>
          {shown !== null && (
            <div
              role="status"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[10px] bg-ink px-2.5 py-1.5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(0,0,0,.2)]"
              style={{ left: `${((shown + 0.5) / bars.length) * 100}%`, top: `calc(${100 - (bars[shown].value / top) * 100}% - 6px)` }}
            >
              {bars[shown].label} · {bars[shown].value.toLocaleString()} {unit}
              {bars[shown].detail ? <span className="block font-semibold text-[#B9BDC6]">{bars[shown].detail}</span> : null}
            </div>
          )}
        </div>
      </div>
      <div className="flex justify-between pl-10 text-[11px] font-semibold text-ink2" aria-hidden="true">
        <span>{props.firstLabel ?? bars[0]?.label}</span>
        <span>{props.lastLabel ?? bars[bars.length - 1]?.label}</span>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-[13px] font-bold text-ink2">Show as a table</summary>
        <table className="mt-2 w-full text-left text-[13px]">
          <thead><tr className="text-ink2"><th className="py-1 font-bold">{props.title}</th><th className="py-1 text-right font-bold">{unit}</th></tr></thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.key} className="border-t border-line"><td className="py-1">{b.label}{b.detail ? ` (${b.detail})` : ""}</td><td className="py-1 text-right tabular-nums">{b.value.toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
