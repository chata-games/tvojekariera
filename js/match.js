import { Scene } from "./scene.js";
import { pickOpponent, resolvePlayedMatch } from "./engine.js";
import { clamp, rnd } from "./state.js";

// Accelerated played match (ADR-0001): a 90-minute match compressed to 1–2 real
// minutes, alternating lightweight fast-forward stretches (off-ball events shown as
// scoreboard/mini-commentary) with ~3–4 playable shooting involvements. Goals scored
// in involvements are real match events; the rating derives from involvement play.
// Non-ATT positions temporarily fall back to the same shooting involvement (see #5).

const INV_ASSETS = {pitch:"assets/pitch_zone_attack.png", player:"assets/sprite_player.png", keeper:"assets/sprite_gk.png", ball:"assets/sprite_ball.png"};
const DIRECTIONS = ["left","center","right"];
const clamp01 = n => Math.max(0, Math.min(1, n));
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const wait = ms => new Promise(res => setTimeout(res, ms));

// Plan the clock minutes at which involvements happen, spread across the match.
function planInvolvementMinutes(count){
  const mins = [];
  for (let i = 0; i < count; i++) {
    const base = Math.round((i + 1) / (count + 1) * 90);
    mins.push(clamp(base + rnd(-4, 4), 6, 88));
  }
  return mins.sort((a, b) => a - b);
}

// Pre-roll off-ball events (opponent goals + teammate goals) from team strengths and
// give each a match minute; they are revealed during the fast-forward stretch that
// covers that minute. Player goals are added live from involvements.
function buildOffball(teamStr, rivalStr, position){
  const oppN = clamp(Math.round((rivalStr - teamStr) / 16) + rnd(0, 2), 0, 5);
  const mateN = clamp(Math.round((teamStr - rivalStr) / 22) + rnd(0, 1), 0, 3);
  const events = [];
  for (let i = 0; i < oppN; i++) events.push({min: rnd(3, 89), type: "opp"});
  for (let i = 0; i < mateN; i++) events.push({min: rnd(3, 89), type: "mate"});
  events.sort((a, b) => a.min - b.min);
  const assists = (position === "ATT" || position === "MID") ? Math.min(mateN, Math.random() < .5 ? 1 : 0) : 0;
  return {events, assists};
}

const FLAVOUR = ["Míč koluje po vápně.", "Rozhodčí nechává hru plynout.", "Tempo na hřišti roste.", "Souboj uprostřed pole.", "Standardní situace u lajny."];
const OPP_LINES = ["udeřil z brejku", "potrestal chybu obrany", "zakončil po rohu", "prostřelil brankáře"];
const MATE_LINES = ["Spoluhráč zvýšil náskok", "Kombinace skončila v síti", "Hlavička po centru padla do brány"];

function drawInvolvement(ctx, s, player){
  const w = s.width, h = s.height;
  ctx.fillStyle = "#1c7a63"; ctx.fillRect(0, 0, w, h);
  const bg = s.images.get("pitch"); if (bg?.loaded) ctx.drawImage(bg.image, 0, 0, w, h);
  s.drawSprite("keeper", {x: w * .5 - 48, y: h * .14, width: 96, height: 96}, "#20d6c5");
  s.drawSprite("ball", {x: w * .5 - 22, y: h * .72, width: 44, height: 44}, "#f6c453");
  s.drawSprite("player", {x: w * .5 - 42, y: h * .78, width: 84, height: 84, sx: 0, sy: 362, sw: 362, sh: 362}, player.accent || "#20d6c5");
  ctx.fillStyle = "rgba(246,196,83,.85)"; ctx.beginPath(); ctx.arc(w * .5, h * .72, 10, 0, Math.PI * 2); ctx.fill();
}

export function startPlayedMatch(target, game, onDone){
  const ctrl = {cancelled: false, scene: null, timer: null};
  run(target, game, onDone, ctrl);
  return () => { ctrl.cancelled = true; ctrl.scene?.stop?.(); if (ctrl.timer) clearInterval(ctrl.timer); };
}

async function run(target, game, onDone, ctrl){
  const player = game.player, opp = pickOpponent(game), own = game.table.find(t => t.own);
  const teamStr = own.strength + player.ovr * .28, rivalStr = opp.strength + rnd(-6, 6);
  const invCount = 3 + (Math.random() < .5 ? 1 : 0);
  const invMinutes = planInvolvementMinutes(invCount);
  const {events, assists} = buildOffball(teamStr, rivalStr, player.position);
  const acc = {opp, playerGoals: 0, teammateGoals: 0, oppGoals: 0, shots: 0, assists};
  const scoreText = min => `${min}'  ${esc(player.club)} ${acc.playerGoals + acc.teammateGoals}:${acc.oppGoals} ${esc(opp.name)}`;
  const feed = [];

  let prev = 0;
  for (let i = 0; i < invCount; i++) {
    await fastForward(prev, invMinutes[i], i === 0);
    if (ctrl.cancelled) return;
    await involvement(invMinutes[i], i);
    if (ctrl.cancelled) return;
    prev = invMinutes[i];
  }
  await fastForward(prev, 90, false);
  if (ctrl.cancelled) return;

  const result = resolvePlayedMatch(game, acc);
  showSummary(result);

  // Fast-forward stretch: animate the clock fromMin→toMin (real ~1s per 1.6 match-min,
  // capped) while revealing any off-ball events whose minute falls in this stretch.
  function fastForward(fromMin, toMin, first){
    return new Promise(resolve => {
      if (ctrl.cancelled) return resolve();
      const dur = Math.max(3, (toMin - fromMin) / 90 * 38) * 1000;
      target.innerHTML = `<div class="matchStage"><div class="matchScore" id="ffScore">${scoreText(Math.round(fromMin))}</div><div class="ffClock" id="ffClock">${Math.round(fromMin)}'</div><div class="ffLabel">Rychloposun…</div><div class="ffFeed" id="ffFeed"></div></div>`;
      const clockEl = target.querySelector("#ffClock"), scoreEl = target.querySelector("#ffScore"), feedEl = target.querySelector("#ffFeed");
      if (first && !feed.length) { feed.push({cls: "", text: `Výkop — ${esc(player.club)} proti ${esc(opp.name)}.`}); }
      const pending = events.filter(e => e.min > fromMin && e.min <= toMin);
      const start = performance.now();
      const paint = () => { feedEl.innerHTML = feed.slice(-6).map(l => `<div class="line ${l.cls}">${l.text}</div>`).join(""); };
      paint();
      ctrl.timer = setInterval(() => {
        if (ctrl.cancelled) { clearInterval(ctrl.timer); return resolve(); }
        const t = Math.min(1, (performance.now() - start) / dur);
        const min = Math.round(fromMin + (toMin - fromMin) * t);
        clockEl.textContent = `${min}'`;
        for (const e of pending) {
          if (!e.done && e.min <= min) {
            e.done = true;
            if (e.type === "opp") { acc.oppGoals++; feed.push({cls: "opp", text: `${e.min}' ⚽ ${esc(opp.name)} ${OPP_LINES[rnd(0, OPP_LINES.length - 1)]}.`}); }
            else { acc.teammateGoals++; feed.push({cls: "mate", text: `${e.min}' ⚽ ${MATE_LINES[rnd(0, MATE_LINES.length - 1)]}.`}); }
            paint();
          }
        }
        scoreEl.textContent = scoreText(min);
        if (t >= 1) {
          clearInterval(ctrl.timer); ctrl.timer = null;
          if (Math.random() < .5) { feed.push({cls: "", text: FLAVOUR[rnd(0, FLAVOUR.length - 1)]}); paint(); }
          resolve();
        }
      }, 60);
    });
  }

  // Playable involvement: a single shooting chance. Swipe toward the goal (direction +
  // length = power) to beat the keeper; a goal is a real match event.
  function involvement(minute, idx){
    return new Promise(resolve => {
      if (ctrl.cancelled) return resolve();
      target.innerHTML = `<div class="matchStage"><div class="matchScore">${scoreText(minute)}</div><div class="drill" aria-live="polite"><div class="drillHud"><b>Zapojení ${idx + 1}</b><span>${minute}'</span><span id="invBanner">Zakonči!</span></div><canvas aria-label="Zakončení"></canvas><div class="drillHint">Swipe na branku — délka = síla, vyhni se brankáři.</div></div></div>`;
      const canvas = target.querySelector("canvas"), banner = target.querySelector("#invBanner");
      const skill = clamp(player.attrs.střelba || 0, 0, 99);
      const powerLo = .30 - skill / 700 + (player.energie < 30 ? .04 : 0), powerHi = .80 + skill / 500;
      const st = {age: 0, taken: false, deadline: 8};
      const done = goal => {
        if (st.taken) return; st.taken = true; acc.shots++;
        if (goal) { acc.playerGoals++; if (banner) banner.textContent = "Gól!"; }
        else if (banner) banner.textContent = "Vedle!";
        feed.push({cls: goal ? "mate" : "", text: `${minute}' ${goal ? "⚽ Tvé zakončení skončilo v síti!" : "Tvá střela minula."}`});
        scene.stop();
        wait(900).then(resolve);
      };
      const scene = new Scene({
        canvas, assets: INV_ASSETS,
        onSwipe: g => {
          if (st.taken) return;
          const dir = g.direction === "left" || g.direction === "right" ? g.direction : "center";
          const power = clamp01(g.length / 220), keeper = DIRECTIONS[rnd(0, 2)];
          done(dir !== keeper && power >= powerLo && power <= powerHi);
        },
        update: dt => { if (st.taken) return; st.age += dt; if (st.age >= st.deadline) done(false); },
        render: (ctx, s) => drawInvolvement(ctx, s, player)
      });
      ctrl.scene = scene;
      scene.start();
    });
  }

  function showSummary(result){
    if (ctrl.cancelled) return;
    const w = result.gf > result.ga ? "Výhra!" : result.gf < result.ga ? "Prohra." : "Remíza.";
    target.innerHTML = `<div class="matchSummary"><h2>${w}</h2><div class="matchScoreBig">${esc(player.club)} ${result.gf}:${result.ga} ${esc(result.opp)}</div><p>Známka <b>${result.rating}/10</b> · tvé góly <b>${result.goals}</b> · asistence <b>${result.assists}</b></p><button id="matchDone">Pokračovat</button></div>`;
    target.querySelector("#matchDone").onclick = () => onDone(result);
  }
}
