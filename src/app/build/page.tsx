import Link from "next/link";
import { MCP_URL } from "@/lib/env";
import { SiteFooter, SiteHeader } from "../SiteHeader";
import { CopyButton } from "./CopyButton";

export const metadata = { title: "Build a game · MESH" };

const IDEAS = [
  ["NFL", "#087F45", "A daily game: name the most obscure Packers receiver you can. Rarer names score more."],
  ["NBA", "#FF6B2C", "Higher or lower on career points. Ten rounds, one miss and you’re out."],
  ["Golf", "#12A35C", "Guess the course from one famous hole. Three guesses."],
  ["Greek Life", "#B8A4FF", "Our chapter’s trivia night: ten questions, one leaderboard."],
];

export default function BuildPage() {
  return (
    <>
      <SiteHeader>
        <Link href="/me" className="btn btn-white btn-sm">Your games</Link>
      </SiteHeader>
      <main className="mx-auto flex max-w-5xl flex-col gap-5 px-4 pt-4">
        <section className="grid items-center gap-10 rounded-[32px] bg-ink px-[clamp(22px,4vw,52px)] py-[clamp(28px,4vw,48px)] text-white md:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
          <div className="flex flex-col gap-5">
            <h1 className="d text-[clamp(42px,6.2vw,80px)]">Describe it.<br /><span className="text-lime">Your AI builds it.</span></h1>
            <p className="max-w-xl text-lg text-[#c6cad2]">Build in your own Claude chat, on desktop or your phone. Connect MESH once and MESH Studio opens right in the chat to plan, build, test and publish your game.</p>
          </div>
          <div className="flex flex-col gap-2.5" aria-hidden="true">
            <div className="max-w-[380px] self-end rounded-[22px] rounded-br-md bg-lilac px-4 py-3.5 text-[15px] font-medium text-ink">I want to build a game with MESH.</div>
            <div className="max-w-[420px] rounded-[22px] rounded-bl-md bg-[#1b1d22] px-4 py-3.5 text-[15px] text-[#d9dce2]">What kind of game are you looking to build?</div>
            <div className="max-w-[380px] self-end rounded-[22px] rounded-br-md bg-lilac px-4 py-3.5 text-[15px] font-medium text-ink">One NFL history question a day. Three guesses.</div>
          </div>
        </section>

        <div className="grid gap-[18px] md:grid-cols-3">
          <div className="card flex flex-col gap-3.5">
            <span className="flex items-center gap-3"><span className="d grid h-[38px] w-[38px] place-items-center rounded-full bg-lime text-[17px]">1</span><span className="d text-xl">Connect MESH</span></span>
            <div className="flex gap-2">
              <code className="flex h-[46px] min-w-0 flex-1 items-center truncate rounded-[14px] bg-surf px-3.5 font-mono text-[13px]">{MCP_URL}</code>
              <CopyButton text={MCP_URL} />
            </div>
            <span className="text-sm text-ink2">In Claude: Settings → Connectors → Add custom connector → paste, then sign in to MESH. It works in the Claude phone app too.</span>
          </div>
          <div className="card flex flex-col gap-3.5">
            <span className="flex items-center gap-3"><span className="d grid h-[38px] w-[38px] place-items-center rounded-full bg-sun text-[17px]">2</span><span className="d text-xl">Say what you want</span></span>
            <span className="text-[15px] text-ink2">Start a chat with “I want to build a game with MESH” and describe your idea in plain words. MESH asks only what it needs.</span>
          </div>
          <div className="card flex flex-col gap-3.5">
            <span className="flex items-center gap-3"><span className="d grid h-[38px] w-[38px] place-items-center rounded-full bg-lilac text-[17px]">3</span><span className="d text-xl">Try it, then publish</span></span>
            <span className="text-[15px] text-ink2">Play your game right in MESH Studio. Change anything by asking. It goes public only when you press Go live.</span>
          </div>
        </div>

        <p className="text-sm text-ink2">Using another AI app that supports MCP (Cursor, VS Code and more)? Add a remote MCP server with the URL above and sign in to MESH when it asks.</p>

        <section className="pt-6">
          <div className="mb-5 flex flex-col"><h2 className="d text-[clamp(26px,3vw,34px)]">Steal an idea</h2><span className="text-ink2">Paste one into Claude to get started.</span></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {IDEAS.map(([sport, color, idea]) => (
              <div key={idea} className="card flex min-h-[170px] flex-col gap-3 !p-5">
                <span className="flex items-center gap-2 text-[13px] font-extrabold"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />{sport}</span>
                <span className="font-medium">{idea}</span>
                <span className="mt-auto"><CopyButton text={`I want to build a game with MESH. ${idea}`} label="Copy prompt" /></span>
              </div>
            ))}
          </div>
        </section>
        <p className="text-sm text-ink2">You need a free MESH account. Your games, plays and links stay in your account.</p>
      </main>
      <SiteFooter />
    </>
  );
}
