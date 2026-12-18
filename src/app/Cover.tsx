import { coverArtSvg, coverImageUrl, resolveCover } from "@/lib/cover";

/**
 * A game's cover: the creator's image, or its colour and sports pattern, with its name on art
 * covers. It fills its box, so the parent sets the size. "mini" leaves the name off for small
 * thumbnails. Pass the game's stored cover; without one, the game gets the cover picked from its id.
 */
export function Cover({ id, title, cover, previewKey, mini = false, className = "" }: { id: string; title: string; cover?: unknown; previewKey?: string; mini?: boolean; className?: string }) {
  const c = resolveCover(id, cover);
  const long = title.length > 26;
  return (
    <div aria-hidden={mini || undefined} className={`relative overflow-hidden ${className}`} style={{ background: c.bg, color: c.fg, containerType: "inline-size" }}>
      {c.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small, already-sized image from MESH itself
        <img src={coverImageUrl("", id, c.image, previewKey)} alt={mini ? "" : title} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <svg aria-hidden="true" viewBox="0 0 220 220" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 h-full w-full" dangerouslySetInnerHTML={{ __html: coverArtSvg(c.pattern, c.fg, c.accent) }} />
          {!mini && (
            <span className={`d absolute inset-x-0 bottom-0 line-clamp-3 p-[7%] ${long ? "text-[clamp(18px,9cqw,30px)]" : "text-[clamp(22px,13cqw,44px)]"}`}>
              {title}
            </span>
          )}
        </>
      )}
    </div>
  );
}
