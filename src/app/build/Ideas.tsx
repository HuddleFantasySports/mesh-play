"use client";
import { useState } from "react";
import { CopyButton } from "./CopyButton";

const IDEAS = [
  { sport: "Football", ask: "Name the most obscure Packers receiver you can.", answer: "New team every day? I can make rarer names worth more, so nobody wins by saying the obvious one.", title: "Deep Bench", line: "A new team each day. The rarer the receiver, the more you score.", prompt: "A daily NFL game: name the most obscure receiver you can for one team. A new team every day, and rarer names score more." },
  { sport: "Basketball", ask: "Higher or lower on career points.", answer: "Ten rounds, and one miss ends the run? Streaks make that one hard to put down.", title: "Over Under", line: "Two players. Who scored more? One miss and you’re out.", prompt: "Higher or lower on NBA career points. Ten rounds, one miss and you're out." },
  { sport: "Golf", ask: "Guess the course from one famous hole.", answer: "Three guesses, with a new clue after each miss. One hole a day keeps it even for everyone.", title: "Name That Hole", line: "One famous hole a day. Three guesses.", prompt: "Guess the golf course from one famous hole. Three guesses, one hole a day." },
  { sport: "College", ask: "Show an old box score with the year hidden.", answer: "Rivalry games work best for this. Three guesses to name the season?", title: "Rivalry Year", line: "The score is real. The year is missing.", prompt: "Show a college football rivalry box score with the year hidden. Three guesses to name the season." },
  { sport: "Greek life", ask: "Our chapter’s trivia night, ten questions.", answer: "Send me your questions, or I can draft some for you to check. Everyone gets the same ten.", title: "Chapter Trivia", line: "Ten questions, written by you, for your group chat.", prompt: "Our chapter's trivia night: ten questions I'll give you, the same ten for everyone." },
];

/** V9's "Get inspired": pick a sport, see how the chat might go, copy the idea into your AI. */
export function Ideas() {
  const [n, setN] = useState(0);
  const i = IDEAS[n];
  return (
    <section id="ideas" className="ideas8">
      <h2 className="big8">Get inspired</h2>
      <p className="mt-2 text-ink2">Start with one idea. Your AI asks the follow-ups.</p>
      <div className="lab8">
        <div>
          <b>Pick a sport</b>
          <div className="sports9">{IDEAS.map((x, k) => <button key={x.sport} type="button" aria-pressed={k === n} onClick={() => setN(k)}>{x.sport}</button>)}</div>
          <CopyButton text={`I want to build a game with MESH. ${i.prompt}`} label="Copy this idea" className="btn btn-lime" />
          <p className="fine mt-4 max-w-[340px]">Paste it into Claude once MESH is connected. These are examples, so change anything you like.</p>
        </div>
        <div className="brain8" aria-live="polite">
          <div className="ask8">{i.ask}</div>
          <div className="answer9"><b>Your AI</b>{i.answer}</div>
          <div className="sample9"><small>{i.sport}</small><h3>{i.title}</h3><p>{i.line}</p></div>
        </div>
      </div>
    </section>
  );
}
