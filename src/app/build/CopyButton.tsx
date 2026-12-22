"use client";
import { useState } from "react";

export function CopyButton({ text, label = "Copy", className = "btn btn-soft btn-sm shrink-0" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* select manually */ }
      }}
      className={className}
    >
      {done ? "Copied" : label}
    </button>
  );
}
