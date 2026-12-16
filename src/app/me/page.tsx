import Link from "next/link";
import { MyGames } from "./MyGames";

export const metadata = { title: "Your games · MESH", robots: { index: false } };

export default function MePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-4 py-8">
      <Link href="/" className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/70">MESH GAMES</Link>
      <header className="flex flex-col gap-2">
        <h1 className="font-[family-name:var(--font-display)] text-6xl leading-[0.9]">Your games</h1>
        <p className="text-white/70">Every MESH game you’ve played on this device, with your streaks and scores.</p>
      </header>
      <MyGames />
    </main>
  );
}
