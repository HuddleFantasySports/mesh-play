"use client";
import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* select manually */ }
      }}
      className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-black"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
