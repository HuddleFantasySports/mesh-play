// Placeholder sports data so the kit works end to end. Replace with the real
// MESH player database (players + team/position stints) behind the same functions.
export type Stint = { team: string; teamName: string; league: "NFL" | "NBA" | "MLB" | "NHL"; position: string };
export type Player = { id: string; name: string; league: Stint["league"]; stints: Stint[] };

const T = {
  GB: { team: "GB", teamName: "Green Bay Packers", league: "NFL" as const },
  DAL: { team: "DAL", teamName: "Dallas Cowboys", league: "NFL" as const },
  CHI: { team: "CHI", teamName: "Chicago Bulls", league: "NBA" as const },
};
const p = (name: string, ...stints: Stint[]): Player => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, league: stints[0].league, stints });

const PLAYERS: Player[] = [
  ...["Davante Adams", "Jordy Nelson", "Donald Driver", "Greg Jennings", "Randall Cobb", "Sterling Sharpe", "James Jones", "Antonio Freeman", "Robert Brooks", "Javon Walker", "Jeff Janis", "Koren Robinson"].map((n) => p(n, { ...T.GB, position: "WR" })),
  ...["Troy Aikman", "Tony Romo", "Dak Prescott", "Roger Staubach", "Danny White", "Drew Bledsoe", "Quincy Carter", "Jon Kitna", "Anthony Wright"].map((n) => p(n, { ...T.DAL, position: "QB" })),
  ...["Joakim Noah", "Bill Cartwright", "Luc Longley", "Bill Wennington", "Will Perdue", "Tyson Chandler", "Eddy Curry"].map((n) => p(n, { ...T.CHI, position: "C" })),
  p("Aaron Rodgers", { ...T.GB, position: "QB" }),
  p("Michael Jordan", { ...T.CHI, position: "SG" }),
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.'’]/g, "").toLowerCase().trim();
const matches = (s: Stint, team?: string, position?: string) =>
  (!team || norm(s.team) === norm(team) || norm(s.teamName).includes(norm(team))) && (!position || norm(s.position) === norm(position));

export function searchPlayers(q: string, league?: string) {
  const nq = norm(q);
  if (nq.length < 2) return [];
  return PLAYERS.filter((x) => (!league || x.league === league) && norm(x.name).split(/\s+/).some((w) => w.startsWith(nq) || norm(x.name).includes(nq)))
    .slice(0, 8)
    .map(({ id, name, league }) => ({ id, name, league }));
}

export function checkPlayer(name: string, team?: string, position?: string) {
  const x = PLAYERS.find((pl) => norm(pl.name) === norm(name));
  if (!x) return { found: false, fits: false };
  return { found: true, fits: x.stints.some((s) => matches(s, team, position)), player: { id: x.id, name: x.name, stints: x.stints } };
}

export function roster(team: string, position?: string) {
  return PLAYERS.filter((x) => x.stints.some((s) => matches(s, team, position))).map(({ id, name }) => ({ id, name }));
}
