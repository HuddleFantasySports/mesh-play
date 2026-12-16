import { APP_URL } from "./env";
import { KIT_JS } from "./kit";

// The kit is inlined so a game never waits on (or fails to load) a second file.
// data: for live games, the data set versions pinned at publish. They go in data URLs so a new publish is never served from an old cache.
// key: a draft's preview key, which the kit sends with preview data requests.
export type FrameConfig = { id: string | null; stage: "live" | "preview"; version: number | null; data?: Record<string, number> | null; key?: string };
/** A short key for a published game's code and data versions, used in its frame URL so each publish gets fresh caches. */
export const releaseKey = (version: number, data: Record<string, number> | null) =>
  [version, ...Object.entries(data ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([name, v]) => `${name}.${v}`)].join("-");
export const kitScript = (config: FrameConfig) =>
  KIT_JS.replace("__MESH_API__", () => APP_URL).replace("__MESH_CONFIG__", () => JSON.stringify(config).replace(/</g, "\\u003c"));
const kitTag = (config: FrameConfig) => `<script>${kitScript(config)}</script>`;
const KIT_SRC_TAG = /<script[^>]+src=["'][^"']*\/kit\/v1\.js["'][^>]*>\s*<\/script>/gi;

/**
 * Serves a creator's game as its own sandboxed document. The CSP `sandbox`
 * directive gives it an opaque origin: it can't read MESH cookies, storage or
 * pages, and can only reach the MESH data API and a few script CDNs.
 */
/** The game document with the kit inlined first thing in <head> (any <script src=".../kit/v1.js"> it added is dropped). */
export function gameDocument(html: string, config: FrameConfig) {
  const stripped = html.replace(KIT_SRC_TAG, "");
  const tag = kitTag(config);
  return /<head[^>]*>/i.test(stripped) ? stripped.replace(/<head[^>]*>/i, (m) => `${m}${tag}`) : tag + stripped;
}

export function gameFrameResponse(html: string, opts: { cache: boolean; config: FrameConfig }) {
  const doc = gameDocument(html, opts.config);
  const csp = [
    "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox",
    "default-src 'none'",
    `script-src 'unsafe-inline' ${APP_URL} https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com`,
    "style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "font-src https://fonts.gstatic.com data:",
    "img-src * data: blob:",
    "media-src * data: blob:",
    `connect-src ${APP_URL}`,
    `frame-ancestors ${APP_URL}`,
  ].join("; ");
  return new Response(doc, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": csp,
      "x-content-type-options": "nosniff",
      "cache-control": opts.cache ? "public, s-maxage=60, stale-while-revalidate=600" : "no-store",
    },
  });
}
