import { coverColors, coverPattern, type Pattern } from "@/lib/cover";

/**
 * A game's cover: its colour, a sports pattern and its name. It fills its box, so the parent
 * sets the size. "mini" leaves the name off for small thumbnails.
 */
export function Cover({ id, title, mini = false, className = "" }: { id: string; title: string; mini?: boolean; className?: string }) {
  const c = coverColors(id);
  const p = coverPattern(id);
  const long = title.length > 26;
  return (
    <div aria-hidden={mini || undefined} className={`relative overflow-hidden ${className}`} style={{ background: c.bg, color: c.fg, containerType: "inline-size" }}>
      <svg aria-hidden="true" viewBox="0 0 220 220" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 h-full w-full">
        <Art p={p} fg={c.fg} accent={c.accent} />
      </svg>
      {!mini && (
        <span className={`d absolute inset-x-0 bottom-0 line-clamp-3 p-[7%] ${long ? "text-[clamp(18px,9cqw,30px)]" : "text-[clamp(22px,13cqw,44px)]"}`}>
          {title}
        </span>
      )}
    </div>
  );
}

function Art({ p, fg, accent }: { p: Pattern; fg: string; accent: string }) {
  switch (p) {
    case "clues":
      return (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={16 + i * 24} y={18} width={18} height={18} rx={3.5} fill={i < 2 ? accent : "none"} stroke={i < 2 ? "none" : fg} strokeOpacity={i === 2 ? 0.9 : 0.4} strokeWidth={2} />
          ))}
          <text x={206} y={128} textAnchor="end" fontFamily="var(--font-display), sans-serif" fontWeight={900} fontSize={136} fill={accent} opacity={0.9}>?</text>
        </g>
      );
    case "field":
      return (
        <g stroke={fg} strokeOpacity={0.25} strokeWidth={2}>
          {[22, 66, 110, 154, 198].map((x) => <line key={x} x1={x} y1={0} x2={x} y2={220} />)}
          <g fill={fg} fillOpacity={0.3} stroke="none" fontFamily="var(--font-display), sans-serif" fontWeight={800} fontSize={15}>
            <text x={56} y={30}>20</text><text x={100} y={30}>30</text><text x={144} y={30}>40</text>
          </g>
          <ellipse cx={154} cy={82} rx={22} ry={13} fill={accent} fillOpacity={0.9} stroke="none" transform="rotate(-25 154 82)" />
        </g>
      );
    case "grid":
      return (
        <g fill="none" stroke={fg} strokeWidth={2.5}>
          {[0, 1, 2].flatMap((r) => [0, 1, 2].map((col) => (
            <rect key={`${r}${col}`} x={70 + col * 30} y={22 + r * 30} width={26} height={26} rx={4} fill={(r + col) % 3 === 0 ? accent : "none"} stroke={(r + col) % 3 === 0 ? "none" : fg} strokeOpacity={0.7} />
          )))}
        </g>
      );
    case "rings":
      return (
        <g fill="none" stroke={accent} strokeWidth={6} strokeOpacity={0.9}>
          <circle cx={84} cy={64} r={30} /><circle cx={136} cy={64} r={30} /><circle cx={110} cy={98} r={30} />
        </g>
      );
    case "stripes":
      return (
        <g>
          <rect y={62} width={220} height={12} fill={accent} />
          <rect y={80} width={220} height={5} fill={fg} fillOpacity={0.6} />
          <rect y={91} width={220} height={12} fill={accent} />
        </g>
      );
    case "court":
      return (
        <g fill="none" stroke={fg} strokeOpacity={0.8} strokeWidth={3}>
          <rect x={78} y={-2} width={64} height={76} />
          <circle cx={110} cy={74} r={30} />
          <path d="M26 -2V36A84 84 0 0 0 194 36V-2" />
          <circle cx={110} cy={16} r={7} stroke={accent} strokeOpacity={1} />
        </g>
      );
    case "spotlight":
      return (
        <g>
          <path d="M70 0L36 150H184L150 0Z" fill={fg} fillOpacity={0.08} />
          <path d="M92 0L72 150H148L128 0Z" fill={fg} fillOpacity={0.09} />
          <rect x={92} y={84} width={36} height={52} rx={4} fill={accent} fillOpacity={0.9} />
        </g>
      );
    case "rink":
      return (
        <g>
          <rect y={30} width={220} height={4} fill={fg} fillOpacity={0.5} />
          <rect y={92} width={220} height={4} fill={accent} />
          <circle cx={110} cy={94} r={34} fill="none" stroke={accent} strokeWidth={3} />
          <ellipse cx={150} cy={64} rx={13} ry={5} fill={fg} />
        </g>
      );
  }
}
