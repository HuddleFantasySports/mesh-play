"use client";
import { useEffect, useRef, useState } from "react";
import { CopyButton } from "./CopyButton";

const START = "I want to build a game with MESH.";
const STEPS: Record<"claude" | "other", [string, string][]> = {
  claude: [
    ["Open Connectors", "In Claude, open Settings, then Connectors."],
    ["Add a connector", "Choose Add custom connector."],
    ["Enter the server", "Name it MESH and paste the MESH server URL below."],
    ["Sign in to MESH", "Sign in or create a free account, then allow your AI to build games in it."],
    ["Start a chat", `Say “${START}” MESH Studio opens in the chat. Nothing goes public until you press Go live.`],
  ],
  other: [
    ["Open its MCP settings", "Any app that supports remote MCP servers works, such as Cursor or VS Code."],
    ["Add a server", "Choose to add a remote (HTTP) MCP server."],
    ["Enter the server", "Name it MESH and paste the MESH server URL below."],
    ["Sign in to MESH", "Your app opens MESH in the browser. Sign in, then allow access."],
    ["Start a chat", `Say “${START}” Your AI plans and builds the game with you, and MESH gives you a preview link.`],
  ],
};

/** V9's connect walkthrough: a small acted-out window beside the steps, and the real server URL to copy. */
export function Guide({ url }: { url: string }) {
  const [ai, setAi] = useState<"claude" | "other">("claude");
  const [k, setK] = useState(0);
  const [running, setRunning] = useState(false);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const win = useRef<HTMLDivElement>(null);
  const c = ai === "claude";

  // The pointer goes to whatever this step clicks.
  useEffect(() => {
    const w = win.current?.getBoundingClientRect();
    const t = win.current?.querySelector("[data-target]")?.getBoundingClientRect();
    if (w && t) setAt({ x: t.left - w.left + t.width * 0.7, y: t.top - w.top + t.height * 0.65 });
  }, [k, ai]);
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => (k === 4 ? setRunning(false) : setK(k + 1)), 5000);
    return () => clearTimeout(t);
  }, [running, k]);

  const go = (n: number) => { setRunning(false); setK((n + 5) % 5); };
  const pick = (v: "claude" | "other") => { setAi(v); go(0); };
  const target = { "data-target": "" };

  return (
    <section id="guide" className="guide8">
      <div className="between8">
        <h2 className="big8">Connect MESH</h2>
        <div className="seg">
          <button type="button" aria-pressed={c} onClick={() => pick("claude")}>Claude</button>
          <button type="button" aria-pressed={!c} onClick={() => pick("other")}>Other apps</button>
        </div>
      </div>
      <div className="watch8">
        <div className="sim8">
          <div ref={win} className={`window8 ${c ? "claude8" : ""}`} aria-hidden="true">
            <div className="bar8"><i /><i /><i /><span>{c ? "claude.ai" : "Your AI app"}</span></div>
            <div className="screen8">
              <aside><strong>{c && <em>✳ </em>}{c ? "Claude" : "Your AI"}</strong><span>＋ New chat</span><span>⌕ Search</span><span>Projects</span><span className="active8" {...(k === 0 ? target : {})}>{c ? "Connectors" : "MCP servers"}</span></aside>
              {k === 4 ? (
                <div className="chat8"><strong>{c ? "✳ Claude" : "Your AI"}</strong><span>{START}</span><p>What kind of game are you looking to build?</p><div className="field8">＋ &nbsp; <b {...target}>MESH</b> &nbsp; Reply…</div></div>
              ) : (
                <div className="catalog8">
                  <div className="between8"><strong>{c ? "Connectors" : "MCP servers"}</strong><b className="black8">+ Add</b></div>
                  <div className="field8">⌕ &nbsp; Search</div>
                  {["Google Drive", "Gmail", "Notion"].map((x) => <div key={x} className="row8"><i>{x[0]}</i>{x}<small>Connect</small></div>)}
                  {k === 1 && <div className="menu8"><span>Browse</span><b {...target}>{c ? "Add custom connector" : "Add remote server"}</b></div>}
                </div>
              )}
              {(k === 2 || k === 3) && (
                <div className="veil8"><div className="form8">
                  <strong>{k === 2 ? (c ? "Add custom connector" : "Add server") : "Connect your AI to MESH"}</strong>
                  {k === 2 ? <><small>Name</small><div className="field8">MESH</div><small>Server URL</small><div className="field8">{url}</div></> : <><small>Your AI app is asking to build games in your MESH account.</small></>}
                  <div className="endrow8">Cancel <b className="black8" {...target}>{k === 2 ? "Add" : "Allow"}</b></div>
                </div></div>
              )}
            </div>
            <svg className="pointer8" viewBox="0 0 28 32" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}><path d="M2 2L25 18L14 19L8 29Z" stroke="white" strokeWidth="2" fill="black" /></svg>
          </div>
          <div className="controls7">
            <button type="button" onClick={() => go(k - 1)}>Previous</button>
            <button type="button" onClick={() => { if (!running && k === 4) setK(0); setRunning(!running); }}>{running ? "Pause" : k === 4 ? "Replay" : "Play tour"}</button>
            <button type="button" onClick={() => go(k + 1)}>Next</button>
          </div>
        </div>
        <div className="steps8">
          {STEPS[ai].map(([t, d], i) => (
            <button key={t} type="button" className={`step ${i === k ? "on" : ""}`} aria-pressed={i === k} onClick={() => go(i)}><span className="num8">{i + 1}</span><span><b>{t}</b><span className="say8">{d}</span></span></button>
          ))}
        </div>
      </div>
      <div className="url8"><span><small>MESH server URL</small><code>{url}</code></span><CopyButton text={url} className="btn btn-lime shrink-0" label="Copy URL" /></div>
      <p className="fine mt-3">You need a free MESH account. Your games, plays and links stay in it. MESH works in the Claude phone app too, once it’s connected.</p>
    </section>
  );
}
