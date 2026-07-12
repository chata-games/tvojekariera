import { POSITIONS } from "./data.js";
import { addMsg, advanceWeek, clamp, createOffers, makeTable, ovr, rnd } from "./state.js";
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
// Involvement goals are real match events; the rating derives from involvement performance.
export function resolvePlayedMatch(game, {opp, playerGoals=0, teammateGoals=0, oppGoals=0, shots=0, assists=0}){
  const gf=clamp(playerGoals+teammateGoals,0,9), ga=clamp(oppGoals,0,9);
  const conv=shots?playerGoals/shots:0;
  const rating=clamp(3.5+playerGoals*1.5+conv*3+((gf>ga)?1:gf<ga?-1:0)+(game.player.energie<30?-1:0),1,10);
  finalizeMatch(game,opp,{gf,ga,rating,goals:playerGoals,assists});
  return {opp:opp.name,gf,ga,rating,goals:playerGoals,assists};
}
function updateTable(a,b,gf,ga){a.played++;b.played++;a.gf+=gf;a.ga+=ga;b.gf+=ga;b.ga+=gf;if(gf>ga)a.pts+=3;else if(gf<ga)b.pts+=3;else{a.pts++;b.pts++;}}
export function acceptOffer(game, offer){game.player.club=offer.club;game.player.tier=offer.tier;game.player.plat=offer.salary;game.player.důvěra=offer.trust;game.table=makeTable(offer.tier, offer.club); game.offers=[]; addMsg(game,`Podepsal jsi smlouvu s ${offer.club}. Role: ${offer.role}.`);}
export function buyLifestyle(game,item){if(game.player.peníze<item.price)return false; game.player.peníze-=item.price; game.player.morálka=clamp(game.player.morálka+item.morale,0,100); game.player.energie=clamp(game.player.energie+(item.energy||0),0,100); addMsg(game,`Koupeno: ${item.name}.`); return true;}
