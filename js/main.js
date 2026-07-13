import { ASSETS, ATTRS, POSITIONS, STYLES, TROPHY_LABELS } from "./data.js";
import { addMsg, del, deserialize, load, newGame, save, saves, serialize } from "./state.js";
import { acceptOffer, buyLifestyle, resolveEvent, rest, simulateMatch, trainDrill } from "./engine.js";
import { startPlayedMatch } from "./match.js";
import { startChytaniDrill } from "./drills/chytani.js";
import { startRychlostDrill } from "./drills/rychlost.js";
import { startStrelbaDrill } from "./drills/strelba.js";
import { startPrihravkyDrill } from "./drills/prihravky.js";
import { startObranaDrill } from "./drills/obrana.js";
import { startFyzickaDrill } from "./drills/fyzicka.js";

const DRILLS = {rychlost:startRychlostDrill, střelba:startStrelbaDrill, přihrávky:startPrihravkyDrill, obrana:startObranaDrill, chytání:startChytaniDrill, fyzička:startFyzickaDrill};

let game = load(1);
const app = document.querySelector("#app");
const navItems = [["overview","Přehled"],["training","Trénink"],["match","Zápas"],["transfers","Přestupy"],["career","Kariéra"],["friends","Kamarádi"]];
const lifestyle = [{name:"Kvalitní kopačky",price:1800,morale:3,energy:1},{name:"Regenerace ve wellness",price:3200,morale:5,energy:8},{name:"Osobní trenér",price:6500,morale:4,energy:4}];

function img(src, cls="", alt=""){return `<img class="${cls}" src="${src}" alt="${alt}" onerror="this.remove()">`;}
function logoImg(){return `<img class="logo" src="${ASSETS.logo}" alt="Tvoje kariéra" onerror="this.closest('.logoWrap')?.classList.add('logoMissing');this.remove()">`;}
function money(n){return `${Math.round(n).toLocaleString("cs-CZ")} Kč`;}
function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));}
function render(){ if(!game) return renderMenu(); if(game.ended) return renderHall(); renderHub(); }

function renderMenu(){
  const slots=saves().map(s=>s.game?`<div class="slotRow"><button class="secondary" data-load="${s.slot}">Slot ${s.slot}: ${esc(s.game.player.name)} · sezóna ${s.game.season}</button><button class="danger iconBtn" data-delete-slot="${s.slot}" aria-label="Smazat slot ${s.slot}">×</button></div>`:`<button class="secondary" data-load="${s.slot}" disabled>Slot ${s.slot}: prázdný</button>`).join("");
  app.innerHTML=`<main class="screen menu"><section class="logoWrap">${logoImg()}<h1 class="fallbackLogo">Tvoje kariéra</h1><p>Fotbalová kariéra od vesnického hřiště až do síně slávy.</p></section><section class="card grid"><button data-new>Nová kariéra</button><div class="grid">${slots}</div><button class="secondary" data-friends-menu>Kamarádi</button></section></main>`;
}
function renderFriendsMenu(){
  app.innerHTML=`<main class="screen"><section class="card grid"><h1>Kamarádi</h1><p>Bez načtené kariéry můžeš rychle porovnat dva exportované kódy a zahrát neutrální derby.</p><textarea id="codeA" rows="4" placeholder="Kód první kariéry"></textarea><textarea id="codeB" rows="4" placeholder="Kód druhé kariéry"></textarea><button data-compare-menu>Porovnat a hrát derby</button><button class="secondary" data-menu>Zpět</button><div id="menuCompare"></div></section></main>`;
}
function topbar(){return `<div class="topbar"><div><strong>${esc(game.player.name)}</strong><div class="muted">${esc(game.player.club)} · ${POSITIONS[game.player.position].label} · OVR ${game.player.ovr}</div></div><div class="statsLine"><span class="pill">S${game.season} T${game.week}</span><span class="pill">⚡ ${game.player.energie}</span><span class="pill">🙂 ${game.player.morálka}</span><span class="pill money">${money(game.player.peníze)}</span></div></div>`;}
function nav(){return `<nav class="nav">${navItems.map(([id,l])=>`<button class="${game.tab===id?"active":""}" data-tab="${id}">${l}</button>`).join("")}</nav>`;}
function renderHub(){
  app.innerHTML=`<main class="screen">${topbar()}${eventCard()}${view()}${nav()}</main>`;
}
function eventCard(){
  if(!game.pendingEvent)return "";
  return `<section class="card grid"><h2>${esc(game.pendingEvent.title)}</h2><p>${esc(game.pendingEvent.body)}</p><div class="grid2">${game.pendingEvent.choices.map((c,i)=>`<button data-event="${i}">${esc(c.label)}</button>`).join("")}</div></section><br>`;
}
function view(){
  return ({overview,training,match,transfers,career,friends}[game.tab]||overview)();
}
function overview(){
  const rows=ATTRS.map(a=>`<div class="row"><span>${a}</span><div class="bar"><span style="width:${game.player.attrs[a]}%"></span></div><b>${game.player.attrs[a]}</b></div>`).join("");
  return `<section class="split"><div class="card grid"><h1>Přehled kariéry</h1><div class="grid2"><div class="avatar">${img(ASSETS.avatars[game.player.avatar],"","Avatar")}</div><div><div class="big">OVR ${game.player.ovr}</div><p>Reputace ${game.player.reputace}, důvěra kouče ${game.player.důvěra}, plat ${money(game.player.plat)} týdně.</p><span class="colorDot" style="background:${game.player.accent}"></span></div></div><div class="attrs">${rows}</div><button data-rest>Odpočinek na tento týden</button></div><div class="card grid"><h2>Zprávy</h2>${game.messages.map(m=>`<div class="notice">${esc(m)}</div>`).join("")}<h3>Životní styl</h3>${lifestyle.map((x,i)=>`<button class="secondary" data-buy="${i}">${esc(x.name)} · ${money(x.price)}</button>`).join("")}<button class="danger" data-retire>Ukončit kariéru</button></div></section>`;
}
function training(){
  return `<section class="card grid"><h1>Trénink</h1><p>Vyber zaměření. Každý atribut má vlastní hratelný drill na přibližně 60 sekund, přístupný pro libovolnou pozici.</p><div class="grid2 md3">${ATTRS.map(a=>`<button data-start-training="${a}">${a}</button>`).join("")}</div><div id="mini"></div></section>`;
}
function match(){
  const can=game.schedule.match;
  const label=matchTypeLabel();
  return `<section class="card grid"><h1>${img(ASSETS.ball,"ballIcon","Míč")} Zápas</h1><p>${can?`Tento týden se hraje: ${label}. Odehraj zápas jako sérii zapojení, nebo ho nech simulovat (s malým stropem známky).`:"Tento týden není zápas v kalendáři."}</p><div class="grid2"><button data-play-match ${can?"":"disabled"}>Odehrát</button><button class="secondary" data-sim-match ${can?"":"disabled"}>Simulovat</button></div><div id="matchBox"></div></section>`;
}
function matchTypeLabel(){return game.schedule.type==="evropa"?(game.player.tier>=4?"Liga mistrů":"Evropská liga"):game.schedule.type;}
function transfers(){
  return `<section class="split"><div class="card grid"><h1>Přestupy</h1><p>Nabídky přicházejí ve 12. a 24. týdnu podle reputace a OVR. Větší klub znamená vyšší plat, ale někdy menší důvěru trenéra.</p>${game.offers.length?game.offers.map((o,i)=>`<div class="notice"><b>${esc(o.club)}</b><br>Tier ${o.tier} · ${esc(o.role)} · plat ${money(o.salary)} · důvěra ${o.trust}<br><button data-offer="${i}">Podepsat</button></div>`).join(""):`<button class="secondary" data-force-offers>Požádat agenta o trh</button>`}</div><div class="card">${img(ASSETS.scout,"assetIcon","Skaut")}<h2>Dilema agenta</h2><p>Malý klub ti dá minuty a kapitánskou pásku. Velkoklub přinese peníze, slávu a tlak na výkon.</p></div></section>`;
}
function career(){
  const table=[...game.table].sort((a,b)=>b.pts-a.pts||b.gf-a.gf).map((t,i)=>`<tr><td>${i+1}</td><td>${t.own?"<b>"+esc(t.name)+"</b>":esc(t.name)}</td><td>${t.pts}</td><td>${t.gf}:${t.ga}</td></tr>`).join("");
  const trophies=Object.entries(TROPHY_LABELS).map(([k,l])=>`<div class="trophy">${img(ASSETS.trophies[k],"assetIcon",l)}<b>${l}</b><span>${game.trophies[k]||0}</span></div>`).join("");
  const summary=game.lastSeasonSummary?`<div class="notice">${img(ASSETS.ball,"ballAccent","Míč")}Konec sezóny ${game.lastSeasonSummary.season}: ${game.lastSeasonSummary.rank}. místo, prémie ${money(game.lastSeasonSummary.prize)}.</div>`:"";
  return `<section class="grid"><div class="card"><h1>Kariéra a sezóna</h1><div class="trophyGrid">${trophies}<div class="trophy"><b>Kapitán</b><span>${game.trophies.captain?"ano":"ne"}</span></div></div></div><div class="split"><div class="card"><h2>Tabulka ligy</h2><table class="table"><tr><th>#</th><th>Klub</th><th>Body</th><th>Skóre</th></tr>${table}</table></div><div class="card"><h2>Historie sezon</h2>${summary}${game.history.length?game.history.map(h=>`<p>S${h.season}: ${esc(h.club)}, ${h.rank}. místo, ${h.goals} G, ${h.assists} A, známka ${h.rating}</p>`).join(""):"<p>Zatím žádná dokončená sezóna.</p>"}</div></div></section>`;
}
function friends(){
  const code=serialize(game);
  return `<section class="grid"><div class="card grid"><h1>Kamarádi</h1><h2>Kód kariéry</h2><textarea rows="4" readonly>${code}</textarea><button data-copy-code>Kopírovat kód</button><h2>Import kamaráda</h2><textarea id="friendCode" rows="4" placeholder="Vlož kód kariéry"></textarea><button data-import>Importovat</button></div>${friendPanel()}</section>`;
}
function friendPanel(){
  if(!game.imported)return `<div class="card"><p>Po importu můžeš porovnat kariéry a spustit přátelské derby.</p></div>`;
  const f=game.imported; return `<div class="split"><div class="card"><h2>Porovnání</h2><table class="table"><tr><th></th><th>Ty</th><th>Kamarád</th></tr><tr><td>Jméno</td><td>${esc(game.player.name)}</td><td>${esc(f.player.name)}</td></tr><tr><td>OVR</td><td>${game.player.ovr}</td><td>${f.player.ovr}</td></tr><tr><td>Reputace</td><td>${game.player.reputace}</td><td>${f.player.reputace}</td></tr><tr><td>Trofeje</td><td>${sumT(game)}</td><td>${sumT(f)}</td></tr></table><button data-derby>Hrát přátelské derby</button></div><div class="card" id="derby"></div></div>`;
}
function sumT(g){return Object.values(g.trophies||{}).reduce((a,b)=>a+(+b||0),0);}
function firstEmptySlot(){const slot=saves().find(s=>!s.game); return slot?.slot||0;}
function renderCreate(){
  app.innerHTML=`<main class="screen"><section class="card grid"><h1>Tvorba postavy</h1><label class="field">Jméno<input id="name" maxlength="28" value="Jan Novák"></label><h2>Pozice</h2><div class="grid2">${Object.entries(POSITIONS).map(([k,p])=>`<button class="choice" data-pos="${k}">${p.label}</button>`).join("")}</div><h2>Herní styl</h2><div id="styles" class="grid2"></div><h2>Vzhled</h2><div class="grid2">${ASSETS.avatars.map((a,i)=>`<button class="choice avatar" data-avatar="${i}">${img(a,"","Avatar "+(i+1))}<span>Avatar ${i+1}</span></button>`).join("")}</div><label class="field">Barva dresu<input id="accent" type="color" value="#20d6c5"></label><button data-create>Začít kariéru</button><button class="secondary" data-menu>Zpět</button></section></main>`;
  selectCreate("ATT",0);
}
let createPos="ATT", createStyle=0, createAvatar=0;
function selectCreate(pos,avatar=createAvatar){createPos=pos;createAvatar=avatar;document.querySelectorAll("[data-pos]").forEach(b=>b.classList.toggle("selected",b.dataset.pos===pos));document.querySelectorAll("[data-avatar]").forEach(b=>b.classList.toggle("selected",+b.dataset.avatar===avatar));document.querySelector("#styles").innerHTML=STYLES[pos].map((s,i)=>`<button class="choice ${i===createStyle?"selected":""}" data-style="${i}">${s[0]}</button>`).join("");}
function renderHall(){
  const legacy=game.player.ovr*8+game.player.reputace*6+sumT(game)*90+game.stats.goals*3+game.stats.assists*2;
  app.innerHTML=`<main class="screen"><section class="card grid"><h1>Síň slávy</h1><div class="big">${img(ASSETS.ball,"ballAccent","Míč")}${esc(game.player.name)} · ${legacy} bodů odkazu</div><p>Kariéra skončila ve věku ${game.player.age} let. Klub: ${esc(game.player.club)}. OVR ${game.player.ovr}, reputace ${game.player.reputace}.</p><p>Statistiky: ${game.stats.goals} gólů, ${game.stats.assists} asistencí, ${game.stats.cleanSheets} čistých kont.</p><div class="trophyGrid">${Object.entries(TROPHY_LABELS).map(([k,l])=>`<div class="trophy">${img(ASSETS.trophies[k],"assetIcon",l)}<b>${l}</b><span>${game.trophies[k]||0}</span></div>`).join("")}</div><textarea rows="5" readonly>${esc(game.player.name)} v Tvoje kariéra: odkaz ${legacy}, OVR ${game.player.ovr}, trofeje ${sumT(game)}, góly ${game.stats.goals}, asistence ${game.stats.assists}.</textarea><button data-new>Nová kariéra</button><button class="secondary" data-menu>K menu</button></section></main>`;
}

let gameplaySession=null;
function closeGameplay(){
  const session=gameplaySession; gameplaySession=null;
  document.body.classList.remove("gameplay-active");
  if(document.fullscreenElement===session?.overlay) document.exitFullscreen?.().catch(()=>{});
  session?.overlay?.remove();
}
function openGameplay(host,label,onExit){
  closeGameplay();
  host.innerHTML=`<div class="gameplayOverlay" role="application" aria-label="${esc(label)}"><header class="gameplayChrome"><strong>${esc(label)}</strong><label>Tempo <select data-difficulty aria-label="Obtížnost"><option value="easy">Klidné</option><option value="normal">Normální</option><option value="hard">Rychlé</option></select></label><div><button type="button" class="secondary" data-game-help>Ovládání</button><button type="button" class="secondary" data-game-pause>Pauza</button><button type="button" class="danger" data-game-exit>Ukončit</button></div></header><div class="gameplayContent"></div><div class="gameplayHelp" hidden><div><h2>Jak hrát</h2><p><b>Dotyk:</b> klepni na hráče nebo prostor, tahem zamiř. Vždy můžeš použít tlačítka dole.</p><p><b>Počítač:</b> WASD nebo šipky pro pohyb, klik pro výběr, mezerník pro hlavní akci.</p><p>Akce nekončí skrytým časovačem. Sleduj pohyb soupeře, spoluhráčů a míče.</p><button type="button" data-help-close>Rozumím</button></div></div></div>`;
  const overlay=host.querySelector(".gameplayOverlay"),content=overlay.querySelector(".gameplayContent"),pauseButton=overlay.querySelector("[data-game-pause]"),help=overlay.querySelector(".gameplayHelp"),difficulty=overlay.querySelector("[data-difficulty]");
  difficulty.value=localStorage.getItem("tk_gameplay_difficulty")||"normal";
  const session={overlay,content,controller:null,paused:false,bind(controller){this.controller=controller;if(this.paused)controller?.setPaused?.(true);}};
  const setPaused=paused=>{session.paused=paused;session.controller?.setPaused?.(paused);pauseButton.textContent=paused?"Pokračovat":"Pauza";overlay.classList.toggle("is-paused",paused);};
  difficulty.onchange=()=>localStorage.setItem("tk_gameplay_difficulty",difficulty.value);
  pauseButton.onclick=()=>setPaused(!session.paused);
  overlay.querySelector("[data-game-help]").onclick=()=>{help.hidden=false;setPaused(true);};
  overlay.querySelector("[data-help-close]").onclick=()=>{help.hidden=true;setPaused(false);};
  overlay.querySelector("[data-game-exit]").onclick=onExit;
  gameplaySession=session;document.body.classList.add("gameplay-active");
  overlay.requestFullscreen?.({navigationUI:"hide"}).catch(()=>{});
  return session;
}
let stopDrill=null;
function endDrill(){if(stopDrill){stopDrill();stopDrill=null;}}
function startTraining(focus){
  endDrill();
  const host=document.querySelector("#mini"),session=openGameplay(host,`Trénink · ${focus}`,()=>{endDrill();closeGameplay();render();});
  stopDrill=DRILLS[focus](session.content,game.player,score=>{stopDrill=null;closeGameplay();trainDrill(game,focus,score);save(game);render();});
  session.bind(stopDrill);
}
let stopMatch=null;
function endMatch(){if(stopMatch){stopMatch();stopMatch=null;}}
function startPlayed(){
  endMatch();
  const host=document.querySelector("#matchBox"),session=openGameplay(host,"Hratelný zápas",()=>{endMatch();closeGameplay();render();});
  stopMatch=startPlayedMatch(session.content, game, ()=>{stopMatch=null;closeGameplay();save(game);render();});
  session.bind(stopMatch);
}
function simulate(){
  endMatch(); const box=document.querySelector("#matchBox");
  const result=simulateMatch(game); save(game);
  box.innerHTML=`<div class="matchSummary"><h2>Zápas simulován</h2><div class="matchScoreBig">${esc(game.player.club)} ${result.gf}:${result.ga} ${esc(result.opp)}</div><p>Známka <b>${result.rating}/10</b> (strop pro simulaci) · góly <b>${result.goals}</b> · asistence <b>${result.assists}</b></p><button data-after-match>Pokračovat</button></div>`;
}
function derby(){
  const f=game.imported, a=game.player.ovr+game.player.reputace/3+Math.random()*25, b=f.player.ovr+f.player.reputace/3+Math.random()*25;
  const ga=Math.max(0,Math.round((a-b)/18+Math.random()*3)), gb=Math.max(0,Math.round((b-a)/18+Math.random()*3));
  document.querySelector("#derby").innerHTML=`<h2>Přátelské derby</h2><div class="derbyScore">${img(ASSETS.ball,"ballAccent","Míč")}${ga}:${gb}</div><p>${esc(game.player.name)} proti ${esc(f.player.name)}. ${ga>gb?"Domácí hvězda rozhodla zápas.":gb>ga?"Kamarádův tým byl přesnější.":"Vyrovnaná bitva skončila remízou."}</p>`;
}
function menuCompare(){
  try{
    const a=deserialize(document.querySelector("#codeA").value), b=deserialize(document.querySelector("#codeB").value);
    const pa=a.player, pb=b.player, sa=pa.ovr+pa.reputace/3+Math.random()*25, sb=pb.ovr+pb.reputace/3+Math.random()*25;
    const ga=Math.max(0,Math.round((sa-sb)/18+Math.random()*3)), gb=Math.max(0,Math.round((sb-sa)/18+Math.random()*3));
    document.querySelector("#menuCompare").innerHTML=`<div class="split"><div class="card"><h2>Porovnání</h2><table class="table"><tr><th></th><th>${esc(pa.name)}</th><th>${esc(pb.name)}</th></tr><tr><td>OVR</td><td>${pa.ovr}</td><td>${pb.ovr}</td></tr><tr><td>Reputace</td><td>${pa.reputace}</td><td>${pb.reputace}</td></tr><tr><td>Trofeje</td><td>${sumT(a)}</td><td>${sumT(b)}</td></tr></table></div><div class="card"><h2>Přátelské derby</h2><div class="derbyScore">${img(ASSETS.ball,"ballAccent","Míč")}${ga}:${gb}</div><p>${ga>gb?esc(pa.name)+" ovládl zápas.":gb>ga?esc(pb.name)+" rozhodl derby.":"Derby skončilo remízou."}</p></div></div>`;
  }catch{alert("Jeden z kódů kariéry se nepodařilo načíst.");}
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b)return;
  if(b.dataset.new!==undefined){if(!firstEmptySlot())return alert("Všechny sloty jsou plné. Smaž nejdřív některý slot."); return renderCreate();}
  if(b.dataset.friendsMenu!==undefined) return renderFriendsMenu();
  if(b.dataset.menu!==undefined){game=null;return renderMenu();}
  if(b.dataset.load){game=load(b.dataset.load);return render();}
  if(b.dataset.deleteSlot){if(confirm(`Smazat uloženou kariéru ve slotu ${b.dataset.deleteSlot}?`)){del(b.dataset.deleteSlot); if(game?.slot===+b.dataset.deleteSlot) game=null; renderMenu();}return;}
  if(b.dataset.tab){endDrill();endMatch();game.tab=b.dataset.tab; save(game); return render();}
  if(b.dataset.pos){selectCreate(b.dataset.pos);return}
  if(b.dataset.avatar){selectCreate(createPos,+b.dataset.avatar);return}
  if(b.dataset.style){createStyle=+b.dataset.style; selectCreate(createPos);return}
  if(b.dataset.create!==undefined){const slot=firstEmptySlot(); if(!slot)return alert("Všechny sloty jsou plné. Smaž nejdřív některý slot."); game=newGame({name:document.querySelector("#name").value,position:createPos,style:STYLES[createPos][createStyle][0],avatar:createAvatar,accent:document.querySelector("#accent").value});save(game,slot);return render();}
  if(b.dataset.rest!==undefined){rest(game);save(game);return render();}
  if(b.dataset.startTraining) return startTraining(b.dataset.startTraining);
  if(b.dataset.playMatch!==undefined) return startPlayed();
  if(b.dataset.simMatch!==undefined) return simulate();
  if(b.dataset.afterMatch!==undefined) return render();
  if(b.dataset.event){resolveEvent(game,game.pendingEvent.choices[+b.dataset.event]);save(game);return render();}
  if(b.dataset.forceOffers!==undefined){import("./state.js").then(m=>{m.createOffers(game);save(game);render();});return}
  if(b.dataset.offer){acceptOffer(game,game.offers[+b.dataset.offer]);save(game);return render();}
  if(b.dataset.buy){buyLifestyle(game,lifestyle[+b.dataset.buy]);save(game);return render();}
  if(b.dataset.retire!==undefined){game.ended=true;save(game);return render();}
  if(b.dataset.copyCode!==undefined){navigator.clipboard?.writeText(serialize(game));addMsg(game,"Kód kariéry byl připraven ke zkopírování.");save(game);return render();}
  if(b.dataset.import!==undefined){try{game.imported=deserialize(document.querySelector("#friendCode").value);addMsg(game,"Kamarádova kariéra importována.");save(game);render();}catch{alert("Kód kariéry se nepodařilo načíst.");}return}
  if(b.dataset.derby!==undefined)return derby();
  if(b.dataset.compareMenu!==undefined)return menuCompare();
});
render();
