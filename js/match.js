import { Scene } from "./scene.js";
import { pickOpponent, resolvePlayedMatch, sceneMods, matchFatigueFactor } from "./engine.js";
import { clamp, rnd } from "./state.js";

// Accelerated played match (ADR-0001): a 90-minute match compressed to 1–2 real
// minutes, alternating lightweight fast-forward stretches (off-ball events shown as
// scoreboard/mini-commentary) with ~3–4 playable involvements. Involvement outcomes
// (goals, assists, tackles, saves, distribution) are real match events; the rating
// derives from involvement play, position-appropriately (see #5 / ADR-0001).
// ATT plays a shooting involvement (swipe to goal). MID plays a build-up/passing
// involvement (tap ground to run, tap opponent to beat the press, tap teammate to
// release a teammate for a goal, or swipe to shoot themselves). DEF plays a
// press/tackle involvement (tap ground to close down, tap opponent to tackle, tap
// teammate to distribute, or swipe to block a shot last-ditch). GK plays the
// behind-goal shot-stopping view: swipe to dive, then tap a teammate to distribute.

const INV_ASSETS = {pitch:"assets/pitch_zone_attack.png", player:"assets/sprite_player.png", keeper:"assets/sprite_gk.png", ball:"assets/sprite_ball.png"};
const MID_ASSETS = {pitch:"assets/pitch_zone_mid.png", player:"assets/sprite_player.png", ball:"assets/sprite_ball.png"};
const DEF_ASSETS = {pitch:"assets/pitch_zone_mid.png", player:"assets/sprite_player.png", ball:"assets/sprite_ball.png"};
const GK_ASSETS = {pitch:"assets/pitch_goal_view.png", keeper:"assets/sprite_gk.png", player:"assets/sprite_player.png", ball:"assets/sprite_ball.png"};
const DIRECTIONS = ["left","center","right"];
const SLOTS = ["left","center","right"];
const slotX = w => ({left:w*.22, center:w*.5, right:w*.78});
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

function drawSlots(s, ctx, openSlot, tint){
  const w = s.width, h = s.height, xs = slotX(w);
  SLOTS.forEach(slot => s.drawSprite("player", {x: xs[slot] - 34, y: h * .38, width: 68, height: 68}, slot === openSlot ? "#f6c453" : tint));
}

function drawMidInvolvement(ctx, s, player, st, openSlot){
  const w = s.width, h = s.height;
  ctx.fillStyle = "#1f6e57"; ctx.fillRect(0, 0, w, h);
  const bg = s.images.get("pitch"); if (bg?.loaded) ctx.drawImage(bg.image, 0, 0, w, h);
  if (st.phase === "press") {
    s.drawSprite("player", {x: w * .5 - 36, y: h * .34, width: 72, height: 72}, "#d65a4a");
  } else if (st.phase === "pass") {
    drawSlots(s, ctx, openSlot, "#7fb8ad");
  }
  s.drawSprite("player", {x: w * .5 - 42, y: h * .78, width: 84, height: 84}, player.accent || "#20d6c5");
}

function drawDefInvolvement(ctx, s, player, st, openSlot){
  const w = s.width, h = s.height;
  ctx.fillStyle = "#1f6e57"; ctx.fillRect(0, 0, w, h);
  const bg = s.images.get("pitch"); if (bg?.loaded) ctx.drawImage(bg.image, 0, 0, w, h);
  if (st.phase === "tackle") {
    const p = Math.min(1, st.age / 1.05);
    s.drawSprite("player", {x: w * .5 - 36, y: h * .12 + p * h * .5, width: 72, height: 72}, "#d65a4a");
  } else if (st.phase === "clear") {
    drawSlots(s, ctx, openSlot, "#7fb8ad");
  } else if (st.phase === "shot") {
    const x = {left: w * .22, center: w * .5, right: w * .78}[st.shotDir || "center"];
    s.drawSprite("ball", {x: x - 18, y: h * .2, width: 36, height: 36}, "#f6c453");
  }
  s.drawSprite("player", {x: w * .5 - 42, y: h * .78, width: 84, height: 84}, player.accent || "#20d6c5");
}

function drawGkInvolvement(ctx, s, player, st, openSlot){
  const w = s.width, h = s.height;
  ctx.fillStyle = "#257566"; ctx.fillRect(0, 0, w, h);
  const bg = s.images.get("pitch"); if (bg?.loaded) ctx.drawImage(bg.image, 0, 0, w, h);
  if (st.phase === "shot") {
    const x = {left: w * .22, center: w * .5, right: w * .78}[st.shotDir];
    const p = Math.min(1, st.age / 1.05);
    s.drawSprite("ball", {x: x - 18, y: h * .62 - p * h * .39, width: 36, height: 36}, "#f6c453");
  } else if (st.phase === "distribute") {
    drawSlots(s, ctx, openSlot, "#7fb8ad");
  }
  s.drawSprite("keeper", {x: w * .5 - 48, y: h * .68, width: 96, height: 110}, player.accent || "#20d6c5");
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
  const acc = {opp, playerGoals: 0, teammateGoals: 0, oppGoals: 0, shots: 0, assists, tackles: 0, saves: 0, passes: 0};
  const involvementFor = {ATT: involvement, MID: midInvolvement, DEF: defInvolvement, GK: gkInvolvement}[player.position] || involvement;
  const scoreText = min => `${min}'  ${esc(player.club)} ${acc.playerGoals + acc.teammateGoals}:${acc.oppGoals} ${esc(opp.name)}`;
  const feed = [];

  let prev = 0;
  for (let i = 0; i < invCount; i++) {
    await fastForward(prev, invMinutes[i], i === 0);
    if (ctrl.cancelled) return;
    await involvementFor(invMinutes[i], i);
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
      const {powerLo, powerHi} = sceneMods(player, "střelba", matchFatigueFactor(player, idx));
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

  // MID involvement: a build-up sequence. Tap the ground (open space) to carry the
  // ball forward, tap the opponent to beat the press, then either tap a teammate to
  // release them for a goal (assist) or swipe toward goal to shoot yourself.
  function midInvolvement(minute, idx){
    return new Promise(resolve => {
      if (ctrl.cancelled) return resolve();
      target.innerHTML = `<div class="matchStage"><div class="matchScore">${scoreText(minute)}</div><div class="drill" aria-live="polite"><div class="drillHud"><b>Zapojení ${idx + 1}</b><span>${minute}'</span><span id="invBanner">Rozeběhni akci</span></div><canvas aria-label="Rozehrávka"></canvas><div class="drillHint" id="invHint">Klepni na volný prostor a rozeběhni míč.</div></div></div>`;
      const canvas = target.querySelector("canvas"), banner = target.querySelector("#invBanner"), hint = target.querySelector("#invHint");
      const fatigue = matchFatigueFactor(player, idx);
      const {window: pressWindow} = sceneMods(player, "přihrávky", fatigue);
      const {powerLo: shootLo, powerHi: shootHi} = sceneMods(player, "střelba", fatigue);
      const openSlot = SLOTS[rnd(0, 2)];
      const st = {phase: "run", age: 0, taken: false};
      const setPhase = (phase, label, hintText) => { st.phase = phase; st.age = 0; if (banner) banner.textContent = label; if (hint) hint.textContent = hintText; };
      const finish = (outcome, text) => {
        if (st.taken) return; st.taken = true;
        feed.push({cls: outcome === "assist" ? "mate" : outcome === "goal" ? "mate" : "", text: `${minute}' ${text}`});
        if (banner) banner.textContent = outcome === "assist" ? "Asistence!" : outcome === "goal" ? "Gól!" : "Ztráta míče.";
        scene.stop();
        wait(900).then(resolve);
      };
      const scene = new Scene({
        canvas, assets: MID_ASSETS,
        onTap: p => {
          if (st.taken) return;
          if (st.phase === "run") { setPhase("press", "Obejdi presink", "Klepni na soupeře a obejdi ho."); return; }
          if (st.phase === "press") {
            const w = scene.width, x = w * .5;
            if (Math.abs(p.x - x) < w * .16) setPhase("pass", "Najdi spoluhráče", "Klepni na volného spoluhráče, nebo swipe na branku a zakonči sám.");
            else finish("lost", "Tvá přihrávka do presinku skončila ztrátou míče.");
            return;
          }
          if (st.phase === "pass") {
            const w = scene.width, xs = slotX(w), hitSlot = SLOTS.find(s => Math.abs(p.x - xs[s]) < w * .12);
            if (hitSlot === openSlot) { acc.passes++; acc.teammateGoals++; acc.assists++; finish("assist", "Tvá přihrávka našla spoluhráče — gól!"); }
            else finish("lost", "Přihrávka minula spoluhráče.");
          }
        },
        onSwipe: g => {
          if (st.taken || st.phase !== "pass") return;
          const dir = g.direction === "left" || g.direction === "right" ? g.direction : "center";
          const power = clamp01(g.length / 220), keeper = DIRECTIONS[rnd(0, 2)];
          acc.shots++;
          if (dir !== keeper && power >= shootLo && power <= shootHi) { acc.playerGoals++; finish("goal", "Tvé vlastní zakončení skončilo v síti!"); }
          else finish("lost", "Tvá střela minula bránu.");
        },
        update: dt => {
          if (st.taken) return; st.age += dt;
          const deadline = st.phase === "run" ? 5 : st.phase === "press" ? pressWindow + .6 : 6;
          if (st.age >= deadline) finish("lost", st.phase === "run" ? "Nestihl jsi rozehrát akci." : "Akce se rozpadla.");
        },
        render: (ctx, s) => drawMidInvolvement(ctx, s, player, st, openSlot)
      });
      ctrl.scene = scene;
      scene.start();
    });
  }

  // DEF involvement: press/tackle/interception. Tap the ground to close down space, tap
  // the opponent to tackle, then tap a teammate to distribute — or, if the tackle fails,
  // swipe to block the resulting shot as a last-ditch defender.
  function defInvolvement(minute, idx){
    return new Promise(resolve => {
      if (ctrl.cancelled) return resolve();
      target.innerHTML = `<div class="matchStage"><div class="matchScore">${scoreText(minute)}</div><div class="drill" aria-live="polite"><div class="drillHud"><b>Zapojení ${idx + 1}</b><span>${minute}'</span><span id="invBanner">Zavři prostor</span></div><canvas aria-label="Obranné zapojení"></canvas><div class="drillHint" id="invHint">Klepni na hřiště a zavři soupeři prostor.</div></div></div>`;
      const canvas = target.querySelector("canvas"), banner = target.querySelector("#invBanner"), hint = target.querySelector("#invHint");
      const {window: tackleWindow} = sceneMods(player, "obrana", matchFatigueFactor(player, idx));
      const openSlot = SLOTS[rnd(0, 2)];
      const st = {phase: "close", age: 0, taken: false};
      const setPhase = (phase, label, hintText) => { st.phase = phase; st.age = 0; if (banner) banner.textContent = label; if (hint) hint.textContent = hintText; };
      const finish = (outcome, text) => {
        if (st.taken) return; st.taken = true;
        feed.push({cls: outcome === "conceded" ? "opp" : "", text: `${minute}' ${text}`});
        if (banner) banner.textContent = outcome === "tackle" ? "Zákrok!" : outcome === "block" ? "Blok!" : outcome === "conceded" ? "Gól soupeře…" : "Přihrávka.";
        scene.stop();
        wait(900).then(resolve);
      };
      const scene = new Scene({
        canvas, assets: DEF_ASSETS,
        onTap: p => {
          if (st.taken) return;
          if (st.phase === "close") { setPhase("tackle", "Zaber míč", "Klepni na soupeře v okamžiku souboje."); return; }
          if (st.phase === "tackle") {
            const good = st.age >= tackleWindow - .25 && st.age <= tackleWindow + .35;
            if (good) { acc.tackles++; setPhase("clear", "Rozehraj obranu", "Klepni na volného spoluhráče."); }
            else { st.shotDir = DIRECTIONS[rnd(0, 2)]; setPhase("shot", "Poslední zákrok!", "Swipe do směru střely a zablokuj ji."); }
            return;
          }
          if (st.phase === "clear") {
            const w = scene.width, xs = slotX(w), hitSlot = SLOTS.find(s => Math.abs(p.x - xs[s]) < w * .12);
            if (hitSlot === openSlot) acc.passes++;
            finish("pass", hitSlot === openSlot ? "Rozehrál jsi obranu čistou přihrávkou." : "Rozehrávka nebyla přesná.");
          }
        },
        onSwipe: g => {
          if (st.taken || st.phase !== "shot") return;
          const dir = g.direction === "left" || g.direction === "right" ? g.direction : "center";
          const power = clamp01(g.length / 220);
          if (dir === st.shotDir && power >= .25 && power <= .95) { acc.tackles++; finish("block", "Zablokoval jsi střelu soupeře na poslední chvíli!"); }
          else { acc.oppGoals++; finish("conceded", "Soupeř tě obešel a skóroval."); }
        },
        update: dt => {
          if (st.taken) return; st.age += dt;
          const deadline = st.phase === "close" ? 5 : st.phase === "tackle" ? tackleWindow + 1 : st.phase === "shot" ? 3.5 : 6;
          if (st.age >= deadline) {
            if (st.phase === "shot") { acc.oppGoals++; finish("conceded", "Nestihl jsi zákrok — soupeř skóroval."); }
            else finish("pass", "Souboj se rozplynul bez zásahu.");
          }
        },
        render: (ctx, s) => drawDefInvolvement(ctx, s, player, st, openSlot)
      });
      ctrl.scene = scene;
      scene.start();
    });
  }

  // GK involvement: the behind-goal shot-stopping view. Swipe to dive at the incoming
  // shot; on a save, tap a teammate to distribute (throw/goal kick) to start the
  // counter. A missed dive is a real conceded goal.
  function gkInvolvement(minute, idx){
    return new Promise(resolve => {
      if (ctrl.cancelled) return resolve();
      target.innerHTML = `<div class="matchStage"><div class="matchScore">${scoreText(minute)}</div><div class="drill" aria-live="polite"><div class="drillHud"><b>Zapojení ${idx + 1}</b><span>${minute}'</span><span id="invBanner">Braň!</span></div><canvas aria-label="Brankářský zákrok"></canvas><div class="drillHint" id="invHint">Swipe směrem ke střele.</div></div></div>`;
      const canvas = target.querySelector("canvas"), banner = target.querySelector("#invBanner"), hint = target.querySelector("#invHint");
      const {goodLo, goodHi} = sceneMods(player, "chytání", matchFatigueFactor(player, idx));
      const openSlot = SLOTS[rnd(0, 2)];
      const st = {phase: "shot", age: 0, shotDir: DIRECTIONS[rnd(0, 2)], taken: false};
      const finish = (outcome, text) => {
        if (st.taken) return; st.taken = true;
        feed.push({cls: outcome === "conceded" ? "opp" : "", text: `${minute}' ${text}`});
        if (banner) banner.textContent = outcome === "save" ? "Zákrok!" : outcome === "conceded" ? "Gól…" : "Rozehráno.";
        scene.stop();
        wait(900).then(resolve);
      };
      const scene = new Scene({
        canvas, assets: GK_ASSETS,
        onSwipe: g => {
          if (st.taken || st.phase !== "shot") return;
          const dir = g.direction === "left" || g.direction === "right" ? g.direction : "center";
          const good = st.age >= goodLo && st.age <= goodHi;
          if (dir === st.shotDir && good) {
            acc.saves++;
            st.phase = "distribute"; st.age = 0; st.taken = false;
            if (banner) banner.textContent = "Zákrok! Rozehraj."; if (hint) hint.textContent = "Klepni na volného spoluhráče.";
          } else { acc.oppGoals++; finish("conceded", "Střela soupeře skončila v síti."); }
        },
        onTap: p => {
          if (st.phase !== "distribute" || st.taken) return;
          const w = scene.width, xs = slotX(w), hitSlot = SLOTS.find(s => Math.abs(p.x - xs[s]) < w * .12);
          if (hitSlot === openSlot) acc.passes++;
          finish("pass", hitSlot === openSlot ? "Přesně jsi rozehrál po zákroku." : "Rozehrávka po zákroku nebyla přesná.");
        },
        update: dt => {
          if (st.taken) return; st.age += dt;
          if (st.phase === "shot" && st.age > goodHi + .3) { acc.oppGoals++; finish("conceded", "Nestihl jsi zasáhnout — gól soupeře."); }
          else if (st.phase === "distribute" && st.age > 5) finish("pass", "Rozehrávka se ztratila v čase.");
        },
        render: (ctx, s) => drawGkInvolvement(ctx, s, player, st, openSlot)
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
