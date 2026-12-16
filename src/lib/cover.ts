// Each game gets a colour block, as game covers do on MESH. Picked from its id so a game
// keeps the same colour everywhere (site, MESH Studio, share cards).
export const COVERS: [bg: string, fg: string][] = [
  ["#087F45", "#fff"],
  ["#FF6B2C", "#0E0F12"],
  ["#3F5BFF", "#fff"],
  ["#FFD43B", "#0E0F12"],
  ["#B8A4FF", "#0E0F12"],
  ["#0E0F12", "#CCF34A"],
  ["#E5392F", "#fff"],
  ["#16213E", "#fff"],
];

export function coverColors(id: string): { bg: string; fg: string; light: boolean } {
  let x = 0;
  for (const c of id) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  const [bg, fg] = COVERS[x % COVERS.length];
  return { bg, fg, light: fg !== "#fff" && bg !== "#0E0F12" };
}
