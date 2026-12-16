import type { Check } from "./checks";

/** An error whose message is safe and useful to show the creator (and their AI). */
export class GameError extends Error {
  constructor(message: string, readonly checks?: Check[]) { super(message); }
}
