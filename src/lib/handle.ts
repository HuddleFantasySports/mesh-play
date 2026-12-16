// Creator handles: @name in links (/u/name) and on games. Kept free of imports so it can be tested on its own.

export const HANDLE = /^[a-z0-9_]{3,20}$/;

// Names that would read as MESH itself, or collide with pages.
const RESERVED = new Set([
  "admin", "administrator", "mesh", "meshgames", "meshplay", "meshleagues", "official", "support", "help", "team", "staff", "moderator", "mod",
  "studio", "build", "login", "logout", "signin", "signup", "api", "me", "you", "settings", "profile", "games", "game", "play", "preview", "about", "terms", "privacy", "null", "undefined",
]);

/** A handle as typed ("@Slant_Route ") made canonical, or an error to show. */
export function checkHandle(input: string): { handle: string } | { error: string } {
  const handle = input.trim().replace(/^@/, "").toLowerCase();
  if (handle.length < 3) return { error: "Handles are at least 3 characters." };
  if (handle.length > 20) return { error: "Handles are at most 20 characters." };
  if (!HANDLE.test(handle)) return { error: "Use letters, numbers and underscores only." };
  if (RESERVED.has(handle) || /^mesh/.test(handle)) return { error: "That handle is reserved. Try another." };
  return { handle };
}

export function cleanBio(input: string) {
  return input.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
}
