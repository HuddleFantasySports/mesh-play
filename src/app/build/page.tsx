import { MCP_URL } from "@/lib/env";
import { SiteFooter } from "../SiteHeader";
import { CopyButton } from "./CopyButton";
import { Guide } from "./Guide";
import { Ideas } from "./Ideas";

export const metadata = { title: "Build a game · MESH" };

const GOLF = "I want to build a game with MESH. Guess the golf course from one famous hole. Three guesses, one hole a day.";

export default function BuildPage() {
  return (
    <>
      <main className="page9">
        <div className="launch8">
          <h1>Build with your AI.</h1>
          <p>Connect MESH to Claude, describe your game, test it, then share it.</p>
          <div className="buttons7">
            <a className="btn btn-lime" href="https://claude.ai/new" target="_blank" rel="noopener">Open Claude ↗</a>
            <a className="btn btn-soft" href="#guide">Setup guide</a>
            <a className="btn btn-soft" href="#ideas">Get inspired</a>
          </div>
        </div>
        <section className="creatorStart">
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed artwork, already sized */}
          <img alt="" src="/art/palms.webp" />
          <div>
            <h2>Build a daily golf game.</h2>
            <p>One famous hole. Three guesses. Paste the idea into Claude and make it yours.</p>
            <CopyButton text={GOLF} label="Copy this idea" className="btn btn-lime" />
          </div>
        </section>
        <Guide url={MCP_URL} />
        <Ideas />
        <section className="why9">
          <h2>Why build with MESH?</h2>
          <h3>You bring the idea.<br />We handle the rest.</h3>
          <p>MESH hosts your game, keeps scores and streaks, and gives you a link to share. Publish it to reach players beyond your group chat.</p>
          <a className="btn btn-lime" href="#guide">Get started for free</a>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
