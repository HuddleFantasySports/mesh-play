import Link from "next/link";
import { MCP_URL } from "@/lib/env";
import { CopyButton } from "./CopyButton";

export const metadata = { title: "Build a game · MESH" };

const steps: { app: string; how: string[] }[] = [
  {
    app: "Claude (web, desktop or phone)",
    how: [
      "On claude.ai, open Settings → Connectors → Add custom connector.",
      "Name it MESH Games and paste the URL above.",
      "Click Connect and sign in to MESH. It then works in the Claude phone app too.",
    ],
  },
  {
    app: "Other AI apps that support MCP (Cursor, VS Code and more)",
    how: ["Add a remote MCP server with the URL above.", "Sign in to MESH when your app asks."],
  },
];

export default function BuildPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-4 py-8">
      <Link href="/" className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/70">MESH GAMES</Link>
      <header className="flex flex-col gap-3">
        <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[0.9]">Build with your AI</h1>
        <p className="text-white/70">
          Connect MESH to the AI you already use, then just describe your game: “a daily game where you name the most obscure
          Packers receiver you can.” Your AI builds it, sends you a preview, and publishes it when you say so.
        </p>
      </header>

      <section className="flex flex-col gap-2 rounded-2xl bg-white/5 p-4">
        <span className="text-sm font-semibold text-white/60">Connector URL</span>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-xl bg-black/40 px-3 py-2 text-sm">{MCP_URL}</code>
          <CopyButton text={MCP_URL} />
        </div>
      </section>

      {steps.map((s) => (
        <section key={s.app} className="flex flex-col gap-2">
          <h2 className="font-semibold">{s.app}</h2>
          <ol className="list-decimal space-y-1 pl-5 text-white/80">
            {s.how.map((h) => <li key={h}>{h}</li>)}
          </ol>
        </section>
      ))}

      <p className="text-sm text-white/50">You need a free MESH account. Your games, plays and links stay in your account.</p>
    </main>
  );
}
