export type GameStatus = { status: "draft" | "published" | "removed"; built: boolean; unpublishedChanges?: boolean; hasChanges?: boolean };

/** Live / Live, changes waiting / Draft / Planned, in words and colour. */
export function StatusPill({ g }: { g: GameStatus }) {
  const changes = g.unpublishedChanges ?? g.hasChanges;
  const [text, cls] =
    g.status === "published" ? (changes ? ["Live · changes waiting", "bg-sun"] : ["Live", "bg-lime"])
    : g.status === "removed" ? ["Taken down by MESH", "bg-[#ffe1de] text-[#8a1c14]"]
    : !g.built ? ["Planned", "bg-lilac"]
    : ["Draft", "bg-surf"];
  return <span className={`pill shrink-0 ${cls}`}>{text}</span>;
}
