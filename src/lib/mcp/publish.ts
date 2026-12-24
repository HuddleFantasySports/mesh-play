// Wording for the publish handshake. Kept free of imports so it can be tested on its own.

export type Account = { name: string; email: string };

export const accountLabel = (a: Account) => `${a.name} (${a.email})`;

type PublishTarget = {
  title: string;
  status: string;
  currentVersion: number;
  publishedVersion: number | null;
  play: string;
  /** The creator already ticked the rights box for this game. */
  rightsConfirmed: boolean;
};

/** What the AI must show the creator before a game goes public. Nothing is published by this step. */
export function publishConfirmation(game: PublishTarget, account: Account) {
  const v = game.currentVersion;
  const live = game.status === "published" ? game.publishedVersion : null;
  const effect =
    live === null
      ? "This makes the game public at its play link and lists it in the MESH feed."
      : live === v
        ? `Version ${v} is already live, so publishing again changes nothing.`
        : `Version ${live} is live now. Publishing replaces it with version ${v}.`;
  return {
    published: false,
    account: accountLabel(account),
    title: game.title,
    version: v,
    play: game.play,
    effect,
    next:
      `Nothing is public yet. The MESH window shows the creator what goes live, with a Go live button. ` +
      (game.rightsConfirmed
        ? `If they say yes in the chat instead, call publish_game again with confirmed: true. `
        : `They have to tick a box there first, confirming they have the rights to the names and images in the game. Only they can tick it, so don't try to publish for them. `) +
      `If it's the wrong account, don't publish: they should disconnect MESH in their AI app and connect again, ` +
      `using "Not you?" on the MESH connect screen to sign in to the right account.`,
  };
}

/** Told to the AI after a game goes live, so it can explain how to look after the game. */
export const AFTER_PUBLISH =
  "Give the creator the play link to share. Then tell them how to manage it from this chat: " +
  "ask to see their games and play counts (list_my_games); ask for changes (update_game saves a new draft version, " +
  "and players keep seeing the live version until they say publish again); ask which MESH account they're using (get_account).";
