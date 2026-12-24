// What MESH tools send to MESH Studio (the in-chat app) as structuredContent. Shared by the
// server (src/lib/mcp) and the view (src/studio), so it imports nothing at runtime.
import type { Check } from "../lib/checks";
import type { DataReport } from "../lib/data-report";
import type { PuzzleState } from "../lib/puzzles";

export type Account = { name: string; email: string };

export type DataSetSummary = {
  name: string;
  description: string;
  version: number;
  live: number | null;
  rows: number;
  bytes: number;
  release: "all" | "daily";
  keyField: string | null;
  updatedAt: string;
};

export type GameDetail = {
  id: string;
  title: string;
  description: string;
  status: "draft" | "published" | "removed";
  built: boolean;
  version: number;
  publishedVersion: number | null;
  /** The cover picked in MESH Studio (lib/cover.ts CoverSpec), or null for the default. */
  cover: unknown;
  plan: { pitch: string; howToPlay: string[]; cadence: "daily" | "unlimited"; datasets: { name: string; description: string }[]; locked?: string[] } | null;
  play: string;
  preview: string;
  /** Secret key for the game's draft: test plays, draft code and draft data need it. */
  previewKey: string;
  plays: number;
  changes: { codeChanged: boolean; dataChanges: { name: string; version: number; live: number | null; rows: number }[]; any: boolean };
  data: DataSetSummary[];
  /** How long players' puzzles last (live games on daily data), and the last day in the newest saved puzzles. */
  puzzles: PuzzleState | null;
  savedPuzzlesEnd: string | null;
  /** Whether MESH can email the creator before puzzles run out (lib/mail.ts). */
  emailsWarnings: boolean;
  /** The creator already ticked the rights box for this game. */
  rightsConfirmed: boolean;
  /** The Design step: what the creator said about the look, the design they chose, and how many rounds there have been. */
  design: { brief: string; chosen: { id: string; title: string; skill: string; skillName: string } | null; rounds: number };
};

/** One design of a round, without its screen (MESH Studio loads that from the design route). */
export type DesignCard = {
  id: string;
  round: number;
  slot: number;
  skill: string;
  skillName: string;
  by: string;
  title: string;
  notes: string;
  theme: string | null;
  chosen: boolean;
};
export type DesignRound = {
  round: number;
  rounds: number;
  brief: string;
  designs: DesignCard[];
  /** The design this round was made from, and what the creator asked to change, if anything. */
  parent: DesignCard | null;
  request: string | null;
  chosen: DesignCard | null;
};

export type GameListItem = {
  id: string;
  title: string;
  description: string;
  status: "draft" | "published" | "removed";
  built: boolean;
  version: number;
  publishedVersion: number | null;
  cadence: "daily" | "unlimited" | null;
  plays: number;
  unpublishedChanges: boolean;
  updatedAt: string;
  play: string;
  preview: string;
  cover?: unknown;
  /** Why MESH took the game down ("" if no reason was given), or null when it's not taken down. */
  removedReason?: string | null;
};

export type Stats = {
  gameId: string;
  title: string;
  allTimePlays: number;
  testPlays: number;
  /** Live plays in the last 90 days that didn't count, by why (repeat plays, the creator's own...). */
  notCounted: { reason: string; label: string; plays: number }[];
  last90Days: {
    plays: number;
    players: number;
    returningPlayers: number;
    averageScore: number | null;
    today: { day: string; plays: number; players: number };
    days: { day: string; plays: number; players: number }[];
    scoreSpread: number[];
  };
  recent: { day: string | null; score: number | null; maxScore: number | null; summary: string | null; at: string }[];
};

export type Version = { version: number; note: string; createdAt: string; bytes: number; live: boolean; current: boolean };

export type DataRows = Omit<DataSetSummary, "rows" | "updatedAt"> & {
  rowCount: number;
  report: DataReport;
  offset: number;
  rows: Record<string, unknown>[];
  note: string;
  createdAt: string;
};

export type SavedData = { name: string; version: number; live: number | null; added: number; release: "all" | "daily"; report: DataReport };

/** A question MESH Studio asks the creator for the AI, with choices to tap. */
export type Question = { id: string; question: string; options: string[]; other: boolean };

/** A step of work the AI reports while it's busy, shown live in MESH Studio. */
export type ProgressStep = { label: string; status: "done" | "doing" | "todo"; detail?: string };
export type Progress = { title: string; steps: ProgressStep[]; estimateSeconds: number | null; rows?: { done: number; total: number } | null };

/** A suggestion before building: what to swap, and why. The creator can turn each one off. */
export type Nudge = { swap: string; reason: string };
/** A quick reply under a message; an idea to pick has a line of detail. */
export type Choice = { label: string; detail?: string };

export type StudioPayload =
  | { view: "say"; account: Account; text: string; choices: Choice[] }
  | { view: "creator"; account: Account; text: string; localId?: string; suggestions?: { taken: string[]; declined: string[] } }
  | ({ view: "progress"; account: Account } & Progress)
  | { view: "start"; account: Account; idea: string | null; games: GameListItem[] }
  | { view: "questions"; account: Account; intro: string | null; questions: Question[]; nudges?: Nudge[] }
  | { view: "home"; account: Account; games: GameListItem[] }
  | { view: "plan"; account: Account; game: GameDetail }
  | { view: "designs"; account: Account; game: GameDetail; round: DesignRound | null }
  | { view: "game"; account: Account; game: GameDetail; checks?: Check[]; saved?: { version: number } }
  | { view: "data"; account: Account; game: GameDetail; saved: SavedData }
  | { view: "publish"; account: Account; game: GameDetail; effect: string }
  | { view: "published"; account: Account; game: GameDetail }
  | { view: "stats"; account: Account; game: GameDetail; stats: Stats }
  | { view: "rows"; account: Account; game: GameDetail; dataset: DataRows }
  | { view: "versions"; account: Account; game: GameDetail; versions: Version[] };

/** One entry in the MESH window's conversation. */
export type ThreadEvent = { seq: number; at: string; payload: StudioPayload };
