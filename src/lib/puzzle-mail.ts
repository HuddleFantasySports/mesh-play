// The words of a puzzle warning. Kept free of imports so it can be tested on its own.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const label = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

export function puzzleWarning(g: { title: string; end: string; daysLeft: number; link: string }) {
  const title = g.title.replace(/\s+/g, " ");
  const when = g.daysLeft === 0 ? "today" : g.daysLeft === 1 ? "tomorrow" : `in ${g.daysLeft} days`;
  const subject = g.daysLeft === 0 ? `Today is ${title}'s last puzzle` : `${title} runs out of puzzles ${when}`;
  const lead = `${title}'s last puzzle is ${when === "today" ? "today" : `${when}, on ${label(g.end)}`}. After that the game comes off MESH until you add more.`;
  const text = `${lead}\n\nGenerate more puzzles: ${g.link}\n\nIt takes a few minutes, and players won't miss a day.`;
  const html = `<div style="font:16px/1.5 system-ui,sans-serif;color:#1d1d1f;max-width:480px"><p>${esc(lead)}</p><p><a href="${esc(g.link)}" style="display:inline-block;background:#c6f432;color:#0b0c0e;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none">Generate more puzzles</a></p><p style="color:#5e5e63">It takes a few minutes, and players won't miss a day.</p></div>`;
  return { subject, text, html };
}

/** What a creator tells their AI to get more puzzles. */
export const morePuzzlesPrompt = (g: { id: string; title: string }, days: number, from: string) =>
  `Open MESH and generate ${days} more days of puzzles for my game "${g.title}" (gameId ${g.id}), starting ${from}. Check every answer, then tell me what's new and get it ready to publish.`;
