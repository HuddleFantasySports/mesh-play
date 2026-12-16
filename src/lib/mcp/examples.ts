// Small, complete games the AI can study and adapt. Keep them short and correct:
// the AI copies their patterns (kit calls, daily logic, end screen, share).
export const EXAMPLES: Record<string, { description: string; html: string }> = {
  "name-the-player": {
    description: "Daily: name any player who fits a team + position. Checks answers with MESH.players.check. Shows the kit basics: ready, daily seed, save/load, finish, share.",
    html: `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Name the Player</title>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>
:root{--bg:#0b0b12;--card:#161622;--ink:#f4f4f7;--muted:#9a9ab0;--accent:#5FE3C0;--bad:#ff8a7a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:Inter,system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:24px 16px;display:flex;flex-direction:column;gap:16px;min-height:100dvh}
h1{font:400 56px/0.9 "Bebas Neue",Impact,sans-serif;margin:0}.slot{font:400 34px/1 "Bebas Neue",Impact,sans-serif;color:var(--accent)}
.card{background:var(--card);border-radius:18px;padding:16px}input{width:100%;font:600 18px Inter,sans-serif;padding:14px 16px;border-radius:14px;border:0;background:#22222f;color:var(--ink)}
button{font:400 24px "Bebas Neue",Impact,sans-serif;letter-spacing:.05em;padding:14px;border:0;border-radius:14px;background:var(--ink);color:var(--bg);width:100%}
.muted{color:var(--muted);font-size:14px}.ok{color:var(--accent)}.no{color:var(--bad)}
</style></head><body><main>
<h1>NAME THE PLAYER</h1><div class="card"><div class="muted">Today's slot</div><div class="slot" id="slot"></div></div>
<div id="play"><input id="q" placeholder="Type a name" autocomplete="off"><div style="height:10px"></div><button id="go">LOCK IT IN</button></div>
<div id="result" class="card" hidden></div>
</main><script>
const SLOTS=[{team:"Packers",position:"WR",label:"PACKERS WIDE RECEIVER"},{team:"Cowboys",position:"QB",label:"COWBOYS QUARTERBACK"},{team:"Bulls",position:"C",label:"BULLS CENTER"}];
const day=MESH.today(), rand=MESH.random(day), slot=SLOTS[Math.floor(rand()*SLOTS.length)];
document.getElementById("slot").textContent=slot.label;
function show(r){document.getElementById("play").hidden=true;const el=document.getElementById("result");el.hidden=false;el.textContent="";
 const head=document.createElement("div");head.className="slot "+(r.fits?"ok":"no");head.textContent=r.fits?"CORRECT":"NOPE";
 const line=document.createElement("p");line.textContent=r.name+(r.fits?" fits.":" doesn't fit.");
 const btn=document.createElement("button");btn.textContent="SHARE";btn.onclick=()=>MESH.share("Name the Player "+day+": "+(r.fits?"🟩":"🟥"));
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
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>
:root{--bg:#0b0b12;--card:#161622;--ink:#f4f4f7;--muted:#9a9ab0;--accent:#c9b8ff;--ok:#5FE3C0;--bad:#ff8a7a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:Inter,system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:24px 16px;display:flex;flex-direction:column;gap:14px;min-height:100dvh}
h1{font:400 52px/0.9 "Bebas Neue",Impact,sans-serif;margin:0}.big{font:400 34px/1 "Bebas Neue",Impact,sans-serif}
.card{background:var(--card);border-radius:18px;padding:16px}.muted{color:var(--muted);font-size:14px}
input{width:100%;font:600 18px Inter,sans-serif;padding:14px 16px;border-radius:14px;border:0;background:#22222f;color:var(--ink)}
button{font:400 24px "Bebas Neue",Impact,sans-serif;letter-spacing:.05em;padding:14px;border:0;border-radius:14px;background:var(--ink);color:var(--bg);width:100%;min-height:48px}
.ok{color:var(--ok)}.no{color:var(--bad)}.row{display:flex;gap:8px}.stat{flex:1;text-align:center}.stat b{display:block;font:400 30px "Bebas Neue",sans-serif}
</style></head><body><main>
<h1>DAILY TRIVIA</h1>
<div class="card"><div class="muted" id="day"></div><div class="big" id="q">Loading…</div></div>
<div id="play"><input id="a" placeholder="Your answer" autocomplete="off" aria-label="Your answer"><div style="height:10px"></div>
<button id="go" type="button">GUESS</button><p class="muted" id="left"></p></div>
<div id="end" class="card" hidden></div>
</main><script>
const day=MESH.today(), norm=s=>s.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
let puzzle=null, tries=[];
function endScreen(won,history){
  document.getElementById("play").hidden=true;
  const el=document.getElementById("end");el.hidden=false;el.textContent="";
  const head=document.createElement("div");head.className="big "+(won?"ok":"no");head.textContent=won?"GOT IT":"THE ANSWER: "+puzzle.answer;
  const stats=document.createElement("div");stats.className="row";
  const h=history||{streak:{current:0},played:0};
  [["Streak",h.streak.current],["Played",h.played]].forEach(([l,v])=>{const s=document.createElement("div");s.className="stat";
    const b=document.createElement("b");b.textContent=v;s.append(b,l);stats.append(s);});
  const share=document.createElement("button");share.type="button";share.textContent="SHARE";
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
