"use client";
import { useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* select manually */ }
      }}
      className="btn shrink-0 !h-[46px] !rounded-[14px]"
    >
      {done ? "Copied" : label}
    </button>
  );
}
