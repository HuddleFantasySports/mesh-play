// Names of games that already exist. A MESH game can be like one of them, but can't use its exact name.
// Kept free of imports so it can be tested on its own.
const TAKEN = [
  "Wordle", "Krillion", "Kegillion", "Immaculate Grid", "MapTap", "GeoGuessr", "Semantle", "Costcodle", "Really Bad Chess",
  "Poeltl", "Weddle", "Worldle", "Globle", "Heardle", "Framed", "Quordle", "Octordle", "Nerdle", "Spelling Bee", "Connections",
  "Sporcle", "HQ Trivia", "Trivial Pursuit", "Jeopardy", "Wheel of Fortune", "Family Feud", "Sudoku Pad", "Travle", "Bandle", "Contexto", "Redactle", "Cinematrix",
];
const plain = (s: string) => s.normalize("NFD").toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
const names = new Map(TAKEN.map((n) => [plain(n), n]));

/** The existing game whose exact name this title uses, or null. */
export const takenName = (title: string) => names.get(plain(title)) ?? null;
