// Which sport a game is about, read from its title, description and pitch, so the home page can
// filter by sport. Games don't store a sport yet; this is a best guess and "other" when unsure.
// Kept free of imports so it can be tested on its own.

export const SPORTS = ["nfl", "nba", "mlb", "nhl", "college", "soccer"] as const;
export type Sport = (typeof SPORTS)[number] | "other";

export const SPORT_LABEL: Record<Sport, string> = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", college: "College", soccer: "Soccer", other: "More" };

const WORDS: [Exclude<Sport, "other">, RegExp][] = [
  ["college", /\b(college|ncaa|cfb|cbb|march madness|heisman|bowl game|sec|big ten)\b/],
  ["nfl", /\b(nfl|football|super bowl|quarterbacks?|qbs?|touchdowns?|gridiron|wide receivers?|wrs?|running backs?|packers|chiefs|cowboys|patriots|eagles|49ers|steelers|bears)\b/],
  ["nba", /\b(nba|basketball|hoops|dunks?|lakers|celtics|warriors|bulls|knicks|three[- ]pointers?|finals mvp)\b/],
  ["mlb", /\b(mlb|baseball|home runs?|homers?|pitchers?|world series|yankees|dodgers|red sox|cubs|innings?)\b/],
  ["nhl", /\b(nhl|hockey|stanley cup|pucks?|goalies?|rink)\b/],
  ["soccer", /\b(soccer|premier league|epl|mls|la liga|champions league|world cup|fifa)\b/],
];

/** The sport a game is most likely about: whichever sport's words show up most, title first. */
export function inferSport(...texts: (string | null | undefined)[]): Sport {
  const counts = new Map<Sport, number>();
  texts.forEach((t, i) => {
    const s = (t ?? "").toLowerCase();
    const weight = i === 0 ? 3 : 1;
    for (const [sport, re] of WORDS) {
      const hits = s.match(new RegExp(re.source, "g"))?.length ?? 0;
      if (hits) counts.set(sport, (counts.get(sport) ?? 0) + hits * weight);
    }
  });
  let best: Sport = "other";
  let n = 0;
  for (const [sport, c] of counts) if (c > n) [best, n] = [sport, c];
  return best;
}
