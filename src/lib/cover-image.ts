// Checks on cover images creators upload. Kept apart from the database code so it can be tested alone.

export const MAX_COVER_BYTES = 400_000;
const TYPES: Record<string, (b: Buffer) => boolean> = {
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
};

/** Checks an uploaded cover image: a real WebP, JPEG or PNG of at most 400 KB. */
export function checkCoverImage(mime: string, base64: string, fail: (message: string) => never): Buffer {
  const test = TYPES[mime];
  if (!test) fail("Covers can be WebP, JPEG or PNG images.");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) fail("That image didn't come through. Try again.");
  const buf = Buffer.from(base64, "base64");
  if (!buf.length) fail("That image is empty.");
  if (buf.length > MAX_COVER_BYTES) fail("That image is too big. Covers can be up to 400 KB.");
  if (!test(buf)) fail("That file isn't the kind of image it says it is.");
  return buf;
}
