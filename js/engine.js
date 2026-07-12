import { POSITIONS } from "./data.js";
import { addMsg, advanceWeek, clamp, createOffers, makeTable, ovr, rnd } from "./state.js";
// state.js's `clamp` rounds to an integer (it's built for 0-99 attribute-style
// stats); the fractional timing windows / power ranges below need an unrounded
// clamp, so scene-modifier math uses this local helper instead.
const clampF = (n, min, max) => Math.max(min, Math.min(max, n));
export function trainDrill(game, focus, score01){
  const player=game.player, weight=POSITIONS[player.position]?.weights?.[focus]||1;
  const ageFactor=Math.max(.55,1-(player.age-16)*.018), levelFactor=Math.max(.2,1-(player.attrs[focus]||0)/150);
  const gain=clamp(Math.round(Math.max(0,Math.min(1,score01))*5*ageFactor*levelFactor*(.72+weight/5*.56)),0,5);
  player.attrs[focus]=clamp((player.attrs[focus]||0)+gain,0,99); player.energie=clamp(player.energie-12,0,100); player.morálka=clamp(player.morálka+(gain>=3?3:-1),0,100); player.ovr=ovr(player);
  addMsg(game,`Drill ${focus}: +${gain}. Výsledek ${Math.round(score01*100)} %.`); maybeEvent(game); advanceWeek(game);
}
export function rest(game){game.player.energie=clamp(game.player.energie+24,0,100); game.player.morálka=clamp(game.player.morálka+9,0,100); addMsg(game,"Dopřál sis odpočinek. Energie i morálka rostou."); maybeEvent(game); advanceWeek(game);}
export function resolveEvent(game, choice){
  const e=game.pendingEvent; if(!e)return; for(const [k,v] of Object.entries(choice.effects)){if(k in game.player) game.player[k]=clamp(game.player[k]+v,0,k==="peníze"?999999:100); else if(k in game.player.attrs) game.player.attrs[k]=clamp(game.player.attrs[k]+v,0,99);}
  game.player.ovr=ovr(game.player); addMsg(game, choice.text); game.pendingEvent=null;
}
export function maybeEvent(game){
  if(Math.random()>.45 || game.pendingEvent)return;
  const events=[
    {title:"Rozhovor po tréninku",body:"Novinář chce ostrou větu o tvých ambicích.",choices:[["Mluv sebevědomě",{reputace:4,morálka:-1},"Fanoušci si všímají tvé odvahy."],["Buď týmový hráč",{důvěra:4,morálka:2},"Trenér oceňuje pokoru."]]},
    {title:"Bolavý stehenní sval",body:"Fyzioterapeut radí ubrat.",choices:[["Riskni tempo",{fyzička:2,energie:-12,reputace:2},"Zabral jsi, ale tělo to cítilo."],["Léčba a led",{energie:8,důvěra:-1},"Zůstáváš zdravý pro další týdny."]]},
    {title:"Sponzor z města",body:"Místní značka nabízí bonus za reklamu.",choices:[["Podepiš",{peníze:2500,reputace:2},"Na účet přistál sponzorský bonus."],["Odmítni a trénuj",{morálka:3,střelba:1},"Soustředíš se jen na fotbal."]]},
    {title:"Setkání s hvězdou",body:"Slavná tvář ti dá jednu radu před dalším týdnem.",choices:[["Ptej se na mentalitu",{morálka:6,reputace:2},"Inspirace zafungovala."],["Ptej se na techniku",{přihrávky:2,střelba:1},"Přidáváš detail do hry."]]}
  ];
  const e=events[rnd(0,events.length-1)]; game.pendingEvent={title:e.title,body:e.body,choices:e.choices.map(c=>({label:c[0],effects:c[1],text:c[2]}))};
}
// Attribute-modified gameplay (issue #6): the single shared place where player
// attributes and energie turn into scene physics (timing windows, power ranges,
// speed multipliers) for both training drills and match involvements. Nothing
// outside this module should hand-roll its own skill/energie → physics formula.
//
// `fatigueFactor` is a continuous 0..1 measure of how tired the player is right
// now (low energie = tired). `matchFatigueFactor` layers additional fatigue that
// builds up across a single played match as involvements go by, softened by the
// fyzička attribute — a high-fyzička player holds their sharpness later into the
// match than a low-fyzička one.
export function fatigueFactor(energie){ return clampF((50-(energie ?? 50))/50, 0, 1); }
export function matchFatigueFactor(player, involvementIdx=0){
  const fyz=clamp(player.attrs?.fyzička||0,0,99), perStep=Math.max(.02,.09-fyz/1400);
  return clampF(involvementIdx*perStep,0,.4);
}
// Per-attribute scene modifiers. `extraFatigue` lets callers add match-progress
// fatigue (from matchFatigueFactor) on top of the player's current energie.
export function sceneMods(player, attrKey, extraFatigue=0){
  const skill=clamp(player.attrs?.[attrKey]||0,0,99);
  const fatigue=clampF(fatigueFactor(player.energie)+extraFatigue,0,1.4);
  switch(attrKey){
    case "rychlost": {
      const windowSize=clampF(.1+skill/900-fatigue*.05,.03,.3);
      const speedMul=clampF(1+(skill-50)/140-fatigue*.22,.55,1.45);
      return {windowSize, speedMul, goodLo:.86-windowSize, goodHi:1.06+windowSize};
    }
    case "střelba": {
      const powerLo=clampF(.32-skill/700+fatigue*.05,.05,.6), powerHi=clampF(.78+skill/500-fatigue*.03,.6,1.05);
      return {powerLo, powerHi};
    }
    case "přihrávky": {
      const window=Math.max(.25,.55+skill/220-fatigue*.18);
      return {window};
    }
    case "obrana": {
      const windowSize=clampF(.09+skill/900-fatigue*.05,.02,.3);
      const window=Math.max(.2,.5+skill/260-fatigue*.15);
      return {windowSize, window, goodLo:.74-windowSize, goodHi:.98+windowSize};
    }
    case "chytání": {
      const windowSize=clampF(.12+skill/900-fatigue*.06,.03,.32);
      return {windowSize, goodLo:.82-windowSize, goodHi:1.12+windowSize};
    }
    case "fyzička": {
      const beatLen=Math.max(.5,.95-skill/260+fatigue*.12);
      const windowSize=clampF(.11+skill/900-fatigue*.03,.03,.28);
      return {beatLen, windowSize};
    }
    default: return {};
  }
}
// Small rating cap for purely simulated matches — playing gives the upside.
export const SIM_RATING_CAP = 7;
// Pick the opponent for the scheduled match (exported so the played-match UI can name it up front).
export function pickOpponent(game){const arr=game.table.filter(t=>!t.own); return arr[rnd(0,arr.length-1)];}
// Shared post-match bookkeeping used by both simulated and played matches.
function finalizeMatch(game, opp, {gf, ga, rating, goals, assists}){
  const pos=game.player.position, own=game.table.find(t=>t.own);
  updateTable(own,opp,gf,ga);
  game.stats.matches++; game.stats.ratingSum+=rating; game.stats.seasonRating=((game.stats.seasonRating*(game.stats.matches-1))+rating)/game.stats.matches; game.stats.goals+=goals; game.stats.assists+=assists; game.stats.seasonGoals+=goals; game.stats.seasonAssists+=assists; if(pos==="GK"&&ga===0)game.stats.cleanSheets++;
  game.player.reputace=clamp(game.player.reputace+(rating>=8?4:rating>=6?1:-2),0,100); game.player.morálka=clamp(game.player.morálka+(gf>ga?5:gf<ga?-4:1),0,100); game.player.důvěra=clamp(game.player.důvěra+(rating>=7?3:-2),0,100); game.player.energie=clamp(game.player.energie-18,0,100);
  if(game.schedule.type==="pohár"&&gf>=ga) game.cupRound++;
  if(game.schedule.type==="evropa"&&gf>ga) game.euroWins=(game.euroWins||0)+1;
  if(game.schedule.type==="reprezentace"&&gf>ga){game.player.reputace=clamp(game.player.reputace+3,0,100); addMsg(game,"Výhra za národní tým ti přidala reputaci.")}
  if(game.player.reputace>=60 && !game.nationalCalled){game.nationalCalled=true; addMsg(game,"Přišla pozvánka do národního týmu.")}
  addMsg(game,`${game.player.club} ${gf}:${ga} ${opp.name}. Známka ${rating}/10, góly ${goals}, asistence ${assists}.`); maybeEvent(game); advanceWeek(game);
}
// Pure stat-based resolution (Simulovat) — no interactivity, capped match rating.
export function simulateMatch(game){
  const pos=game.player.position, energyMod=(game.player.energie-50)/18, moraleMod=(game.player.morálka-50)/25, form=rnd(-1,2);
  const playerPower=game.player.ovr+form*7+energyMod+moraleMod+(game.player.důvěra-50)/10;
  const own=game.table.find(t=>t.own), opp=pickOpponent(game); const team=own.strength+playerPower*.28, rival=opp.strength+rnd(-8,8);
  const gf=clamp((team-rival)/15+rnd(0,2)+(form>=2?1:0),0,6), ga=clamp((rival-team)/15+rnd(0,2)-(pos==="GK"&&form>=2?1:0),0,6);
  const rating=Math.min(SIM_RATING_CAP, clamp(5+form+((gf>ga)?1:gf<ga?-1:0)+rnd(-1,1),1,10));
  const goals=pos==="ATT"?Math.max(0,gf>0?rnd(0,Math.min(2,gf)):0):(pos==="MID"&&form>=2?1:0), assists=(pos==="MID"||pos==="ATT")?rnd(0,Math.min(2,gf)):0;
  finalizeMatch(game,opp,{gf,ga,rating,goals,assists});
  return {opp:opp.name,gf,ga,rating,goals,assists,simulated:true};
}
// Resolve an accelerated played match from the outcome accumulated in the UI.
// Involvement outcomes (goals, assists, tackles, saves, distribution) are real match
// events; the rating derives from involvement performance, weighted per position so
// that GK/DEF/MID are judged on their own position-relevant events rather than goals.
export function resolvePlayedMatch(game, {opp, playerGoals=0, teammateGoals=0, oppGoals=0, shots=0, assists=0, tackles=0, saves=0, passes=0}){
  const gf=clamp(playerGoals+teammateGoals,0,9), ga=clamp(oppGoals,0,9);
  const pos=game.player.position;
  const resultBonus=(gf>ga)?1:gf<ga?-1:0, energyPenalty=game.player.energie<30?-1:0, conv=shots?playerGoals/shots:0;
  let rating;
  if(pos==="GK") rating=clamp(3.5+saves*1.3-ga*1.2+(ga===0?2:0)+resultBonus+energyPenalty,1,10);
  else if(pos==="DEF") rating=clamp(3.5+tackles*1.2+(ga===0?1.5:0)-ga*.3+resultBonus+energyPenalty,1,10);
  else if(pos==="MID") rating=clamp(3.5+assists*2+playerGoals*1.2+conv*1.5+passes*.4+resultBonus+energyPenalty,1,10);
  else rating=clamp(3.5+playerGoals*1.5+conv*3+resultBonus+energyPenalty,1,10);
  finalizeMatch(game,opp,{gf,ga,rating,goals:playerGoals,assists});
  return {opp:opp.name,gf,ga,rating,goals:playerGoals,assists};
}
function updateTable(a,b,gf,ga){a.played++;b.played++;a.gf+=gf;a.ga+=ga;b.gf+=ga;b.ga+=gf;if(gf>ga)a.pts+=3;else if(gf<ga)b.pts+=3;else{a.pts++;b.pts++;}}
export function acceptOffer(game, offer){game.player.club=offer.club;game.player.tier=offer.tier;game.player.plat=offer.salary;game.player.důvěra=offer.trust;game.table=makeTable(offer.tier, offer.club); game.offers=[]; addMsg(game,`Podepsal jsi smlouvu s ${offer.club}. Role: ${offer.role}.`);}
export function buyLifestyle(game,item){if(game.player.peníze<item.price)return false; game.player.peníze-=item.price; game.player.morálka=clamp(game.player.morálka+item.morale,0,100); game.player.energie=clamp(game.player.energie+(item.energy||0),0,100); addMsg(game,`Koupeno: ${item.name}.`); return true;}
