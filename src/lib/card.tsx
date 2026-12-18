import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { resolveCover } from "./cover";

// Share cards and link previews: the game's colour block, its name and, after a round, the score.
// 1200x630 so the same picture works as a link preview and as an image in the group chat.

let fonts: Promise<{ name: string; data: Buffer; weight: 800 | 600 }[]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(join(process.cwd(), "src/assets/archivo-expanded-800.ttf")).then((data) => ({ name: "Archivo", data, weight: 800 as const })),
    readFile(join(process.cwd(), "src/assets/schibsted-600.ttf")).then((data) => ({ name: "Schibsted", data, weight: 600 as const })),
  ]));

export type CardInput = {
  gameId: string;
  title: string;
  /** The game's stored cover, and its uploaded image as a data URL if it has one. */
  cover?: unknown;
  image?: string;
  /** A round's score; without one the card is the game's plain cover. */
  score?: number;
  maxScore?: number;
  /** The game's own result line, like "🟩🟩🟨⬛". */
  line?: string;
  host: string;
};

export async function renderCard(c: CardInput) {
  const col = resolveCover(c.gameId, c.cover);
  const ink = "#0E0F12";
  const lines = col.light ? "rgba(14,15,18,.07)" : "rgba(255,255,255,.14)";
  const hasScore = typeof c.score === "number";
  const squares = resultSquares(c.line);
  // Emoji would make the renderer download artwork mid-request; titles are plain words anyway.
  const title = c.title.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim() || "MESH game";
  const titleSize = title.length > 22 ? 64 : title.length > 14 ? 80 : 96;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 64, background: col.bg, color: col.fg, fontFamily: "Schibsted", position: "relative" }}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <div key={i} style={{ position: "absolute", top: 0, bottom: 0, left: i * 133, width: 6, background: lines }} />)}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", width: 40, gap: 4 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ width: 18, height: 18, borderRadius: 5, background: i === 3 ? "#C6F432" : col.light ? ink : "#fff", border: i === 3 ? `2px solid ${ink}` : "none" }} />
            ))}
          </div>
          <div style={{ fontFamily: "Archivo", fontSize: 34, letterSpacing: -1 }}>MESH</div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "space-between", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: hasScore ? 600 : 1000 }}>
            <div style={{ fontFamily: "Archivo", fontSize: titleSize, lineHeight: 0.95, letterSpacing: -2 }}>{title}</div>
            <div style={{ fontSize: 32, opacity: 0.85 }}>{hasScore ? "Can you beat it?" : "Play in seconds. No account needed."}</div>
          </div>
          {!hasScore && c.image && (
            // eslint-disable-next-line @next/next/no-img-element -- rendered to a picture, not a page
            <img src={c.image} width={330} height={330} alt="" style={{ borderRadius: 28, boxShadow: "0 30px 80px rgba(0,0,0,.25)" }} />
          )}
          {hasScore && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, background: "#fff", color: ink, borderRadius: 40, padding: "36px 44px", minWidth: 380, boxShadow: "0 30px 80px rgba(0,0,0,.25)" }}>
              <div style={{ fontSize: 26, color: "#5A5F69" }}>Today’s score</div>
              <div style={{ display: "flex", alignItems: "baseline", fontFamily: "Archivo", letterSpacing: -2 }}>
                <span style={{ fontSize: 128, lineHeight: 1 }}>{c.score}</span>
                {c.maxScore ? <span style={{ fontSize: 54, marginLeft: 8, color: "#5A5F69" }}>/{c.maxScore}</span> : null}
              </div>
              {squares.length ? (
                <div style={{ display: "flex", gap: 8 }}>
                  {squares.map((color, i) => <div key={i} style={{ width: 40, height: 40, borderRadius: 9, background: color, border: color === "#FFFFFF" ? "2px solid #DDE0E5" : "none" }} />)}
                </div>
              ) : null}
            </div>
          )}
        </div>
        <div style={{ display: "flex", marginTop: 36, fontSize: 26, opacity: 0.8 }}>{`Play free at ${c.host}`}</div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await loadFonts() },
  );
}


// Result lines are coloured squares (🟩🟨⬛). Drawing them ourselves keeps the card from downloading emoji art on every request.
const SQUARES: Record<string, string> = {
  "🟩": "#12A35C", "🟨": "#FFD43B", "🟧": "#FF6B2C", "🟥": "#E5392F", "🟦": "#3F5BFF", "🟪": "#B8A4FF", "🟫": "#8B5A2B", "⬛": "#0E0F12", "⬜": "#FFFFFF",
};
export function resultSquares(line?: string) {
  if (!line) return [];
  const out: string[] = [];
  for (const { segment } of new Intl.Segmenter().segment(line)) {
    const base = segment.replace(/\uFE0F/g, "");
    if (SQUARES[base]) out.push(SQUARES[base]);
  }
  return out.slice(0, 12);
}
