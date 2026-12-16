// How a data save lands: a new version, or more rows in an upload that's still arriving.
// Kept free of imports so it can be tested on its own.

/** A batch upload stays open this long after its last batch. */
export const BATCH_WINDOW_MINUTES = 30;

export type LatestVersion = {
  version: number;
  batchId: string | null;
  /** The newest batch of this version arrived within the batch window. */
  recent: boolean;
  /** This exact version is the one players get (pinned by the last publish). */
  pinned: boolean;
};

export type SavePlan =
  /** Add the rows to the latest version (an open batch upload that isn't live). */
  | { kind: "add" }
  /** Store a new version: the latest version's rows plus the new ones ("keep"), or only the new ones ("fresh"). */
  | { kind: "new"; start: "keep" | "fresh" }
  | { kind: "error"; message: string };

export function planSave(latest: LatestVersion | null, input: { mode: "replace" | "append"; batchId?: string }): SavePlan {
  if (latest && input.batchId && latest.batchId === input.batchId) {
    // A late batch must never start a version with only its own rows: that would drop everything sent before it.
    if (!latest.recent) {
      return {
        kind: "error",
        message:
          `The upload with batchId "${input.batchId}" stopped more than ${BATCH_WINDOW_MINUTES} minutes ago, so this batch wasn't added. ` +
          `Send the whole data set again with a new batchId.`,
      };
    }
    // The live version is never changed in place: the rest of the upload goes into a new draft version.
    return latest.pinned ? { kind: "new", start: "keep" } : { kind: "add" };
  }
  return { kind: "new", start: input.mode === "append" && latest ? "keep" : "fresh" };
}
