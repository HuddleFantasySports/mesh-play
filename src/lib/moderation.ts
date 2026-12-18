// The rules of reporting and takedowns, apart from the database so they can be tested alone.
// Browser-safe: the Report button uses the reasons. Keys and hashes are in moderation-keys.ts.

export const REPORT_REASONS = {
  sexual: { label: "Sexual content or nudity", severe: true },
  hate: { label: "Hateful, harassing or bullying", severe: true },
  violence: { label: "Violent or graphic", severe: true },
  personal: { label: "Shares someone's personal information", severe: false },
  scam: { label: "Spam, scam or misleading", severe: false },
  copyright: { label: "Uses someone else's work without permission", severe: false },
  broken: { label: "Broken or has wrong facts", severe: false },
  other: { label: "Something else", severe: false },
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export const REASON_KEYS = Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]];

export const REPORT_LIMITS = {
  /** Reports one connection can send in a day, across all games. */
  perConnectionPerDay: 20,
  /** Different people reporting something severe within a day before the game hides itself for review. */
  autoHideReporters: 3,
  autoHideWindowMs: 24 * 3600_000,
  detailsMax: 600,
};

/** Admin reasons shown to creators are short, plain sentences. */
export const REASON_MAX = 300;

type ReportLike = { reason: string; ipHash: string; createdAt: Date; status: string };

/**
 * Whether a game's open reports should hide it until an admin looks: enough different people
 * reporting something severe within the window, counting only reports since the last review.
 */
export function shouldAutoHide(reports: ReportLike[], opts: { now?: Date; reviewedAt?: Date | null } = {}) {
  const now = opts.now ?? new Date();
  const since = Math.max(now.getTime() - REPORT_LIMITS.autoHideWindowMs, opts.reviewedAt?.getTime() ?? 0);
  const reporters = new Set(
    reports
      .filter((r) => r.status === "open" && r.createdAt.getTime() > since && REPORT_REASONS[r.reason as ReportReason]?.severe)
      .map((r) => r.ipHash),
  );
  return reporters.size >= REPORT_LIMITS.autoHideReporters;
}

/** How urgent a game's open reports are, for ordering the admin queue: severe first, then by how many people reported. */
export function urgency(reports: { reason: string; ipHash: string }[]) {
  const severe = new Set(reports.filter((r) => REPORT_REASONS[r.reason as ReportReason]?.severe).map((r) => r.ipHash)).size;
  const people = new Set(reports.map((r) => r.ipHash)).size;
  return severe * 100 + people;
}

/** Admin account ids, from ADMIN_USER_IDS (comma separated). Ids, not emails: emails aren't verified yet. */
export function adminIds(raw = process.env.ADMIN_USER_IDS ?? "") {
  return new Set(raw.split(",").map((s) => s.trim()).filter(Boolean));
}

/** What a creator is told about a game MESH took down. */
export function takenDownMessage(g: { title: string; removedReason: string | null }) {
  const why = g.removedReason ? `: ${g.removedReason.replace(/[.\s]+$/, "")}.` : ".";
  return `MESH took "${g.title}" down${why} It can't be changed or published while it's down. If you think this is a mistake, contact the MESH team.`;
}
