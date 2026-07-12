import { Scene } from "../scene.js";
const ASSETS={pitch:"assets/pitch_zone_mid.png",player:"assets/sprite_player.png"};
const SLOTS=["left","center","right"];
export function startPrihravkyDrill(target,player,done){
  target.innerHTML=`<div class="drill" aria-live="polite"><div class="drillHud"><b>Přihrávky</b><span id="drillTime">60 s</span><span id="drillScore">Přihrávky 0/0</span></div><canvas aria-label="Přihrávkový trénink"></canvas><div class="drillHint">Klepni na spoluhráče, který je volný.</div></div>`;
  const canvas=target.querySelector("canvas"),timeEl=target.querySelector("#drillTime"),scoreEl=target.querySelector("#drillScore"),state={elapsed:0,passes:0,hits:0,open:null,age:0,nextOpen:.6,active:true};
  const skill=Math.max(0,Math.min(99,player.attrs.přihrávky||0)), windowTime=.55+skill/220-(player.energie<30?.05:0);
  const clearOpen=()=>{state.open=null;state.nextOpen=.7+Math.random()*.8;scoreEl.textContent=`Přihrávky ${state.hits}/${state.passes}`;};
  const slotX=w=>({left:w*.22,center:w*.5,right:w*.78});
  const scene=new Scene({canvas,assets:ASSETS,onTap:p=>{if(!state.open)return;const w=scene.width,xs=slotX(w),hitSlot=SLOTS.find(s=>Math.abs(p.x-xs[s])<w*.12);if(hitSlot===state.open)state.hits++;state.passes++;clearOpen();},update:dt=>{if(!state.active)return;state.elapsed+=dt;if(state.open){state.age+=dt;if(state.age>windowTime){state.passes++;clearOpen();}}else{state.nextOpen-=dt;if(state.nextOpen<=0){state.open=SLOTS[Math.floor(Math.random()*3)];state.age=0;}}timeEl.textContent=`${Math.ceil(Math.max(0,60-state.elapsed))} s`;if(state.elapsed>=60)finish();},render:(ctx,s)=>{const w=s.width,h=s.height;ctx.fillStyle="#1f6e57";ctx.fillRect(0,0,w,h);const bg=s.images.get("pitch");if(bg?.loaded)ctx.drawImage(bg.image,0,0,w,h);const xs=slotX(w);SLOTS.forEach(slot=>{const open=state.open===slot;s.drawSprite("player",{x:xs[slot]-36,y:h*.4,width:72,height:72},open?"#f6c453":"#7fb8ad");});s.drawSprite("player",{x:w*.5-42,y:h*.78,width:84,height:84},player.accent||"#20d6c5");}});
  function finish(){if(!state.active)return;state.active=false;scene.stop();const score=state.passes?state.hits/state.passes:0;target.innerHTML=`<div class="drillSummary"><h2>Trénink dokončen</h2><p>Přihrávky: <b>${state.hits}/${state.passes}</b></p><p>Výsledek: <b>${Math.round(score*100)} %</b></p><button id="finishDrill">Pokračovat</button></div>`;target.querySelector("#finishDrill").onclick=()=>done(score);}
  scene.start();return()=>{state.active=false;scene.stop();};
}
