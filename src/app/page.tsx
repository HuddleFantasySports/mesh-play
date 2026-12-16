import Link from "next/link";
import { feed } from "@/lib/games";

export const revalidate = 60;

export default async function Home() {
  const games = await feed().catch(() => []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-3">
        <span className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/70">MESH GAMES</span>
        <h1 className="font-[family-name:var(--font-display)] text-6xl leading-[0.9]">Sports games anyone can build</h1>
        <p className="text-white/70">Play in seconds, no account needed. Have an idea? Describe it to your AI and it builds the game on MESH.</p>
        <div className="flex items-center gap-3">
          <Link href="/build" className="rounded-full bg-white px-5 py-3 font-semibold text-black">Build a game</Link>
          <Link href="/me" className="rounded-full bg-white/10 px-5 py-3 font-semibold">Your games</Link>
        </div>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-white/60">Popular games</h2>
        {games.length === 0 ? (
          <p className="rounded-2xl bg-white/5 p-4 text-white/60">No games published yet. Be the first.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {games.map((g) => (
              <li key={g.id}>
                <Link href={`/g/${g.slug}`} className="flex items-center gap-3 rounded-2xl bg-white/5 p-4 hover:bg-white/10">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{g.title}</p>
                    {g.description && <p className="truncate text-sm text-white/60">{g.description}</p>}
                  </div>
                  <span className="shrink-0 text-sm tabular-nums text-white/50">{g.plays.toLocaleString()} plays</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
