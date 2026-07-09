import { ATTRS, CLUBS, POSITIONS, STYLES } from "./data.js";
const SAVE_PREFIX = "tk_save_";
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)));
export const rnd=(min,max)=>Math.floor(Math.random()*(max-min+1))+min;
export function ovr(player){
  const w = POSITIONS[player.position].weights; let sum=0, ws=0;
  for(const a of ATTRS){sum += (player.attrs[a]||0)*(w[a]||0); ws += (w[a]||0);}
  return clamp(sum/ws,0,99);
}
export function makeTable(tier, ownClub){
  return CLUBS[tier-1].map(name=>({name,pts:0,gf:0,ga:0,played:0,strength:38+tier*12+rnd(-5,8),own:name===ownClub}));
}
export function newGame(form){
  const attrs = {rychlost:34,střelba:28,přihrávky:30,obrana:28,chytání:18,fyzička:34};
  if(form.position==="GK"){attrs.chytání=38;attrs.střelba=12}
  if(form.position==="DEF") attrs.obrana=38;
  if(form.position==="MID") attrs.přihrávky=38;
  if(form.position==="ATT") attrs.střelba=38;
  const style = STYLES[form.position].find(s=>s[0]===form.style) || STYLES[form.position][0];
  for(const [k,v] of Object.entries(style[1])) attrs[k]!==undefined ? attrs[k]+=v : null;
  const club = CLUBS[0][rnd(0,CLUBS[0].length-1)];
  const game = {version:1, screen:"hub", tab:"overview", slot:1, player:{name:form.name||"Nový talent", age:16, position:form.position, style:style[0], avatar:+form.avatar||0, accent:form.accent||"#20d6c5", attrs, energie:88, morálka:72, reputace:8, peníze:3000, plat:650, důvěra:52, club, tier:1, lineup:72}, season:1, week:1, phase:"regular", schedule:{match:true,type:"liga"}, stats:{goals:0,assists:0,cleanSheets:0,matches:0,ratingSum:0,seasonGoals:0,seasonAssists:0,seasonRating:0}, trophies:{league:0,cup:0,cl:0,ws:0,ballon:0,captain:0,individual:0}, table:makeTable(1,club), cupRound:0, euroWins:0, messages:["Vítej v kariéře. Tvůj první klub čeká na rozhodnutí každý týden."], history:[], offers:[], imported:null, ended:false};
  game.player.ovr = ovr(game.player); return game;
}
export function serialize(game){return btoa(unescape(encodeURIComponent(JSON.stringify(compact(game)))));}
export function deserialize(code){return JSON.parse(decodeURIComponent(escape(atob(code.trim()))));}
export function compact(game){return JSON.parse(JSON.stringify(game));}
export function save(game, slot=game.slot||1){game.slot=slot;localStorage.setItem(SAVE_PREFIX+slot, JSON.stringify(compact({...game,slot}))); return slot;}
export function load(slot){const raw=localStorage.getItem(SAVE_PREFIX+slot); return raw?JSON.parse(raw):null;}
export function saves(){return [1,2,3].map(i=>({slot:i,game:load(i)}));}
export function del(slot){localStorage.removeItem(SAVE_PREFIX+slot);}
export function addMsg(game,msg){game.messages.unshift(msg); game.messages=game.messages.slice(0,8);}
export function advanceWeek(game){
  game.week++; game.player.peníze += game.player.plat; game.player.age = 16 + Math.floor((game.season-1)/1);
  const euro = game.player.tier>=3 && [5,15,25].includes(game.week);
  game.schedule = {match: game.week % 2 === 1, type: euro?"evropa":(game.week%10===0?"pohár":(game.player.reputace>=60&&game.week%7===0?"reprezentace":"liga"))};
  if(game.week===12 || game.week===24) createOffers(game);
  if(game.week>30) endSeason(game);
  if(game.player.age>=36) game.ended=true;
}
export function endSeason(game){
  const own = game.table.find(t=>t.own); const rank=[...game.table].sort((a,b)=>b.pts-a.pts||b.gf-a.gf).findIndex(t=>t.own)+1;
  const prize = Math.max(2000, Math.round(((13-rank)/12)*20000*game.player.tier));
  game.lastSeasonSummary={season:game.season,rank,prize};
  game.player.peníze += prize; addMsg(game,`Sezóna končí: ${rank}. místo v lize, prémie ${prize.toLocaleString("cs-CZ")} Kč.`);
  if(rank===1){game.trophies.league++; addMsg(game,`Slavíš titul v soutěži ${game.player.club}!`)}
  if(game.cupRound>=4){game.trophies.cup++; addMsg(game,"Vyhrál jsi domácí pohár.")}
  if(game.player.tier===4 && game.euroWins>=3){game.trophies.cl++; addMsg(game,"Evropa padla: Liga mistrů je tvoje.")}
  if(game.season%4===0 && game.player.reputace>=70){game.trophies.ws++; addMsg(game,"S reprezentací zvedáš nad hlavu trofej z mistrovství světa.")}
  if(game.player.tier===4 && game.player.reputace>=82 && game.stats.seasonRating>8.2){game.trophies.ballon++; addMsg(game,"Získal jsi Zlatý míč.")}
  if(game.player.důvěra>=88 && game.player.reputace>=55 && !game.trophies.captain){game.trophies.captain=1; addMsg(game,"Trenér ti svěřil kapitánskou pásku.")}
  game.history.unshift({season:game.season,club:game.player.club,rank,goals:game.stats.seasonGoals,assists:game.stats.seasonAssists,rating:game.stats.seasonRating.toFixed(1)});
  game.season++; game.week=1; game.schedule={match:true,type:"liga"}; game.table=makeTable(game.player.tier, game.player.club); game.stats.seasonGoals=0; game.stats.seasonAssists=0; game.stats.seasonRating=0; game.cupRound=0; game.euroWins=0; game.offers=[];
}
export function createOffers(game){
  game.offers=[]; const targetTier = Math.min(4, game.player.tier + (game.player.reputace>38 || game.player.ovr>58 ? 1:0));
  for(let i=0;i<3;i++){const club=CLUBS[targetTier-1][rnd(0,11)]; if(club!==game.player.club) game.offers.push({club,tier:targetTier,role:i===0?"Hvězda týmu":i===1?"Rotace":"Risk ve velkoklubu",salary:(550+targetTier*550+rnd(0,500))*(i+1),trust:i===2?38:62+rnd(0,18)});}
  addMsg(game,"Skauti poslali nové přestupové nabídky.");
}
