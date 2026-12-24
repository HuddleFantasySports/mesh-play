// The rarity game the AI starts from: five questions, a clock, free typing, a reaction to every answer,
// and a result for the group chat. Creators' games change the words, look and questions; the workings stay.
export const RARITY_FIVE = String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GAME TITLE</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" rel="stylesheet">
<style>
/* Give the game its own look: colours, type and one strong idea that belongs to it. */
:root{--bg:#10241c;--panel:#1a352a;--ink:#f6f3e7;--soft:#a9c0b3;--hot:#ffcf3f;--onhot:#1b1600}
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
body{background:var(--bg);color:var(--ink);font:17px/1.45 Archivo,system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:18px 18px 24px;min-height:100dvh;display:flex;flex-direction:column;gap:16px}
h1{font-size:46px;line-height:.95;font-weight:900;font-stretch:75%}h2{font-size:27px;line-height:1.12;font-weight:800;text-wrap:balance}
.soft{color:var(--soft)}.row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.clock{height:8px;border-radius:4px;background:var(--panel);overflow:hidden}.clock i{display:block;height:100%;width:100%;background:var(--hot);transform-origin:left}
input{width:100%;height:56px;border-radius:14px;border:2px solid var(--soft);background:transparent;color:var(--ink);font:600 19px Archivo,sans-serif;padding:0 16px}
input:focus{outline:0;border-color:var(--hot)}
button{min-height:56px;width:100%;border:0;border-radius:14px;background:var(--hot);color:var(--onhot);font:800 18px Archivo,sans-serif;cursor:pointer}
button:focus-visible{outline:3px solid var(--ink);outline-offset:3px}button.plain{background:var(--panel);color:var(--ink)}
.say{min-height:26px;font-weight:600}.shake{animation:shake .3s}
.points{font-size:92px;line-height:.9;font-weight:900;font-stretch:75%;color:var(--hot);animation:pop .3s ease-out}
.recap{display:grid;gap:2px}.recap div{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--panel)}
.squares{font-size:30px;letter-spacing:3px}
@keyframes shake{25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}@keyframes pop{from{transform:scale(.6);opacity:0}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style></head><body><main>
<section id="start" hidden><h1>GAME TITLE</h1><p class="soft" style="margin:14px 0 22px">Five questions. Name anyone who fits. The more forgotten they are, the more you score.</p><button type="button" id="go">Play today's five</button></section>
<section id="play" hidden style="display:grid;gap:14px">
  <div class="row soft"><span id="count"></span><b id="total"></b></div><div class="clock"><i id="bar"></i></div>
  <h2 id="prompt"></h2>
  <div id="guessing" style="display:grid;gap:12px"><input id="guess" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Type a name" aria-label="Your answer"><p id="say" class="say" role="status"></p><button type="button" id="enter">Say it</button><button type="button" class="plain" id="pass">I got nothing</button></div>
  <div id="after" hidden style="display:grid;gap:10px"><div id="points" class="points"></div><h2 id="who"></h2><p id="react" role="status"></p><button type="button" id="next">Next</button></div>
</section>
<section id="end" hidden style="display:grid;gap:16px"><p class="soft" id="endsay"></p><div class="row"><div id="score" class="points"></div><div class="squares" id="squares"></div></div><p id="streak" class="soft"></p><button type="button" id="share">Send it to the group chat</button><div class="recap" id="recap"></div></section>
<section id="none" hidden><h1>No puzzle today</h1><p class="soft" style="margin-top:14px">Check back soon.</p></section>
</main><script>
const TITLE="GAME TITLE",SECONDS=20,MAX=100,$=id=>document.getElementById(id),day=MESH.today();
const shuffle=(a,r)=>a.map(x=>[r(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
let questions=[],answers=[],pool=[],i=0,results=[],left=0,timer=0;
// Reactions belong to the game: write them in its voice, a few for each level.
const REACT=[[90,["Nobody's saying that one.","Where did you pull that from?"]],[65,["That's a deep cut.","Your friends won't have that."]],[35,["Solid. Some of them will have it too."]],[0,["Everyone's saying that.","It counts. Barely."]]];
const reaction=p=>{const set=REACT.find(r=>p>=r[0])[1];return set[Math.floor(Math.random()*set.length)]};
const rarity=p=>p>=90?"Almost nobody":p>=65?"Rare":p>=35?"Some people":"The obvious one";
function only(id){["start","play","end","none"].forEach(x=>$(x).hidden=x!==id);$(id).style.display=""; }
function ask(){
  const q=questions[i];pool=MESH.pool(q,answers);only("play");$("play").style.display="grid";$("guessing").hidden=false;$("after").hidden=true;
  $("count").textContent=(i+1)+" of "+questions.length;$("total").textContent=results.reduce((a,r)=>a+r.points,0);
  $("prompt").textContent=q.prompt;$("guess").value="";$("say").textContent="";$("guess").focus();
  const until=performance.now()+SECONDS*1000;cancelAnimationFrame(timer);
  (function tick(){left=Math.max(0,until-performance.now());$("bar").style.transform="scaleX("+left/(SECONDS*1000)+")";if(left<=0)return done(null);timer=requestAnimationFrame(tick)})();
}
function tryGuess(){
  const text=$("guess").value.trim();if(!text||left<=0)return;
  const {row,tied}=MESH.match(text,pool);
  const used=row&&results.some(r=>r.name===row.name);
  if(row&&!used)return done(row);
  // A miss costs time and nothing else.
  $("say").textContent=used?"You already used "+row.name+".":tied.length?"Which one? "+tied.slice(0,3).join(", ")+"?":"Not on the list. Keep going.";
  if(!tied.length)$("guess").value="";$("guess").classList.remove("shake");void $("guess").offsetWidth;$("guess").classList.add("shake");MESH.haptic([30,30,30]);$("guess").focus();
}
function done(row){
  cancelAnimationFrame(timer);left=0;const q=questions[i],points=row?Math.max(1,Math.min(MAX,Number(row.points)||1)):0;
  results.push({prompt:q.prompt,name:row?row.name:null,points});
  $("guessing").hidden=true;$("after").hidden=false;$("total").textContent=results.reduce((a,r)=>a+r.points,0);
  $("points").textContent="+"+points;$("points").style.animation="none";void $("points").offsetWidth;$("points").style.animation="";
  if(row){$("who").textContent=row.name;$("react").textContent=rarity(points)+". "+(row.note?row.note+" ":"")+reaction(points);MESH.haptic(points>=65?[20,40,60]:20)}
  else{const could=shuffle(pool.filter(a=>!results.some(r=>r.name===a.name)),Math.random).slice(0,3).map(a=>a.name);$("who").textContent="Nothing for that one";$("react").textContent=could.length?"You could've said "+could.join(", ")+".":"";MESH.haptic(60)}
  MESH.save("so-far:"+day,results);$("next").textContent=i===questions.length-1?"See your score":"Next";$("next").focus();
}
async function next(){
  i++;if(i<questions.length)return ask();
  const score=results.reduce((a,r)=>a+r.points,0),maxScore=questions.length*MAX;
  const summary=MESH.scorecard({title:TITLE,score,maxScore,marks:results.map(r=>r.points/MAX)});
  const saved={score,summary,results};MESH.finish({score,maxScore,summary,detail:{results}});await MESH.save("result:"+day,saved);finish(saved);
}
async function finish(r){
  only("end");$("end").style.display="grid";$("score").textContent=r.score;$("score").style.fontSize="72px";$("squares").textContent=r.summary.split("\n")[0].split(" ")[0];
  const best=[...r.results].sort((a,b)=>b.points-a.points)[0];
  $("endsay").textContent=best&&best.name?best.name+" was your best answer.":"Rough one. Tomorrow's a new five.";
  $("recap").textContent="";r.results.forEach(x=>{const d=document.createElement("div"),a=document.createElement("span"),b=document.createElement("b");a.textContent=x.name||"No answer";b.textContent=x.points;d.append(a,b);$("recap").append(d)});
  $("share").onclick=()=>MESH.share(r.summary);
  const h=await MESH.history();$("streak").textContent=h&&h.streak.current>1?h.streak.current+" days in a row. New five tomorrow.":"New five tomorrow.";
}
$("go").onclick=()=>{i=results.length;i<questions.length?ask():(i--,next())};$("pass").onclick=()=>done(null);$("enter").onclick=tryGuess;$("next").onclick=next;
$("guess").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();tryGuess()}});
(async()=>{
  let puzzle=null;
  try{const all=await Promise.all([MESH.data.forDay("puzzles"),MESH.data.get("answers")]);puzzle=all[0];answers=all[1]}catch(e){}
  questions=(puzzle&&puzzle.questions)||[];
  const before=await MESH.load("result:"+day);
  if(!questions.length)only("none");else if(before)finish(before);
  // Left halfway: pick up at the next question, with the points they had.
  else{results=((await MESH.load("so-far:"+day))||[]).slice(0,questions.length);if(results.length)$("go").textContent="Keep going";only("start")}
  MESH.ready();
})();
</script></body></html>`;
