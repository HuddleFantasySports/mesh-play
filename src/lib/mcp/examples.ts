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
};
