import {
  BALL_FRAME, KEEPER_FRAME, KEEPER_LEFT_FRAME, KEEPER_RIGHT_FRAME,
  PLAYER_FRAME, PLAYER_TACKLE_FRAME, Scene, guidedIntro
} from "./scene.js";
import { pickOpponent, resolvePlayedMatch, sceneMods, matchFatigueFactor } from "./engine.js";
import { clamp, rnd } from "./state.js";

const ATTACK_ASSETS={pitch:"assets/pitch_zone_attack.png",player:"assets/sprite_player.png",keeper:"assets/sprite_gk.png",ball:"assets/sprite_ball.png"};
const MID_ASSETS={pitch:"assets/pitch_zone_mid.png",player:"assets/sprite_player.png",ball:"assets/sprite_ball.png"};
const GK_ASSETS={pitch:"assets/pitch_goal_view.png",keeper:"assets/sprite_gk.png",player:"assets/sprite_player.png",ball:"assets/sprite_ball.png"};
const DIRECTIONS=["left","center","right"];
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const clamp01=n=>Math.max(0,Math.min(1,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const directionForX=x=>x<.38?"left":x>.62?"right":"center";
const difficultySpeed=()=>({easy:.72,normal:1,hard:1.3}[localStorage.getItem("tk_gameplay_difficulty")||"normal"]||1);

function planInvolvementMinutes(count){
  return Array.from({length:count},(_,i)=>clamp(Math.round((i+1)/(count+1)*90)+rnd(-4,4),6,88)).sort((a,b)=>a-b);
}

function buildOffball(teamStr,rivalStr,position){
  const oppN=clamp(Math.round((rivalStr-teamStr)/16)+rnd(0,2),0,5);
  const mateN=clamp(Math.round((teamStr-rivalStr)/22)+rnd(0,1),0,3);
  const events=[];
  for(let i=0;i<oppN;i++)events.push({min:rnd(3,89),type:"opp"});
  for(let i=0;i<mateN;i++)events.push({min:rnd(3,89),type:"mate"});
  events.sort((a,b)=>a.min-b.min);
  return {events,assists:(position==="ATT"||position==="MID")?Math.min(mateN,Math.random()<.5?1:0):0};
}

const FLAVOUR=["Míč koluje po vápně.","Rozhodčí nechává hru plynout.","Tempo na hřišti roste.","Souboj uprostřed pole.","Standardní situace u lajny."];
const OPP_LINES=["udeřil z brejku","potrestal chybu obrany","zakončil po rohu","prostřelil brankáře"];
const MATE_LINES=["Spoluhráč zvýšil náskok","Kombinace skončila v síti","Hlavička po centru padla do brány"];

function sceneHtml({title,minute,banner,hint,actions,aria}){
  return `<div class="matchStage"><div class="matchScore">${minute}</div><div class="drill" aria-live="polite"><div class="drillHud"><b>${title}</b><span>${banner}</span></div><canvas aria-label="${aria}"></canvas><div class="drillHint">${hint}</div><div class="sceneActions">${actions.map(a=>`<button type="button" data-action="${a.id}" class="${a.primary?"primary":""}">${a.label}</button>`).join("")}</div><div class="keyLegend">WASD / šipky pohyb · klik akce · mezerník střela</div></div></div>`;
}

function actorSize(scene){return Math.max(52,Math.min(86,Math.min(scene.width,scene.height)*.12));}
function drawPlayer(scene,pos,size,tint,frame=PLAYER_FRAME){scene.drawSprite("player",{x:pos.x*scene.width-size/2,y:pos.y*scene.height-size/2,width:size,height:size,...frame},tint||"#20d6c5",tint);}
function drawKeeper(scene,pos,size,tint,frame=KEEPER_FRAME){scene.drawSprite("keeper",{x:pos.x*scene.width-size/2,y:pos.y*scene.height-size/2,width:size,height:size,...frame},tint||"#f6c453",tint);}
function drawBall(scene,pos,size=28){scene.drawSprite("ball",{x:pos.x*scene.width-size/2,y:pos.y*scene.height-size/2,width:size,height:size,...BALL_FRAME},"#fff");}
function moveToward(pos,target,amount){const dx=target.x-pos.x,dy=target.y-pos.y,d=Math.hypot(dx,dy);if(d<.001)return;pos.x+=dx/d*Math.min(amount,d);pos.y+=dy/d*Math.min(amount,d);}

export function startPlayedMatch(target,game,onDone){
  const ctrl={cancelled:false,scene:null,timer:null,paused:false};
  run(target,game,onDone,ctrl);
  const stop=()=>{ctrl.cancelled=true;ctrl.scene?.stop?.();if(ctrl.timer)clearInterval(ctrl.timer);};
  stop.setPaused=paused=>{ctrl.paused=!!paused;ctrl.scene?.setPaused?.(paused);};
  return stop;
}

async function run(target,game,onDone,ctrl){
  const player=game.player,opp=pickOpponent(game),own=game.table.find(t=>t.own);
  const teamStr=own.strength+player.ovr*.28,rivalStr=opp.strength+rnd(-6,6);
  const invCount=3+(Math.random()<.5?1:0),invMinutes=planInvolvementMinutes(invCount);
  const {events,assists}=buildOffball(teamStr,rivalStr,player.position);
  const acc={opp,playerGoals:0,teammateGoals:0,oppGoals:0,shots:0,assists,tackles:0,saves:0,passes:0};
  const scoreText=min=>`${min}'  ${esc(player.club)} ${acc.playerGoals+acc.teammateGoals}:${acc.oppGoals} ${esc(opp.name)}`;
  const feed=[];
  const involvementFor={ATT:attackingInvolvement,MID:midfieldInvolvement,DEF:defensiveInvolvement,GK:goalkeeperInvolvement}[player.position]||attackingInvolvement;
  let previous=0;
  for(let i=0;i<invCount;i++){
    await fastForward(previous,invMinutes[i],i===0);
    if(ctrl.cancelled)return;
    await involvementFor(invMinutes[i],i);
    if(ctrl.cancelled)return;
    previous=invMinutes[i];
  }
  await fastForward(previous,90,false);
  if(ctrl.cancelled)return;
  showSummary(resolvePlayedMatch(game,acc));

  function fastForward(fromMin,toMin,first){
    return new Promise(resolve=>{
      if(ctrl.cancelled)return resolve();
      const duration=Math.max(3,(toMin-fromMin)/90*38)*1000;
      target.innerHTML=`<div class="matchStage fastForward"><div class="matchScore" id="ffScore">${scoreText(Math.round(fromMin))}</div><div class="ffClock" id="ffClock">${Math.round(fromMin)}'</div><div class="ffLabel">Rychloposun…</div><div class="ffFeed" id="ffFeed"></div></div>`;
      const clockEl=target.querySelector("#ffClock"),scoreEl=target.querySelector("#ffScore"),feedEl=target.querySelector("#ffFeed");
      if(first&&!feed.length)feed.push({cls:"",text:`Výkop — ${esc(player.club)} proti ${esc(opp.name)}.`});
      const pending=events.filter(e=>e.min>fromMin&&e.min<=toMin);
      let elapsed=0,last=performance.now();
      const paint=()=>feedEl.innerHTML=feed.slice(-6).map(l=>`<div class="line ${l.cls}">${l.text}</div>`).join("");
      paint();
      ctrl.timer=setInterval(()=>{
        if(ctrl.cancelled){clearInterval(ctrl.timer);return resolve();}
        const now=performance.now();if(!ctrl.paused)elapsed+=now-last;last=now;
        const t=Math.min(1,elapsed/duration),min=Math.round(fromMin+(toMin-fromMin)*t);
        clockEl.textContent=`${min}'`;
        for(const event of pending){if(!event.done&&event.min<=min){event.done=true;if(event.type==="opp"){acc.oppGoals++;feed.push({cls:"opp",text:`${event.min}' ⚽ ${esc(opp.name)} ${OPP_LINES[rnd(0,OPP_LINES.length-1)]}.`});}else{acc.teammateGoals++;feed.push({cls:"mate",text:`${event.min}' ⚽ ${MATE_LINES[rnd(0,MATE_LINES.length-1)]}.`});}paint();}}
        scoreEl.textContent=scoreText(min);
        if(t>=1){clearInterval(ctrl.timer);ctrl.timer=null;if(Math.random()<.5)feed.push({cls:"",text:FLAVOUR[rnd(0,FLAVOUR.length-1)]});resolve();}
      },60);
    });
  }

  function attackingInvolvement(minute,idx){return outfieldInvolvement(minute,idx,"ATT");}
  function midfieldInvolvement(minute,idx){return outfieldInvolvement(minute,idx,"MID");}

  function outfieldInvolvement(minute,idx,role){
    return new Promise(resolve=>{
      const roleText=role==="ATT"?{title:"Zakončení",banner:"Rozjeď útok",hint:"Klepni na spoluhráče, nebo zamiř a vystřel."}:{title:"Tvorba hry",banner:"Najdi volný prostor",hint:"Pohybem unikni presinku a přihraj volnému spoluhráči."};
      target.innerHTML=sceneHtml({title:`Zapojení ${idx+1} · ${roleText.title}`,minute:scoreText(minute),banner:roleText.banner,hint:roleText.hint,aria:roleText.title,actions:[{id:"pass",label:"Přihrát"},{id:"shoot",label:"Vystřelit",primary:true}]});
      const root=target.querySelector(".drill"),canvas=target.querySelector("canvas");
      const mods=sceneMods(player,role==="ATT"?"střelba":"přihrávky",matchFatigueFactor(player,idx));
      const speed=(.18+(player.attrs.rychlost||30)/700)*(1-matchFatigueFactor(player,idx)*.35);
      const st={player:{x:.5,y:.79},target:{x:.5,y:.79},defender:{x:.5,y:.48},mates:[{x:.24,y:.48},{x:.76,y:.43}],keeper:{x:.5,y:.16},aim:null,taken:false};
      const bestMate=()=>st.mates.slice().sort((a,b)=>distance(b,st.defender)-distance(a,st.defender))[0];
      const finish=(kind,text)=>{if(st.taken)return;st.taken=true;if(kind==="goal"){acc.playerGoals++;}if(kind==="assist"){acc.teammateGoals++;acc.assists++;acc.passes++;}feed.push({cls:kind==="goal"||kind==="assist"?"mate":"",text:`${minute}' ${text}`});root.querySelector(".drillHud span").textContent=kind==="goal"?"Gól!":kind==="assist"?"Asistence!":"Ztráta míče";scene.stop();wait(1000).then(resolve);};
      const pass=mate=>{if(st.taken)return;const targetMate=mate||bestMate();const safe=distance(targetMate,st.defender)>.12;if(safe)finish("assist",role==="MID"?"Průniková přihrávka otevřela cestu ke gólu!":"Spoluhráč proměnil tvou přihrávku!");else finish("lost","Soupeř přečetl přihrávku.");};
      const shoot=(dir="center",power=.62)=>{if(st.taken)return;acc.shots++;const keeperDir=DIRECTIONS[rnd(0,2)],lo=mods.powerLo??.28,hi=mods.powerHi??.86;if(dir!==keeperDir&&power>=lo&&power<=hi)finish("goal","Tvé zakončení skončilo v síti!");else finish("lost","Brankář přečetl zakončení.");};
      const tap=p=>{const n={x:p.x/scene.width,y:p.y/scene.height};const mate=st.mates.find(m=>distance(m,n)<.1);if(mate)pass(mate);else st.target={x:clamp01(n.x),y:clamp01(n.y)};};
      const scene=new Scene({canvas,assets:ATTACK_ASSETS,onTap:tap,onPointerMove:p=>st.aim={x:p.x/scene.width,y:p.y/scene.height},onSwipe:g=>shoot(directionForX(g.end.x/scene.width),clamp01(g.length/220)),onKey:key=>{if(key===" "||key==="spacebar")shoot(directionForX(st.aim?.x??.5),.62);if(key==="1")pass(st.mates[0]);if(key==="2")pass(st.mates[1]);},update:(dt,s)=>{
        let dx=(s.isKeyDown("d","arrowright")?1:0)-(s.isKeyDown("a","arrowleft")?1:0),dy=(s.isKeyDown("s","arrowdown")?1:0)-(s.isKeyDown("w","arrowup")?1:0);
        if(dx||dy){const d=Math.hypot(dx,dy);st.player.x=clamp01(st.player.x+dx/d*speed*dt);st.player.y=Math.max(.28,Math.min(.86,st.player.y+dy/d*speed*dt));st.target={...st.player};}else moveToward(st.player,st.target,speed*dt);
        st.mates.forEach((mate,i)=>{mate.y=Math.max(.27,mate.y-dt*(.018+i*.006));mate.x+=Math.sin(performance.now()/900+i)*dt*.004;});
        moveToward(st.defender,st.player,dt*.045*difficultySpeed());
        if(distance(st.defender,st.player)<.075)finish("lost","Soupeř tě dostihl a získal míč.");
      },render:(ctx,s)=>{
        ctx.fillStyle="#155e50";ctx.fillRect(0,0,s.width,s.height);s.drawCoverImage("pitch");
        const size=actorSize(s),open=bestMate();
        drawKeeper(s,st.keeper,size*1.05,"#f6c453");
        st.mates.forEach(m=>{drawPlayer(s,m,size,"#20aee8");s.ring(m.x*s.width,(m.y+.045)*s.height,size*.38,m===open?"#f6c453":"rgba(255,255,255,.35)",m===open?4:2);});
        drawPlayer(s,st.defender,size,"#e64d4d");drawPlayer(s,st.player,size,player.accent||"#20d6c5");drawBall(s,{x:st.player.x+.028,y:st.player.y+.025},size*.3);
        s.ring(st.player.x*s.width,(st.player.y+.05)*s.height,size*.44,"#32d7ff",4);
        if(st.aim)s.arrow({x:st.player.x*s.width,y:st.player.y*s.height},{x:st.aim.x*s.width,y:st.aim.y*s.height},"rgba(246,196,83,.8)");
        const pressure=clamp01(1-distance(st.player,st.defender)/.35);ctx.font="700 11px system-ui";ctx.fillStyle="white";ctx.fillText("Tlak soupeře",16,49);ctx.fillStyle="rgba(7,21,33,.78)";ctx.fillRect(16,54,130,12);ctx.fillStyle=pressure>.7?"#ff5e6c":"#f6c453";ctx.fillRect(16,54,130*pressure,12);
      }});
      ctrl.scene=scene;scene.start();
      root.querySelector('[data-action="pass"]').onclick=()=>pass();root.querySelector('[data-action="shoot"]').onclick=()=>shoot(directionForX(st.aim?.x??.5),.62);
      guidedIntro(root,`match_${role.toLowerCase()}`,scene,roleText.banner,`${roleText.hint} Na počítači použij WASD nebo šipky. Tato ukázka se nespustí, dokud nebudeš připraven.`);
    });
  }

  function defensiveInvolvement(minute,idx){
    return new Promise(resolve=>{
      target.innerHTML=sceneHtml({title:`Zapojení ${idx+1} · Obrana`,minute:scoreText(minute),banner:"Zavři prostor",hint:"Pohybem se postav útočníkovi do cesty. Zákrok proveď až na dosah.",aria:"Obranné zapojení",actions:[{id:"tackle",label:"Zákrok",primary:true},{id:"pass",label:"Rozehrát"}]});
      const root=target.querySelector(".drill"),canvas=target.querySelector("canvas"),tackleWindow=sceneMods(player,"obrana",matchFatigueFactor(player,idx)).window||.6;
      const st={player:{x:.5,y:.76},target:{x:.5,y:.76},attacker:{x:.5,y:.22},mate:{x:.23,y:.45},phase:"defend",taken:false};
      const finish=(kind,text)=>{if(st.taken)return;st.taken=true;if(kind==="conceded")acc.oppGoals++;feed.push({cls:kind==="conceded"?"opp":"",text:`${minute}' ${text}`});root.querySelector(".drillHud span").textContent=kind==="conceded"?"Gól soupeře":"Rozehráno";scene.stop();wait(1000).then(resolve);};
      const tackle=()=>{if(st.phase!=="defend"||st.taken)return;if(distance(st.player,st.attacker)<.14+tackleWindow*.025){acc.tackles++;st.phase="clear";root.querySelector(".drillHud span").textContent="Míč je tvůj — rozehraj";}else root.querySelector(".drillHud span").textContent="Ještě nejsi na dosah";};
      const pass=()=>{if(st.phase!=="clear")return;acc.passes++;finish("pass","Čistým zákrokem a přihrávkou jsi ukončil nebezpečí.");};
      const scene=new Scene({canvas,assets:MID_ASSETS,onTap:p=>{const n={x:p.x/scene.width,y:p.y/scene.height};if(st.phase==="defend"&&distance(n,st.attacker)<.12)tackle();else if(st.phase==="clear"&&distance(n,st.mate)<.14)pass();else st.target=n;},onSwipe:()=>tackle(),onKey:key=>{if(key===" "||key==="spacebar")tackle();if(key==="1")pass();},update:(dt,s)=>{
        let dx=(s.isKeyDown("d","arrowright")?1:0)-(s.isKeyDown("a","arrowleft")?1:0),dy=(s.isKeyDown("s","arrowdown")?1:0)-(s.isKeyDown("w","arrowup")?1:0);const speed=.2+(player.attrs.rychlost||30)/850;
        if(dx||dy){const d=Math.hypot(dx,dy);st.player.x=clamp01(st.player.x+dx/d*speed*dt);st.player.y=clamp01(st.player.y+dy/d*speed*dt);st.target={...st.player};}else moveToward(st.player,st.target,speed*dt);
        if(st.phase==="defend"){st.attacker.y+=dt*.052*difficultySpeed();st.attacker.x+=Math.sin(performance.now()/700)*dt*.018;if(st.attacker.y>.82)finish("conceded","Útočník prošel až do zakončení.");}
      },render:(ctx,s)=>{ctx.fillStyle="#165b4e";ctx.fillRect(0,0,s.width,s.height);s.drawCoverImage("pitch");const size=actorSize(s);drawPlayer(s,st.attacker,size,"#e64d4d");drawPlayer(s,st.player,size,player.accent||"#20d6c5",st.phase==="clear"?PLAYER_TACKLE_FRAME:PLAYER_FRAME);drawPlayer(s,st.mate,size,"#20aee8");if(st.phase==="clear")drawBall(s,{x:st.player.x+.025,y:st.player.y+.02},size*.3);s.ring(st.player.x*s.width,(st.player.y+.05)*s.height,size*.44,"#32d7ff");s.ring(st.mate.x*s.width,(st.mate.y+.05)*s.height,size*.38,st.phase==="clear"?"#f6c453":"rgba(255,255,255,.3)");ctx.strokeStyle=distance(st.player,st.attacker)<.14?"#35d07f":"#f6c453";ctx.lineWidth=4;ctx.beginPath();ctx.arc(st.attacker.x*s.width,st.attacker.y*s.height,size*.55,0,Math.PI*2);ctx.stroke();}});
      ctrl.scene=scene;scene.start();root.querySelector('[data-action="tackle"]').onclick=tackle;root.querySelector('[data-action="pass"]').onclick=pass;
      guidedIntro(root,"match_def",scene,"Braň viditelnou hrozbu","Útočník se skutečně pohybuje k bráně. Přibliž se a proveď zákrok; příležitost nezmizí kvůli skrytému časovači.");
    });
  }

  function goalkeeperInvolvement(minute,idx){
    return new Promise(resolve=>{
      target.innerHTML=sceneHtml({title:`Zapojení ${idx+1} · Brankář`,minute:scoreText(minute),banner:"Sleduj střelce",hint:"Po nápřahu skoč do směru letícího míče.",aria:"Brankářský zákrok",actions:[{id:"left",label:"Vlevo"},{id:"center",label:"Střed",primary:true},{id:"right",label:"Vpravo"}]});
      const root=target.querySelector(".drill"),canvas=target.querySelector("canvas"),{windowSize=.18}=sceneMods(player,"chytání",matchFatigueFactor(player,idx));
      const openSlot=DIRECTIONS[rnd(0,2)],st={phase:"windup",age:0,shotDir:DIRECTIONS[rnd(0,2)],dive:null,taken:false};
      const finish=(kind,text)=>{if(st.taken)return;st.taken=true;if(kind==="save")acc.saves++;if(kind==="conceded")acc.oppGoals++;feed.push({cls:kind==="conceded"?"opp":"",text:`${minute}' ${text}`});root.querySelector(".drillHud span").textContent=kind==="save"?"Zákrok! Rozehraj":"Gól soupeře";if(kind==="save"){st.taken=false;st.phase="distribute";st.age=0;return;}scene.stop();wait(1000).then(resolve);};
      const dive=dir=>{if(st.phase!=="flight"||st.taken)return;st.dive=dir;const progress=st.age/1.18,lo=Math.max(.16,.5-windowSize);if(dir===st.shotDir&&progress>=lo&&progress<=.98)finish("save","Přečetl jsi střelu a zasáhl!");else finish("conceded","Střela prošla mimo tvůj zákrok.");};
      const distribute=slot=>{if(st.phase!=="distribute")return;if(slot===openSlot)acc.passes++;st.taken=true;feed.push({cls:"",text:`${minute}' ${slot===openSlot?"Přesnou rozehrávkou jsi založil protiútok.":"Rozehrávka skončila v souboji."}`});root.querySelector(".drillHud span").textContent="Rozehráno";scene.stop();wait(900).then(resolve);};
      const scene=new Scene({canvas,assets:GK_ASSETS,onTap:p=>{if(st.phase==="distribute")distribute(directionForX(p.x/scene.width));},onSwipe:g=>dive(Math.abs(g.dx)>=Math.abs(g.dy)?(g.dx<0?"left":"right"):"center"),onKey:key=>{if(key==="arrowleft"||key==="a")st.phase==="distribute"?distribute("left"):dive("left");if(key==="arrowright"||key==="d")st.phase==="distribute"?distribute("right"):dive("right");if(key===" "||key==="spacebar"||key==="arrowup")st.phase==="distribute"?distribute("center"):dive("center");},update:dt=>{st.age+=dt;if(st.phase==="windup"&&st.age>=1.5){st.phase="flight";st.age=0;root.querySelector(".drillHud span").textContent="Střela letí!";}else if(st.phase==="flight"&&st.age>=1.18)finish("conceded","Míč viditelně doletěl za brankovou čáru.");},render:(ctx,s)=>{ctx.fillStyle="#205f57";ctx.fillRect(0,0,s.width,s.height);s.drawCoverImage("pitch");const size=actorSize(s),keeper={x:.5,y:.76};if(st.phase!=="distribute")drawPlayer(s,{x:.5,y:.18},size*.9,"#e64d4d");if(st.phase==="distribute"){DIRECTIONS.forEach((slot,i)=>{const pos={x:[.22,.5,.78][i],y:.42};drawPlayer(s,pos,size*.78,"#20aee8");s.ring(pos.x*s.width,(pos.y+.04)*s.height,size*.34,slot===openSlot?"#f6c453":"rgba(255,255,255,.3)");});}else{const progress=st.phase==="flight"?clamp01(st.age/1.18):0,x={left:.22,center:.5,right:.78}[st.shotDir],ball={x:.5+(x-.5)*progress,y:.29+progress*.47};drawBall(s,ball,size*.32);if(st.phase==="windup"){ctx.fillStyle="#f6c453";ctx.beginPath();ctx.arc(.5*s.width,.18*s.height,size*.12+Math.sin(st.age*8)*4,0,Math.PI*2);ctx.fill();}}const frame=st.dive==="left"?KEEPER_LEFT_FRAME:st.dive==="right"?KEEPER_RIGHT_FRAME:KEEPER_FRAME;drawKeeper(s,keeper,size*1.12,player.accent||"#20d6c5",frame);s.ring(keeper.x*s.width,(keeper.y+.06)*s.height,size*.48,"#32d7ff");}});
      ctrl.scene=scene;scene.start();DIRECTIONS.forEach(dir=>root.querySelector(`[data-action="${dir}"]`).onclick=()=>st.phase==="distribute"?distribute(dir):dive(dir));
      guidedIntro(root,"match_gk",scene,"Nejdřív čti, potom reaguj","Střelec má viditelný nápřah a míč skutečně letí. První ukázka čeká na tebe; potom rozhoduje viditelná trajektorie.");
    });
  }

  function showSummary(result){
    if(ctrl.cancelled)return;
    const label=result.gf>result.ga?"Výhra!":result.gf<result.ga?"Prohra.":"Remíza.";
    target.innerHTML=`<div class="matchSummary"><h2>${label}</h2><div class="matchScoreBig">${esc(player.club)} ${result.gf}:${result.ga} ${esc(result.opp)}</div><p>Známka <b>${result.rating}/10</b> · tvé góly <b>${result.goals}</b> · asistence <b>${result.assists}</b></p><button id="matchDone">Pokračovat</button></div>`;
    target.querySelector("#matchDone").onclick=()=>onDone(result);
  }
}
