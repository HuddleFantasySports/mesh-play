"use client";
import type { Round } from "./PlaySession";

// A round's share link carries the score, so whoever opens it sees "beat 34" and the card in the link preview.
// The line is the game's own result squares, when they're short enough for the card.

export function resultLine(summary: string) {
  const first = summary.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return [...first].length <= 16 ? first : "";
}

export function challengeUrl(base: string, r: Round) {
  const u = new URL(base);
  u.searchParams.set("s", String(r.score));
  if (r.maxScore) u.searchParams.set("m", String(r.maxScore));
  u.searchParams.set("d", r.day);
  const line = resultLine(r.summary);
  if (line) u.searchParams.set("l", line);
  return u.toString();
}

export function cardUrl(slug: string, r: Round | null) {
  if (!r) return `/g/${slug}/card`;
  const q = new URLSearchParams({ s: String(r.score) });
  if (r.maxScore) q.set("m", String(r.maxScore));
  const line = resultLine(r.summary);
  if (line) q.set("l", line);
  return `/g/${slug}/card?${q}`;
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/** Shares text and link, with the card image where the device can share files. Falls back to copying. */
export async function shareRound(o: { text: string; url: string; card?: string; fileName?: string }): Promise<ShareOutcome> {
  const text = o.text.trim();
  const full = `${text}\n${o.url}`.trim();
  try {
    if (o.card && navigator.canShare) {
      const blob = await fetch(o.card).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))));
      const file = new File([blob], o.fileName ?? "mesh.png", { type: blob.type || "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: full });
        return "shared";
      }
    }
    if (navigator.share) {
      await navigator.share({ text: full });
      return "shared";
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    // Not allowed or the card failed: copy instead.
  }
  try {
    await navigator.clipboard.writeText(full);
    return "copied";
  } catch {
    return "failed";
  }
}
