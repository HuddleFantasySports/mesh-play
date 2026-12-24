// Small, complete games the AI can study and adapt. Keep them short and correct:
// the AI copies their patterns (kit calls, daily logic, end screen, share).
import { RARITY_FIVE } from "./rarity-example";

export const EXAMPLES: Record<string, { description: string; html: string }> = {
  "rarity-five": {
    description: "The one to start from for most games. Daily: five questions with many answers, 20 seconds each, rarer answers score more, wrong guesses only cost time, a reaction to every answer, and a scorecard to share. Reads \"puzzles\" (daily: { date, questions: [{ prompt, bank }] }) and \"answers\" ({ bank, name, aliases, points, note })",
    html: RARITY_FIVE,
  },
  "name-the-player": {
    description: "Daily: name any player who fits a team + position. Checks answers with MESH.players.check. Shows the kit basics: ready, daily seed, save/load, finish, share.",
    html: `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Name the Player</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--bg:#fff;--surf:#F4F5F7;--line:#DDE0E5;--ink:#0E0F12;--ink2:#5A5F69;--lime:#CCF34A;--sun:#FFD43B}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Schibsted Grotesk",system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:22px 20px;display:flex;flex-direction:column;gap:14px;min-height:100dvh}
h1,.d{font-family:Archivo,"Arial Black",sans-serif;font-stretch:125%;font-weight:800;letter-spacing:-.02em;line-height:.95;margin:0}h1{font-size:34px}
.eyebrow{font-weight:700;font-size:12px;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em}.muted{color:var(--ink2);font-size:14px}
.card{background:var(--surf);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:6px}.q{font-size:22px;font-weight:700;line-height:1.3}
input{width:100%;height:54px;font-family:inherit;font-size:17px;font-weight:600;padding:0 16px;border-radius:14px;border:0;background:var(--surf);color:var(--ink)}
button{width:100%;height:56px;border:0;border-radius:28px;background:var(--ink);color:#fff;font-family:inherit;font-size:17px;font-weight:800;cursor:pointer}
.fb{border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}.fb .d{font-size:26px}.ok{background:var(--lime)}.no{background:var(--sun)}
.slot{font-size:26px}
</style></head><body><main>
<h1>Name the Player</h1><div class="card"><div class="eyebrow">Today's slot</div><div class="slot d" id="slot"></div></div>
<div id="play"><input id="q" placeholder="Type a name" autocomplete="off"><div style="height:10px"></div><button id="go" type="button">Lock it in</button></div>
<div id="result" class="fb" hidden></div>
</main><script>
const SLOTS=[{team:"Packers",position:"WR",label:"Packers wide receiver"},{team:"Cowboys",position:"QB",label:"Cowboys quarterback"},{team:"Bulls",position:"C",label:"Bulls center"}];
const day=MESH.today(), rand=MESH.random(day), slot=SLOTS[Math.floor(rand()*SLOTS.length)];
document.getElementById("slot").textContent=slot.label;
function show(r){document.getElementById("play").hidden=true;const el=document.getElementById("result");el.hidden=false;el.textContent="";el.className="fb "+(r.fits?"ok":"no");
 const head=document.createElement("div");head.className="d";head.textContent=r.fits?"Correct":"Nope";
 const line=document.createElement("p");line.textContent=r.name+(r.fits?" fits.":" doesn't fit.");
 const btn=document.createElement("button");btn.textContent="Share";btn.onclick=()=>MESH.share("Name the Player "+day+": "+(r.fits?"🟩":"🟥"));
 el.append(head,line,btn);}
(async()=>{const prev=await MESH.load("result:"+day);if(prev){show(prev);}MESH.ready();})();
document.getElementById("go").onclick=async()=>{const name=document.getElementById("q").value.trim();if(!name)return;
 const res=await MESH.players.check(name,{team:slot.team,position:slot.position});const r={name,fits:!!res.fits};
 MESH.haptic(r.fits?20:[40,30,40]);await MESH.save("result:"+day,r);
 MESH.finish({score:r.fits?1:0,maxScore:1,summary:"Name the Player "+day+": "+(r.fits?"🟩":"🟥")});show(r);};
</script></body></html>`,
  },
  "daily-trivia": {
    description: "Daily, data-driven: reads today's row from a \"puzzles\" data set (release daily: { date, question, answer, accept[], hint }) with MESH.data.forDay, three guesses, shows the player's streak from MESH.history() and today's result on a second visit.",
    html: `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Daily Trivia</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--bg:#fff;--surf:#F4F5F7;--line:#DDE0E5;--ink:#0E0F12;--ink2:#5A5F69;--lime:#CCF34A;--sun:#FFD43B}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Schibsted Grotesk",system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:22px 20px;display:flex;flex-direction:column;gap:14px;min-height:100dvh}
h1,.d{font-family:Archivo,"Arial Black",sans-serif;font-stretch:125%;font-weight:800;letter-spacing:-.02em;line-height:.95;margin:0}h1{font-size:34px}
.eyebrow{font-weight:700;font-size:12px;color:var(--ink2);text-transform:uppercase;letter-spacing:.05em}.muted{color:var(--ink2);font-size:14px}
.card{background:var(--surf);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:6px}.q{font-size:22px;font-weight:700;line-height:1.3}
input{width:100%;height:54px;font-family:inherit;font-size:17px;font-weight:600;padding:0 16px;border-radius:14px;border:0;background:var(--surf);color:var(--ink)}
button{width:100%;height:56px;border:0;border-radius:28px;background:var(--ink);color:#fff;font-family:inherit;font-size:17px;font-weight:800;cursor:pointer}
.fb{border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}.fb .d{font-size:26px}.ok{background:var(--lime)}.no{background:var(--sun)}
.row{display:flex;gap:8px}.stat{flex:1;background:rgba(255,255,255,.55);border-radius:14px;padding:10px;font-weight:700;font-size:13px}.stat b{display:block;font-family:Archivo,sans-serif;font-stretch:125%;font-weight:800;font-size:30px;line-height:1}
</style></head><body><main>
<h1>Daily Trivia</h1>
<div class="card"><div class="eyebrow" id="day"></div><div class="q" id="q">Loading…</div></div>
<div id="play"><input id="a" placeholder="Your answer" autocomplete="off" aria-label="Your answer"><div style="height:10px"></div>
<button id="go" type="button">Guess</button><p class="muted" id="left"></p></div>
<div id="end" class="fb" hidden></div>
</main><script>
const day=MESH.today(), norm=s=>s.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
let puzzle=null, tries=[];
function endScreen(won,history){
  document.getElementById("play").hidden=true;
  const el=document.getElementById("end");el.hidden=false;el.textContent="";el.className="fb "+(won?"ok":"no");
  const head=document.createElement("div");head.className="d";head.textContent=won?"Got it":"The answer: "+puzzle.answer;
  const stats=document.createElement("div");stats.className="row";
  const h=history||{streak:{current:0},played:0};
  [["Streak",h.streak.current],["Played",h.played]].forEach(([l,v])=>{const s=document.createElement("div");s.className="stat";
    const b=document.createElement("b");b.textContent=v;s.append(b,l);stats.append(s);});
  const share=document.createElement("button");share.type="button";share.textContent="Share";
  const squares=tries.map((t,i)=>i===tries.length-1&&won?"🟩":"🟥").join("")||"⬛";
  share.onclick=()=>MESH.share("Daily Trivia "+day+" "+squares);
  el.append(head,stats,share);
}
async function start(){
  document.getElementById("day").textContent=day;
  puzzle=await MESH.data.forDay("puzzles");
  if(!puzzle){document.getElementById("q").textContent="No puzzle today. Check back tomorrow.";document.getElementById("play").hidden=true;MESH.ready();return;}
  document.getElementById("q").textContent=puzzle.question;
  document.getElementById("left").textContent="3 guesses";
  const history=await MESH.history();
  MESH.ready();
  if(history&&history.playedToday){const last=history.plays.find(p=>p.day===day);tries=new Array(last&&last.score?4-last.score:3).fill("");endScreen(!!(last&&last.score),history);}
}
async function guess(){
  const input=document.getElementById("a"), val=input.value.trim(); if(!val)return;
  const ok=[puzzle.answer].concat(puzzle.accept||[]).some(x=>norm(String(x))===norm(val));
  tries.push(val); input.value=""; MESH.haptic(ok?20:[40,30,40]);
  const left=3-tries.length;
  if(ok||left===0){
    const score=ok?4-tries.length:0;
    MESH.finish({score,maxScore:3,summary:"Daily Trivia "+day+" "+tries.map((t,i)=>i===tries.length-1&&ok?"🟩":"🟥").join(""),detail:{guesses:tries}});
    endScreen(ok,await MESH.history());
  } else {
    document.getElementById("left").textContent=left+" guess"+(left>1?"es":"")+" left"+(puzzle.hint&&left===1?" · Hint: "+puzzle.hint:"");
  }
}
document.getElementById("go").onclick=guess;
document.getElementById("a").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();guess();}});
start();
</script></body></html>`,
  },
};
