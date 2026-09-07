import * as C from "./career.js";
import { Pitch } from "./pitch.js";
const app = document.querySelector("#app"),
  $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) => Math.round(n).toLocaleString("cs-CZ") + " Kč";
const icons = {
  overview: "◈",
  training: "◎",
  match: "⚽",
  transfers: "⇄",
  career: "◇",
  friends: "♧",
};
const tabs = {
  overview: "Přehled",
  training: "Trénink",
  match: "Zápas",
  transfers: "Přestupy",
  career: "Kariéra",
  friends: "Kamarádi",
};
let game = null,
  tab = "overview",
  pitch = null,
  screen = "menu",
  selectedSlot = 1,
  selectedPosition = "ATT",
  selectedAvatar = 0,
  selectedStyle = "",
  friend = null,
  muted = true,
  audio = null,
  saveFailed = false;
const portrait = (i, cls = "") =>
  `<img class="portrait ${cls}" src="assets/v2/avatar-${Number(i) + 1}.webp" alt="Portrét hráče">`;
const badge = (name = "TK") =>
  `<span class="crest" aria-hidden="true">${esc(
    name
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 3),
  )}<small>FC</small></span>`;
const button = (action, label, cls = "primary", extra = "") =>
  `<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3500);
}
function persist() {
  if (!C.writeSlot(game)) {
    saveFailed = true;
    toast("Uložení není dostupné. Zálohuj kariéru kódem v sekci Kamarádi.");
  } else saveFailed = false;
}
function sound(kind) {
  if (muted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.frequency.value =
      { kick: 180, good: 660, goal: 880, miss: 130 }[kind] || 440;
    gain.gain.setValueAtTime(0.05, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
    osc.start();
    osc.stop(audio.currentTime + 0.2);
  } catch {}
}
function header() {
  return `<header class="topbar"><button class="brand" data-action="menu" aria-label="Hlavní menu"><span class="brand-ball">⚽</span><span>TVOJE <b>KARIÉRA</b><small>CESTA MEZI LEGENDY</small></span></button><div class="top-meta"><span class="live-dot"></span> SEZÓNA ${game.season}<span class="divider">/</span>TÝDEN ${game.week}<span class="money">${money(game.player.peníze)}</span></div><button class="icon-button" data-action="sound" aria-label="${muted ? "Zapnout" : "Vypnout"} zvuk">${muted ? "♪̸" : "♪"}</button></header>`;
}
function nav() {
  return `<nav class="navigation" aria-label="Hlavní navigace">${Object.entries(
    tabs,
  )
    .map(
      ([k, v]) =>
        `<button data-tab="${k}" class="${tab === k ? "active" : ""}" ${tab === k ? 'aria-current="page"' : ""}><span>${icons[k]}</span>${v}${k === "transfers" && game.offers.length ? "<i></i>" : ""}</button>`,
    )
    .join("")}</nav>`;
}
function stat(label, value, max = 100) {
  return `<div class="attribute"><span>${label}</span><b>${Math.round(value)}</b><div class="meter"><i style="width:${C.clamp((value / max) * 100)}%"></i></div></div>`;
}
function playerCard() {
  const p = game.player;
  return `<section class="player-card"><div class="player-top"><span class="eyebrow">KARTA HRÁČE</span><span class="overall">${C.overall(p)}<small>CELKEM</small></span></div><div class="player-image">${portrait(p.avatar)}<span class="shirt-number">10</span></div><div class="player-info"><span class="eyebrow">${esc(C.POSITIONS[p.position].label)} · ${p.age} LET</span><h2>${esc(p.name)}</h2><p>${esc(p.style)}</p><div class="club-line">${badge(p.club)}<span>${esc(p.club)}<small>${C.tierNames[p.tier - 1]}</small></span></div></div><div class="vitals">${stat("Energie", p.energie)}${stat("Morálka", p.morálka)}</div><div class="card-foot"><span>${saveFailed ? "Uložení není dostupné" : "● Automaticky uloženo"}</span><span>SLOT ${game.slot}</span></div></section>`;
}
function title(kicker, title, sub = "") {
  return `<div class="page-title"><div><span class="eyebrow">${kicker}</span><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div></div>`;
}
function fixtureCard() {
  const f = C.fixture(game);
  return `<section class="fixture-card"><div class="section-heading"><span class="eyebrow">${esc(f.label)}</span><span class="pill">${game.prepared ? "PŘIPRAVEN NA ZÁPAS" : "TENTO TÝDEN"}</span></div><div class="versus"><div>${badge(game.player.club)}<strong>${esc(game.player.club)}</strong><small>TVŮJ TÝM</small></div><span class="vs">VS<small>${String(game.week).padStart(2, "0")}. KOLO</small></span><div>${badge(f.opponent)}<strong>${esc(f.opponent)}</strong><small>HOSTÉ</small></div></div><div class="fixture-actions">${button("play", "Odehrát zápas <span>↗</span>")}${button("simulate", "Simulovat", "secondary")}</div><p class="muted fine">Čtyři klíčové momenty. Tvůj výkon rozhoduje. Asi 1 minuta.</p></section>`;
}
function overview() {
  return `${title("NOVÝ TÝDEN. NOVÁ ŠANCE.", "Tvoje cesta začíná na hřišti.", `Malé kroky. Velké sny. Napiš další kapitolu své kariéry.`)}<div class="dashboard"><div class="left-column">${playerCard()}</div><div class="main-column">${fixtureCard()}<div class="two-cards"><section class="panel training-teaser"><span class="eyebrow">PŘÍPRAVA NA ZÁPAS</span><h2>${game.prepared ? "Příprava dokončena" : "Každý trénink se počítá."}</h2><p>${game.prepared ? "Teď ukaž na hřišti, co v tobě je." : "Zlepši své schopnosti, nebo dopřej tělu odpočinek."}</p>${button("training", game.prepared ? "Zobrazit schopnosti →" : "Na trénink →", "text-button")}</section><section class="panel"><span class="eyebrow">TRENÉROVA DŮVĚRA</span><div class="big-stat">${Math.round(game.player.důvěra)}<small>/ 100</small></div><p>${game.player.důvěra >= 70 ? "Trenér na tebe spoléhá." : "Dobré výkony otevřou dveře do sestavy."}</p><div class="meter"><i style="width:${game.player.důvěra}%"></i></div></section></div><section class="panel"><div class="section-heading"><h2>Ze šatny</h2><span class="eyebrow">POSLEDNÍ UDÁLOSTI</span></div><div class="news">${game.messages
    .slice(0, 3)
    .map((m, i) => `<p><span>${i ? "·" : "●"}</span>${esc(m)}</p>`)
    .join("")}</div></section></div></div>`;
}
function training() {
  return `${title("PŘIPRAV SE NA DALŠÍ VÝZVU", "Talent je jen začátek.", "Jeden trénink nebo odpočinek před každým zápasem. Každý trénink trvá 45 sekund.")}<div class="training-layout"><div><div class="drill-grid">${C.ATTRS.map((a, i) => `<button class="drill-card" data-drill="${a}" ${game.prepared ? "disabled" : ""}><span class="drill-number">0${i + 1}</span><span class="drill-icon">${["↯", "◎", "➚", "⛨", "◒", "∞"][i]}</span><h2>${C.focusNames[a]}</h2><p>${a.charAt(0).toUpperCase() + a.slice(1)}</p><div class="drill-bottom"><b>${game.player.attrs[a]}<small> / 99</small></b><span>HRÁT ↗</span></div></button>`).join("")}</div><section class="panel rest-card"><div><span class="eyebrow">REGENERACE</span><h2>${game.prepared ? "Na tento týden máš splněno." : "Někdy je nejlepší zpomalit."}</h2><p>Energie +30 · Morálka +5 · Bez minihry</p></div>${button("rest", "Odpočinout si", "secondary", game.prepared ? "disabled" : "")}</section></div><aside class="panel"><span class="eyebrow">TVOJE FORMA</span><h2>Detaily rozhodují.</h2>${C.ATTRS.map((a) => stat(a, game.player.attrs[a], 99)).join("")}<p class="muted">Vyšší schopnosti zlepšují rychlost, střely i zákroky. S nízkou energií se pohybuješ pomaleji.</p></aside></div>`;
}
function matchPage() {
  return `${title("ZÁPASOVÝ DEN", "Teď je to na tobě.", "Hraj klíčové momenty, nebo nech zápas vyhodnotit podle svých schopností.")}<div class="match-layout">${fixtureCard()}<section class="panel"><span class="eyebrow">JAK HRÁT</span><h2>${C.POSITIONS[game.player.position].label}</h2><ol class="help-list"><li>Klepni na hřiště a hráč poběží na místo.</li><li>Klepni na spoluhráče a přihraj.</li><li>Táhni směrem k bráně a vystřel.</li><li>Brankář: klepni do strany. Obránce: přibliž se a proveď zákrok.</li></ol><p class="muted">Počítač: šipky nebo WASD · mezerník = akce · P = přihrávka.</p></section></div>${leagueTable()}`;
}
function leagueTable() {
  return `<section class="panel league"><div class="section-heading"><h2>Ligová tabulka</h2><span class="eyebrow">${C.tierNames[game.player.tier - 1]}</span></div><div class="table-wrap"><table><thead><tr><th>#</th><th>Klub</th><th>Z</th><th>Skóre</th><th>Body</th></tr></thead><tbody>${C.standings(
    game,
  )
    .map(
      (t, i) =>
        `<tr class="${t.own ? "own" : ""}"><td>${i + 1}</td><td>${esc(t.name)}${t.own ? '<span class="you">TY</span>' : ""}</td><td>${t.played}</td><td>${t.gf}:${t.ga}</td><td><b>${t.pts}</b></td></tr>`,
    )
    .join("")}</tbody></table></div></section>`;
}
function transfers() {
  const p = game.player;
  return `${title("DALŠÍ KROK JE NA TOBĚ", "Větší hřiště. Větší sny.", "Nabídky přicházejí ve 12. a 24. týdnu a na konci sezóny.")}<section class="panel contract"><div>${badge(p.club)}<span><span class="eyebrow">TVÁ SOUČASNÁ SMLOUVA</span><h2>${esc(p.club)}</h2></span></div><div><small>TÝDENNÍ PLAT</small><strong>${money(p.plat)}</strong></div><div><small>REPUTACE</small><strong>${p.reputace}<small> / 100</small></strong></div></section><div class="offer-grid">${game.offers.length ? game.offers.map((o, i) => `<section class="panel offer">${badge(o.club)}<span class="eyebrow">${C.tierNames[o.tier - 1]}</span><h2>${esc(o.club)}</h2><p>${esc(o.role)}</p><div class="offer-pay">${money(o.salary)}<small>za týden</small></div>${stat("Důvěra trenéra", o.trust)}${button("offer", "Prohlédnout smlouvu →", "primary", `data-index="${i}"`)}</section>`).join("") : `<section class="panel empty-state"><span class="empty-icon">⇄</span><h2>Skauti tě sledují.</h2><p>Hraj zápasy a buduj reputaci. Pro vyšší soutěž potřebuješ reputaci ${24 * p.tier} a celkové hodnocení ${40 + 5 * p.tier}.</p><div class="meter"><i style="width:${Math.min(100, (p.reputace / (24 * p.tier)) * 100)}%"></i></div></section>`}</div>`;
}
function career() {
  return `${title("OD PRVNÍ KOPAČKY PO POSLEDNÍ POTLESK", "Příběh, který píšeš ty.")}<div class="stat-strip">${[
    ["Zápasy", game.stats.matches],
    ["Góly", game.stats.goals],
    ["Asistence", game.stats.assists],
    [
      "Průměrná známka",
      game.stats.matches
        ? (game.stats.ratingSum / game.stats.matches).toFixed(1)
        : "—",
    ],
  ]
    .map(([l, n]) => `<div><strong>${n}</strong><span>${l}</span></div>`)
    .join(
      "",
    )}</div><section class="panel"><div class="section-heading"><h2>Síň trofejí</h2><span class="eyebrow">${C.legacy(game)} BODŮ ODKAZU</span></div><div class="trophies">${Object.entries(
    C.trophyNames,
  )
    .map(
      ([k, n]) =>
        `<div class="trophy ${game.trophies[k] ? "won" : ""}"><img src="assets/v2/trophy-${k === "captain" ? "league" : k === "individual" ? "ballon" : k}.webp" alt="" loading="lazy"><strong>${n}</strong><small>${game.trophies[k] ? game.trophies[k] + "× získáno" : "Čeká na svůj příběh"}</small></div>`,
    )
    .join(
      "",
    )}</div></section><section class="panel"><h2>Sezóny</h2>${game.history.length ? game.history.map((h) => `<div class="history-row"><b>Sezóna ${h.season}</b><span>${esc(h.club)}</span><span>${h.rank}. místo</span><span>${h.goals} gólů</span></div>`).join("") : '<p class="muted">První sezóna právě běží. Na konci 30. týdne sem přibude její příběh.</p>'}</section><section class="panel"><h2>Život mimo hřiště</h2><p class="muted">Dopřej si vybavení nebo regeneraci. Nákup nespotřebuje týdenní přípravu.</p><div class="shop">${[
    ["Sportovní masáž", 900, 20],
    ["Nové kopačky", 1800, 10],
    ["Víkend s rodinou", 1400, 15],
  ]
    .map(([n, p, e], i) =>
      button(
        "buy",
        `${n}<small>${money(p)} · Energie +${e}</small>`,
        "secondary",
        `data-index="${i}" ${game.player.peníze < p ? "disabled" : ""}`,
      ),
    )
    .join(
      "",
    )}</div></section><div class="retire-row"><span class="muted">Kariéra končí ve 36 letech. Můžeš skončit i dříve.</span>${button("retire", "Ukončit kariéru", "text-button")}</div>`;
}
function friendsPage() {
  return `${title("FOTBAL JE LEPŠÍ VE DVOU", "Srovnej se s kamarádem.", "Kód přenese kariéru bez účtu a bez připojení k serveru.")}<div class="two-cards"><section class="panel"><h2>Tvoje kariéra do kapsy</h2><p>Vytvoř kód jako zálohu nebo ho předej kamarádovi.</p>${button("export", "Vytvořit kód kariéry", "primary")}<label class="code-label" for="export-code">Tvůj kód</label><textarea id="export-code" readonly placeholder="Zde se objeví kód kariéry."></textarea>${button("copy", "Kopírovat kód", "secondary")}</section><section class="panel"><h2>Kariéra kamaráda</h2><p>Vlož kód pro porovnání a přátelské derby.</p><label for="import-code">Kód kariéry</label><textarea id="import-code" maxlength="100000" placeholder="Vlož kód…"></textarea>${button("import", "Načíst kariéru", "secondary")}</section></div>${friend ? `<section class="panel compare"><h2>${esc(game.player.name)} <span class="muted">vs.</span> ${esc(friend.player.name)}</h2><div class="stat-strip"><div><strong>${C.overall(game.player)} : ${C.overall(friend.player)}</strong><span>Celkové hodnocení</span></div><div><strong>${game.stats.goals} : ${friend.stats.goals}</strong><span>Góly v kariéře</span></div></div><div class="button-row">${button("derby", "Přátelské derby")}${button("restore", "Obnovit do volného slotu", "secondary")}</div><p id="derby-result" role="status"></p></section>` : ""}`;
}
function render() {
  if (pitch) return;
  screen = "hub";
  app.innerHTML = `${header()}<div class="app-shell">${nav()}<main id="main">${{ overview, training, match: matchPage, transfers, career, friends: friendsPage }[tab]()}</main></div><footer class="footer">TVOJE KARIÉRA <span>Od prvního tréninku mezi legendy.</span><span>Hraješ lokálně · bez účtu</span></footer>`;
  window.scrollTo(0, 0);
  if (game.ended) hall();
  else if (game.pendingEvent) eventDialog();
  else if (game.seasonSummary) seasonDialog();
}
function menu() {
  if (pitch) {
    pitch.destroy();
    pitch = null;
  }
  screen = "menu";
  const slots = [1, 2, 3].map((i) => ({ i, g: C.readSlot(i) }));
  app.innerHTML = `<main class="menu-screen"><div class="menu-art"></div><div class="menu-top"><div class="brand"><span class="brand-ball">⚽</span><span>TVOJE <b>KARIÉRA</b></span></div><span class="eyebrow">FOTBALOVÝ PŘÍBĚH. TVOJE PRAVIDLA.</span></div><div class="menu-copy"><span class="eyebrow"><span class="live-dot"></span> Z VESNICKÉHO HŘIŠTĚ MEZI LEGENDY</span><h1>Velké sny.<br>Malé hřiště.<br><em>Tvoje kariéra.</em></h1><p>První kopačky. První gól. První velká šance.<br>Vytvoř hráče a napiš vlastní fotbalový příběh.</p>${button("new", "Začít nový příběh <span>↗</span>")}<span class="menu-note">V češtině · Na mobilu i počítači · Bez registrace</span></div><section class="save-section"><div class="section-heading"><span class="eyebrow">TVOJE PŘÍBĚHY</span><span class="eyebrow">3 MÍSTA PRO KARIÉRU</span></div><div class="save-grid">${slots.map(({ i, g }) => `<button class="save-card" data-action="${g ? "load" : "new"}" data-slot="${i}">${g ? portrait(g.player.avatar) : '<span class="empty-slot">+</span>'}<span><small>KARIÉRA 0${i}</small><strong>${g ? esc(g.player.name) : "Nový začátek"}</strong><small>${g ? `${esc(g.player.club)} · Sezóna ${g.season}` : "Tady může začít tvůj příběh."}</small></span><b>↗</b></button>`).join("")}</div></section><div class="menu-bottom"><span>TRÉNUJ. HRAJ. STAŇ SE LEGENDOU.</span><span>Ukládá se v tomto prohlížeči.</span></div></main>`;
}
function creation(slot) {
  screen = "create";
  selectedSlot = slot || [1, 2, 3].find((i) => !C.readSlot(i)) || 1;
  const occupied = C.readSlot(selectedSlot);
  app.innerHTML = `<main class="creation"><div class="creation-art"></div><div class="creation-form">${button("menu", "← Zpět", "text-button")}<span class="eyebrow">KAPITOLA 01 / PRVNÍ SMLOUVA</span><h1>Každá legenda<br>někde začíná.</h1><p>Je ti šestnáct. Před tebou je celé hřiště.</p><form id="create-form"><label for="name">Jméno na dresu</label><input id="name" name="name" maxlength="24" required autocomplete="off" placeholder="Jak se jmenuješ?" value=""><label>Vyber svůj portrét</label><div class="avatar-picker">${[0, 1, 2, 3].map((i) => `<button type="button" data-avatar="${i}" aria-label="Portrét ${i + 1}" aria-pressed="${i === selectedAvatar}" class="${i === selectedAvatar ? "selected" : ""}">${portrait(i)}</button>`).join("")}</div><label>Tvá pozice</label><div class="position-picker">${Object.entries(
    C.POSITIONS,
  )
    .map(
      ([k, v]) =>
        `<button type="button" data-position="${k}" class="${k === selectedPosition ? "selected" : ""}" aria-pressed="${k === selectedPosition}"><b>${k}</b><span>${v.label}</span></button>`,
    )
    .join(
      "",
    )}</div><label for="style">Herní styl</label><select id="style" name="style">${C.STYLES[selectedPosition].map(([s]) => `<option>${esc(s)}</option>`).join("")}</select><label for="slot">Místo pro uložení</label><select id="slot">${[1, 2, 3].map((i) => `<option value="${i}" ${i === selectedSlot ? "selected" : ""}>Kariéra ${i}${C.readSlot(i) ? " — obsazeno" : " — volné místo"}</option>`).join("")}</select><p id="overwrite-note" class="muted fine">${occupied ? "Tento slot je obsazen. Před nahrazením požádáme o potvrzení." : "Kariéra se ukládá automaticky."}</p><button class="primary" type="submit">Podepsat první smlouvu <span>↗</span></button></form></div></main>`;
}
function dialog(content, cls = "") {
  const old = $("dialog");
  if (old) old.remove();
  const d = document.createElement("dialog");
  d.className = cls;
  d.innerHTML = content;
  document.body.append(d);
  d.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (d.dataset.dismissible === "true") d.close();
  });
  d.addEventListener("close", () => d.remove());
  d.showModal();
}
function closeDialog() {
  $("dialog")?.close();
}
function confirmDialog(title, text, action, extra = "") {
  dialog(
    `<span class="eyebrow">TVÉ ROZHODNUTÍ</span><h2>${title}</h2><p>${text}</p><div class="button-row">${button(action, "Potvrdit", "primary", extra)}${button("close", "Zpět", "secondary")}</div>`,
  );
  $("dialog").dataset.dismissible = "true";
}
function eventDialog() {
  const e = game.pendingEvent;
  dialog(
    `<span class="eyebrow">MIMO HŘIŠTĚ</span><h2>${esc(e.title)}</h2><p>${esc(e.body)}</p><div class="event-choices">${e.choices
      .map((c, i) =>
        button(
          "event",
          `${esc(c.label)}<small>${Object.entries(c.effects)
            .map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`)
            .join(" · ")}</small>`,
          "secondary",
          `data-index="${i}"`,
        ),
      )
      .join("")}</div>`,
  );
}
function seasonDialog() {
  const h = game.seasonSummary;
  dialog(
    `<span class="eyebrow">SEZÓNA ${h.season} JE ZA NÁMI</span><h2>Další kapitola tvého příběhu.</h2><div class="result-score">${h.rank}. <small>místo</small></div><p>${esc(h.club)} · ${h.goals} gólů · Prémie ${money(h.prize)}</p><p>${h.earned.map(esc).join(" · ") || "Nová sezóna. Nová šance na trofej."}</p>${button("season-close", "Do nové sezóny →")}`,
  );
}
function hall() {
  dialog(
    `<span class="eyebrow">SÍŇ SLÁVY</span><h2>${esc(game.player.name)},<br>tohle je tvůj příběh.</h2><div class="result-score">${C.legacy(game)}<small>bodů odkazu</small></div><p>${game.stats.matches} zápasů · ${game.stats.goals} gólů · ${game.stats.assists} asistencí</p><p>${
      Object.entries(game.trophies)
        .filter(([, n]) => n)
        .map(([k, n]) => `${C.trophyNames[k]} ${n}×`)
        .join(" · ") || "Každý odehraný zápas byl součástí cesty."
    }</p><div class="button-row">${button("hall-menu", "Zpět k příběhům")}${button("hall-export", "Zálohovat příběh", "secondary")}</div>`,
  );
}
function startPitch(mode, focus) {
  if (game.ended) return;
  closeDialog();
  screen = "pitch";
  const kind = mode === "match" ? "ZÁPASOVÝ DEN" : "TRÉNINK";
  app.innerHTML = `<main class="play-screen"><header class="play-header"><button class="icon-button" data-action="pause" aria-label="Pozastavit hru">Ⅱ</button><div><span class="eyebrow">${kind}</span><strong>${mode === "match" ? esc(C.fixture(game).label) : C.focusNames[focus]}</strong></div><span id="play-time">${mode === "match" ? "0′" : "45 s"}</span><button class="icon-button" data-action="sound" aria-label="${muted ? "Zapnout" : "Vypnout"} zvuk">${muted ? "♪̸" : "♪"}</button></header><div class="play-layout"><section class="pitch-column"><div class="scoreboard"><span>${mode === "match" ? esc(game.player.club) : "ÚSPĚŠNÉ AKCE"}</span><b id="score">0 : 0</b><span>${mode === "match" ? esc(C.fixture(game).opponent) : "TRÉNINK"}</span></div><div class="canvas-wrap"><canvas id="pitch" tabindex="0" aria-label="Fotbalové hřiště. Šipky pro pohyb, mezerník pro akci, P pro přihrávku."></canvas><div class="pitch-tag" id="pitch-tag">MOMENT 1 / 4</div></div><div class="play-controls">${button("pitch-pass", "Přihrát", "secondary")}${button("pitch-action", "Vystřelit", "primary")}</div></section><aside class="play-aside"><span class="eyebrow">TVŮJ MOMENT</span><h1 id="play-title">Ukaž, co v tobě je.</h1><p id="play-instruction"></p><p id="play-action-count" aria-live="polite"></p><div class="control-help"><p><b>DOTYK / MYŠ</b><br>Klepnutí = pohyb / přihrávka<br>Tažení = střela / skok</p><p><b>KLÁVESNICE</b><br>Šipky nebo WASD = pohyb<br>Mezerník = akce · P = přihrávka</p></div><div class="play-player">${portrait(game.player.avatar)}<div><strong>${esc(game.player.name)}</strong><p>${C.POSITIONS[game.player.position].label} · ${C.overall(game.player)} OVR</p></div></div><p class="muted">Hru můžeš kdykoli pozastavit. Po návratu pokračuje na stejném místě.</p></aside></div></main>`;
  pitch = new Pitch($("#pitch"), {
    player: game.player,
    mode,
    focus,
    sound,
    onUpdate: (s) => {
      if (!pitch) return;
      $("#play-time").textContent =
        mode === "match" ? s.minute + "′" : s.seconds + " s";
      $("#score").textContent =
        mode === "match" ? s.result.gf + " : " + s.result.ga : s.points;
      $("#pitch-tag").textContent =
        mode === "match"
          ? `MOMENT ${s.round} / 4 · ${s.seconds} s`
          : `${s.seconds} SEKUND DO KONCE`;
      $("#play-instruction").textContent = s.instruction;
      $("#play-action-count").textContent =
        mode === "match"
          ? `Střely: ${s.result.shots} · Přihrávky: ${s.result.passes} · Zákroky: ${s.result.tackles + s.result.saves}`
          : `Úspěšné akce: ${s.points}`;
      $("#play-title").textContent = {
        attack: "Najdi cestu do sítě.",
        pass: "Vytvoř gólovou šanci.",
        defend: "Tudy cesta nevede.",
        keeper: "Poslední hráz jsi ty.",
        run: "Rychlost má svůj rytmus.",
        endurance: "Vydrž až do konce.",
      }[s.kind];
      const btn = $('[data-action="pitch-action"]');
      btn.textContent = {
        attack: "Vystřelit",
        pass: "Vystřelit",
        defend: "Zákrok",
        keeper: "Skočit",
        run: "Další branka",
        endurance: "Další značka",
      }[s.kind];
      $('[data-action="pitch-pass"]').hidden = !["attack", "pass"].includes(
        s.kind,
      );
      if (s.paused && !$("dialog")) pauseDialog();
    },
    onFinish: (result) => {
      pitch.destroy();
      pitch = null;
      if (mode === "match") {
        const r = C.finishMatch(game, result);
        persist();
        render();
        closeDialog();
        resultDialog(r);
      } else {
        C.prepare(game, focus, result.score);
        persist();
        tab = "training";
        render();
        dialog(
          `<span class="eyebrow">TRÉNINK DOKONČEN</span><h2>O krok lepší.</h2><div class="result-score">${Math.round(result.score * 100)}<small>% úspěšnost</small></div><p>${result.points} úspěšných akcí · ${esc(game.messages[0])}</p>${button("result-close", "Zpět do šatny →")}`,
        );
      }
    },
  });
}
function pauseDialog() {
  pitch?.setPause(true);
  dialog(
    `<span class="eyebrow">ODDECHOVÝ ČAS</span><h2>Hřiště na tebe počká.</h2><p>Čas stojí. Pokračuj, až budeš připraven.</p><div class="event-choices">${button("resume", "Pokračovat ve hře")}${button("abandon", "Opustit rozehranou hru", "secondary")}</div>`,
  );
}
function resultDialog(r) {
  dialog(
    `<span class="eyebrow">KONEC ZÁPASU${r.simulated ? " · SIMULACE" : ""}</span><h2>${r.gf > r.ga ? "Tohle je naše výhra!" : r.gf === r.ga ? "Bod se počítá." : "Příště to bude naše."}</h2><div class="result-score">${r.gf} <span>:</span> ${r.ga}</div><p>${esc(game.player.club)} · ${esc(r.opponent)}</p><div class="result-stats"><div><b>${r.rating.toFixed(1)}</b><small>ZNÁMKA</small></div><div><b>${r.goals || 0}</b><small>GÓLY</small></div><div><b>${r.assists || 0}</b><small>ASISTENCE</small></div></div>${button("result-close", "Zpět do šatny →")}`,
  );
}
document.addEventListener("submit", (e) => {
  if (e.target.id !== "create-form") return;
  e.preventDefault();
  selectedSlot = +$("#slot").value;
  selectedStyle = $("#style").value;
  const form = {
    name: $("#name").value,
    position: selectedPosition,
    avatar: selectedAvatar,
    style: selectedStyle,
    slot: selectedSlot,
  };
  if (C.readSlot(selectedSlot)) {
    window.pendingCreation = form;
    confirmDialog(
      "Nahradit uložený příběh?",
      `Kariéra ${selectedSlot} bude nahrazena novou hrou.`,
      "confirm-create",
    );
  } else begin(form);
});
function begin(form) {
  game = C.createCareer(form);
  persist();
  tab = "overview";
  render();
  dialog(
    `<span class="eyebrow">VÍTEJ V FC KOZLOVICE</span><h2>Tvůj první týden.</h2><ol class="help-list"><li>Trénuj jednu schopnost nebo si odpočiň.</li><li>Odehraj zápas. Na hřišti rozhoduješ ty.</li><li>Buduj reputaci a získej lepší smlouvu.</li></ol><p>Postup se ukládá automaticky. Cílem je dostat se mezi elitu a naplnit síň trofejí.</p>${button("close", "Jdeme na to →")}`,
  );
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el || el.disabled) return;
  if (el.dataset.tab) {
    tab = el.dataset.tab;
    render();
    return;
  }
  if (el.dataset.avatar) {
    selectedAvatar = +el.dataset.avatar;
    document.querySelectorAll("[data-avatar]").forEach((b) => {
      b.classList.toggle("selected", +b.dataset.avatar === selectedAvatar);
      b.setAttribute("aria-pressed", +b.dataset.avatar === selectedAvatar);
    });
    return;
  }
  if (el.dataset.position) {
    selectedPosition = el.dataset.position;
    document.querySelectorAll("[data-position]").forEach((b) => {
      b.classList.toggle("selected", b.dataset.position === selectedPosition);
      b.setAttribute("aria-pressed", b.dataset.position === selectedPosition);
    });
    $("#style").innerHTML = C.STYLES[selectedPosition]
      .map(([s]) => `<option>${esc(s)}</option>`)
      .join("");
    return;
  }
  if (el.dataset.drill) {
    if (!game.prepared) startPitch("training", el.dataset.drill);
    return;
  }
  const action = el.dataset.action,
    index = +el.dataset.index;
  switch (action) {
    case "menu":
      menu();
      break;
    case "new":
      creation(+el.dataset.slot || null);
      break;
    case "load":
      game = C.readSlot(+el.dataset.slot);
      if (game) {
        tab = "overview";
        render();
      } else toast("Tuto kariéru nelze načíst.");
      break;
    case "confirm-create":
      closeDialog();
      begin(window.pendingCreation);
      window.pendingCreation = null;
      break;
    case "close":
      closeDialog();
      break;
    case "training":
      tab = "training";
      render();
      break;
    case "rest":
      C.prepare(game, "rest");
      persist();
      render();
      toast("Regenerace dokončena. Jsi připraven na zápas.");
      break;
    case "play":
      startPitch("match");
      break;
    case "simulate": {
      const r = C.simulate(game);
      persist();
      render();
      closeDialog();
      resultDialog(r);
      break;
    }
    case "pause":
      pauseDialog();
      break;
    case "resume":
      closeDialog();
      pitch?.setPause(false);
      break;
    case "abandon":
      confirmDialog(
        "Opustit rozehranou hru?",
        "Výkon z této hry se neuloží. Týden ani energie se nezmění.",
        "confirm-abandon",
      );
      break;
    case "confirm-abandon":
      closeDialog();
      pitch?.destroy();
      pitch = null;
      render();
      break;
    case "pitch-action":
      pitch?.action();
      break;
    case "pitch-pass":
      pitch?.pass();
      break;
    case "result-close":
      closeDialog();
      render();
      break;
    case "event":
      C.chooseEvent(game, index);
      persist();
      closeDialog();
      render();
      break;
    case "season-close":
      game.seasonSummary = null;
      persist();
      closeDialog();
      render();
      break;
    case "offer": {
      const o = game.offers[index];
      confirmDialog(
        `Podepsat s ${esc(o.club)}?`,
        `${esc(o.role)} · ${money(o.salary)} týdně. Přestup zahájí novou ligovou tabulku.`,
        "confirm-offer",
        `data-index="${index}"`,
      );
      break;
    }
    case "confirm-offer":
      C.acceptOffer(game, index);
      persist();
      closeDialog();
      render();
      toast("Smlouva podepsána. Nová kapitola začíná.");
      break;
    case "buy": {
      const [price, energy] = [
        [900, 20],
        [1800, 10],
        [1400, 15],
      ][index];
      if (game.player.peníze >= price) {
        game.player.peníze -= price;
        game.player.energie = C.clamp(game.player.energie + energy);
        game.player.morálka = C.clamp(game.player.morálka + 8);
        persist();
        render();
        toast("Nákup dokončen. Energie a morálka rostou.");
      }
      break;
    }
    case "retire":
      confirmDialog(
        "Pověsit kopačky na hřebík?",
        "Kariéra se uzavře a zobrazí se Síň slávy. Toto rozhodnutí nelze vrátit.",
        "confirm-retire",
      );
      break;
    case "confirm-retire":
      game.ended = true;
      persist();
      closeDialog();
      render();
      break;
    case "hall-menu":
      closeDialog();
      menu();
      break;
    case "hall-export":
      closeDialog();
      tab = "friends";
      app.innerHTML =
        header() + `<main class="standalone">${friendsPage()}</main>`;
      $("#export-code").value = C.exportCode(game);
      break;
    case "export":
      $("#export-code").value = C.exportCode(game);
      toast("Kód je připraven. Ulož si ho na bezpečné místo.");
      break;
    case "copy": {
      const code = $("#export-code").value;
      if (!code) {
        toast("Nejdřív vytvoř kód kariéry.");
        break;
      }
      if (navigator.clipboard?.writeText)
        navigator.clipboard
          .writeText(code)
          .then(() => toast("Kód zkopírován."))
          .catch(() => {
            $("#export-code").select();
            toast("Označený kód zkopíruj ručně.");
          });
      else {
        $("#export-code").select();
        toast("Označený kód zkopíruj ručně.");
      }
      break;
    }
    case "import": {
      const loaded = C.importCode($("#import-code").value);
      if (!loaded) {
        toast("Neplatný kód kariéry. Zkontroluj, že je celý.");
        break;
      }
      friend = loaded;
      render();
      toast("Kariéra načtena pro porovnání.");
      break;
    }
    case "derby": {
      if (!friend) break;
      const a = Math.max(
          0,
          Math.round(
            1 +
              (C.overall(game.player) - C.overall(friend.player)) / 20 +
              Math.random() * 2,
          ),
        ),
        b = Math.floor(Math.random() * 3);
      $("#derby-result").textContent =
        `${game.player.name} ${a}:${b} ${friend.player.name}. ${a > b ? "Tvoje výhra!" : a === b ? "Vyrovnané derby." : "Kamarád dnes vítězí."} Přátelské utkání nemění kariéru.`;
      break;
    }
    case "restore": {
      const slot = [1, 2, 3].find((i) => !C.readSlot(i));
      if (!slot) {
        toast("Všechny tři sloty jsou obsazené. Obnova nic nepřepsala.");
        break;
      }
      const restored = structuredClone(friend);
      restored.slot = slot;
      if (C.writeSlot(restored)) toast(`Kariéra obnovena do slotu ${slot}.`);
      else toast("Obnova se nezdařila. Úložiště není dostupné.");
      break;
    }
    case "sound":
      muted = !muted;
      document.querySelectorAll('[data-action="sound"]').forEach((b) => {
        b.textContent = muted ? "♪̸" : "♪";
        b.setAttribute("aria-label", muted ? "Zapnout zvuk" : "Vypnout zvuk");
      });
      if (!muted) sound("good");
      break;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pitch && !$("dialog")) pauseDialog();
});
menu();
