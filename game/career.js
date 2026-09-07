import { ATTRS, CLUBS, POSITIONS, STYLES } from "../js/data.js";
export { ATTRS, CLUBS, POSITIONS, STYLES };
export const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const overall = (p) =>
  Math.round(
    ATTRS.reduce(
      (n, a) => n + p.attrs[a] * POSITIONS[p.position].weights[a],
      0,
    ) / Object.values(POSITIONS[p.position].weights).reduce((a, b) => a + b),
  );
export const tierNames = [
  "Okresní liga",
  "Národní liga",
  "Evropská liga",
  "Světová elita",
];
export const focusNames = {
  rychlost: "Slalom",
  střelba: "Zakončení",
  přihrávky: "Přesná přihrávka",
  obrana: "Čistý zákrok",
  chytání: "Brankářská škola",
  fyzička: "Vytrvalostní okruh",
};
export const trophyNames = {
  league: "Mistr ligy",
  cup: "Domácí pohár",
  cl: "Liga mistrů",
  ws: "Mistr světa",
  ballon: "Zlatý míč",
  captain: "Kapitán",
  individual: "Hvězda sezóny",
};
const rand = (n) => Math.floor(Math.random() * n);
export function table(tier, club) {
  return CLUBS[tier - 1].map((name) => ({
    name,
    pts: 0,
    gf: 0,
    ga: 0,
    played: 0,
    own: name === club,
  }));
}
export function createCareer({
  name,
  position = "ATT",
  style,
  avatar = 0,
  slot = 1,
}) {
  const attrs = {
    rychlost: 40,
    střelba: 32,
    přihrávky: 34,
    obrana: 30,
    chytání: 20,
    fyzička: 40,
  };
  attrs[
    { ATT: "střelba", MID: "přihrávky", DEF: "obrana", GK: "chytání" }[position]
  ] = 44;
  const selected =
    STYLES[position].find((s) => s[0] === style) || STYLES[position][0];
  for (const [a, n] of Object.entries(selected[1]))
    if (a in attrs) attrs[a] += n;
  const club = CLUBS[0][0];
  return {
    version: 2,
    slot,
    player: {
      name: name.trim().slice(0, 24) || "Nový talent",
      position,
      style: selected[0],
      avatar,
      age: 16,
      attrs,
      energie: 90,
      morálka: 75,
      reputace: 8,
      peníze: 3000,
      plat: 650,
      důvěra: 55,
      club,
      tier: 1,
    },
    week: 1,
    season: 1,
    prepared: false,
    stats: {
      matches: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      tackles: 0,
      ratingSum: 0,
      seasonMatches: 0,
      seasonGoals: 0,
      seasonRating: 0,
    },
    trophies: {
      league: 0,
      cup: 0,
      cl: 0,
      ws: 0,
      ballon: 0,
      captain: 0,
      individual: 0,
    },
    table: table(1, club),
    offers: [],
    history: [],
    messages: ["První smlouva je tvoje. Teď začíná skutečný fotbal."],
    cupWins: 0,
    euroWins: 0,
    worldWins: 0,
    ended: false,
  };
}
export function note(g, text) {
  g.messages.unshift(text);
  g.messages = g.messages.slice(0, 12);
}
export function fixture(g) {
  const type =
    g.week % 10 === 0
      ? "cup"
      : g.player.tier >= 3 && [5, 15, 25].includes(g.week)
        ? "cl"
        : g.player.reputace >= 60 && [7, 14, 21, 28].includes(g.week)
          ? "national"
          : "league";
  const rivals = g.table.filter((t) => !t.own);
  const rival = rivals[(g.week - 1) % rivals.length];
  return {
    opponent: rival.name,
    type,
    label: {
      cup: "Domácí pohár",
      cl: "Evropský pohár",
      national: "Reprezentace",
      league: tierNames[g.player.tier - 1],
    }[type],
  };
}
export function prepare(g, focus, score = 0) {
  if (g.prepared || g.ended) return false;
  if (focus === "rest") {
    g.player.energie = clamp(g.player.energie + 30);
    g.player.morálka = clamp(g.player.morálka + 5);
    note(g, "Regenerace dokončena. Energie +30.");
  } else {
    if (!ATTRS.includes(focus)) return false;
    const gain = Math.max(
      1,
      Math.round(
        (1 + clamp(score, 0, 1) * 4) * (1 - g.player.attrs[focus] / 160),
      ),
    );
    g.player.attrs[focus] = clamp(g.player.attrs[focus] + gain, 0, 99);
    g.player.energie = clamp(g.player.energie - 12);
    g.player.morálka = clamp(g.player.morálka + 2);
    note(g, `Trénink: ${focus} +${gain}.`);
  }
  g.prepared = true;
  return true;
}
function addResult(a, b, gf, ga) {
  a.played++;
  b.played++;
  a.gf += gf;
  a.ga += ga;
  b.gf += ga;
  b.ga += gf;
  if (gf > ga) a.pts += 3;
  else if (gf < ga) b.pts += 3;
  else {
    a.pts++;
    b.pts++;
  }
}
export const standings = (g) =>
  [...g.table].sort(
    (a, b) =>
      b.pts - a.pts ||
      b.gf - b.ga - (a.gf - a.ga) ||
      b.gf - a.gf ||
      a.name.localeCompare(b.name),
  );
export function finishMatch(g, result) {
  if (g.ended) return null;
  const f = fixture(g),
    { gf, ga } = result;
  let rating = clamp(result.rating, 1, result.simulated ? 7 : 10);
  const s = g.stats,
    p = g.player;
  const summary = {
    ...result,
    rating,
    opponent: f.opponent,
    competition: f.label,
    week: g.week,
  };
  s.matches++;
  s.seasonMatches++;
  s.goals += result.goals || 0;
  s.seasonGoals += result.goals || 0;
  s.assists += result.assists || 0;
  s.saves += result.saves || 0;
  s.tackles += result.tackles || 0;
  s.ratingSum += rating;
  s.seasonRating += (rating - s.seasonRating) / s.seasonMatches;
  if (f.type === "league") {
    const own = g.table.find((t) => t.own),
      opp = g.table.find((t) => t.name === f.opponent);
    addResult(own, opp, gf, ga);
    const rest = g.table.filter((t) => t !== own && t !== opp);
    for (let i = 0; i < rest.length; i += 2)
      addResult(rest[i], rest[i + 1], rand(4), rand(4));
  }
  if (f.type === "cup" && gf > ga) g.cupWins++;
  if (f.type === "cl" && gf > ga) g.euroWins++;
  if (f.type === "national" && gf > ga) g.worldWins++;
  p.energie = clamp(p.energie - 18 + 10);
  p.morálka = clamp(p.morálka + (gf > ga ? 5 : gf < ga ? -4 : 1));
  p.reputace = clamp(p.reputace + (rating >= 8 ? 4 : rating >= 6 ? 2 : -1));
  p.důvěra = clamp(p.důvěra + (rating >= 7 ? 3 : -2));
  p.peníze += p.plat + (gf > ga ? 350 * p.tier : 0);
  note(g, `${p.club} ${gf}:${ga} ${f.opponent} · známka ${rating.toFixed(1)}`);
  g.week++;
  g.prepared = false;
  g.lastMatch = summary;
  if ([6, 16, 26].includes(g.week))
    g.pendingEvent = events[(g.season + g.week) % events.length];
  if ([12, 24].includes(g.week)) makeOffers(g);
  if (g.week > 30) endSeason(g);
  return summary;
}
export function simulate(g) {
  const p = g.player,
    skill = overall(p),
    power = (skill - 40) / 25 + (p.energie - 50) / 70;
  const gf = Math.round(clamp(rand(3) + power, 0, 5)),
    ga = rand(4);
  const goals =
    p.position === "ATT"
      ? Math.min(gf, rand(3))
      : p.position === "MID"
        ? Math.min(gf, rand(2))
        : 0;
  return finishMatch(g, {
    gf,
    ga,
    goals,
    assists: Math.min(gf - goals, p.position === "MID" ? rand(3) : rand(2)),
    saves: p.position === "GK" ? rand(4) : 0,
    tackles: p.position === "DEF" ? rand(4) : 0,
    rating: clamp(5 + (gf > ga ? 1 : 0) + power / 2, 3, 7),
    simulated: true,
  });
}
export function makeOffers(g) {
  const p = g.player,
    up = p.reputace >= 24 * p.tier && overall(p) >= 40 + 5 * p.tier,
    tier = Math.min(4, p.tier + (up ? 1 : 0));
  g.offers = CLUBS[tier - 1]
    .filter((n) => n !== p.club)
    .slice((g.season % 3) * 3, (g.season % 3) * 3 + 3)
    .map((club, i) => ({
      club,
      tier,
      role: ["Základní sestava", "Klíčový hráč", "Boj o sestavu"][i],
      salary: 650 * tier * (i + 2),
      trust: [65, 80, 45][i],
    }));
  note(g, "Přišly nové nabídky. Prohlédni si přestupový trh.");
}
export function acceptOffer(g, index) {
  const offer = g.offers[index];
  if (!offer || g.ended) return false;
  const old = g.player.club;
  Object.assign(g.player, {
    club: offer.club,
    tier: offer.tier,
    plat: offer.salary,
    důvěra: offer.trust,
  });
  g.table = table(offer.tier, offer.club);
  g.offers = [];
  note(g, `Přestup: ${old} → ${offer.club}.`);
  return true;
}
export function endSeason(g) {
  const rank = standings(g).findIndex((t) => t.own) + 1,
    p = g.player,
    earned = [];
  const award = (k) => {
    g.trophies[k]++;
    earned.push(trophyNames[k]);
  };
  if (rank === 1) award("league");
  if (g.cupWins >= 3) award("cup");
  if (p.tier === 4 && g.euroWins >= 3) award("cl");
  if (g.season % 4 === 0 && g.worldWins >= 4) award("ws");
  if (p.tier === 4 && g.stats.seasonRating >= 8 && p.reputace >= 80)
    award("ballon");
  if (g.stats.seasonRating >= 8) award("individual");
  if (p.důvěra >= 90 && !g.trophies.captain) award("captain");
  const prize = (13 - rank) * 500 * p.tier;
  p.peníze += prize;
  const summary = {
    season: g.season,
    club: p.club,
    rank,
    goals: g.stats.seasonGoals,
    rating: g.stats.seasonRating,
    prize,
    earned,
  };
  g.history.unshift(summary);
  g.seasonSummary = summary;
  note(g, `Sezóna ${g.season}: ${rank}. místo. Prémie ${prize} Kč.`);
  g.season++;
  g.week = 1;
  p.age = 15 + g.season;
  p.energie = 100;
  g.table = table(p.tier, p.club);
  g.stats.seasonMatches = 0;
  g.stats.seasonGoals = 0;
  g.stats.seasonRating = 0;
  g.cupWins = 0;
  g.euroWins = 0;
  g.worldWins = 0;
  makeOffers(g);
  if (p.age >= 36) g.ended = true;
}
export const events = [
  {
    title: "Mikrofon je tvůj",
    body: "Po zápase čeká reportér. Co vzkážeš fanouškům?",
    choices: [
      {
        label: "Jednou budu hrát za nejlepší.",
        effects: { reputace: 4, morálka: 2 },
      },
      { label: "Výhra patří celému týmu.", effects: { důvěra: 6, morálka: 3 } },
    ],
  },
  {
    title: "Nabídka od sponzora",
    body: "Místní sportovní obchod chce tvoji tvář na plakát. Focení zabere volné odpoledne.",
    choices: [
      {
        label: "Jdu do toho. +2 500 Kč",
        effects: { peníze: 2500, energie: -8 },
      },
      { label: "Dnes potřebuji odpočívat.", effects: { energie: 15 } },
    ],
  },
  {
    title: "Ještě jeden trénink?",
    body: "Kapitán tě zve na individuální trénink po zápase.",
    choices: [
      { label: "Přidám se. Důvěra +8", effects: { důvěra: 8, energie: -12 } },
      { label: "Dám tělu čas. Energie +12", effects: { energie: 12 } },
    ],
  },
];
export function chooseEvent(g, index) {
  const choice = g.pendingEvent?.choices[index];
  if (!choice) return;
  for (const [k, v] of Object.entries(choice.effects))
    g.player[k] =
      k === "peníze" ? Math.max(0, g.player[k] + v) : clamp(g.player[k] + v);
  note(g, choice.label);
  g.pendingEvent = null;
}
export const legacy = (g) =>
  Math.round(
    g.stats.matches * 2 +
      g.stats.goals * 5 +
      g.stats.assists * 4 +
      g.player.reputace * 10 +
      Object.values(g.trophies).reduce((a, b) => a + b, 0) * 300,
  );
export function validate(raw) {
  if (
    !raw ||
    !raw.player ||
    !POSITIONS[raw.player.position] ||
    typeof raw.player.name !== "string" ||
    !Number.isInteger(raw.week) ||
    raw.week < 1 ||
    raw.week > 30 ||
    !Number.isInteger(raw.season) ||
    raw.season < 1 ||
    raw.season > 21
  )
    return null;
  const p = raw.player;
  if (
    !Number.isInteger(p.tier) ||
    p.tier < 1 ||
    p.tier > 4 ||
    !CLUBS[p.tier - 1].includes(p.club) ||
    ATTRS.some(
      (a) =>
        !Number.isFinite(p.attrs?.[a]) || p.attrs[a] < 0 || p.attrs[a] > 99,
    )
  )
    return null;
  const fresh = createCareer({
    name: p.name,
    position: p.position,
    slot: raw.slot || 1,
  });
  for (const k of [
    "energie",
    "morálka",
    "reputace",
    "peníze",
    "plat",
    "důvěra",
  ])
    if (!Number.isFinite(p[k]) || p[k] < 0 || p[k] > 100000000) return null;
  if (
    !Array.isArray(raw.table) ||
    raw.table.length !== 12 ||
    raw.table.filter((t) => t.own).length !== 1 ||
    !raw.table.some((t) => t.own && t.name === p.club) ||
    raw.table.some(
      (t) =>
        !CLUBS[p.tier - 1].includes(t.name) ||
        ["pts", "gf", "ga", "played"].some(
          (k) => !Number.isFinite(t[k]) || t[k] < 0,
        ),
    )
  )
    return null;
  const g = {
    ...fresh,
    ...raw,
    player: { ...fresh.player, ...p },
    stats: { ...fresh.stats, ...raw.stats },
    trophies: { ...fresh.trophies, ...raw.trophies },
    version: 2,
  };
  if (
    Object.values(g.stats).some((v) => !Number.isFinite(v) || v < 0) ||
    Object.values(g.trophies).some((v) => !Number.isFinite(v) || v < 0)
  )
    return null;
  g.slot = clamp(Math.floor(raw.slot || 1), 1, 3);
  g.prepared = raw.prepared === true;
  g.ended = raw.ended === true || g.season >= 21;
  for (const key of ["energie", "morálka", "reputace", "důvěra"])
    g.player[key] = clamp(g.player[key]);
  g.player.name = p.name.slice(0, 24);
  g.player.avatar = clamp(Math.floor(p.avatar || 0), 0, 3);
  g.player.age = 15 + g.season;
  g.messages = Array.isArray(g.messages)
    ? g.messages.filter((x) => typeof x === "string").slice(0, 12)
    : [];
  g.offers = Array.isArray(g.offers)
    ? g.offers.filter(
        (o) =>
          o &&
          CLUBS[o.tier - 1]?.includes(o.club) &&
          Number.isFinite(o.salary) &&
          Number.isFinite(o.trust) &&
          typeof o.role === "string",
      )
    : [];
  g.history = Array.isArray(g.history)
    ? g.history
        .map((h) =>
          raw.version !== 2 && h ? { ...h, rating: Number(h.rating) } : h,
        )
        .filter(
          (h) =>
            h &&
            typeof h.club === "string" &&
            Number.isFinite(h.season) &&
            Number.isFinite(h.rating),
        )
    : [];
  if (g.seasonSummary) {
    const h = g.seasonSummary;
    if (
      !h ||
      typeof h.club !== "string" ||
      !["season", "rank", "goals", "prize"].every((k) =>
        Number.isFinite(h[k]),
      ) ||
      !Array.isArray(h.earned) ||
      h.earned.some((v) => typeof v !== "string")
    )
      g.seasonSummary = null;
  }
  for (const key of ["cupWins", "euroWins", "worldWins"])
    g[key] = Number.isFinite(g[key]) ? clamp(g[key], 0, 30) : 0;
  // Event data comes from authored content, never from an imported save.
  if (g.pendingEvent)
    g.pendingEvent =
      events.find((e) => e.title === g.pendingEvent.title) || null;
  if (raw.version !== 2) {
    g.prepared = false;
    g.stats.seasonMatches = 0;
    g.stats.seasonRating = 0;
    g.seasonSummary = null;
  }
  return g;
}
export function readSlot(slot, storage = localStorage) {
  try {
    return validate(JSON.parse(storage.getItem("tk_save_" + slot)));
  } catch {
    return null;
  }
}
export function writeSlot(g, storage = localStorage) {
  try {
    storage.setItem("tk_save_" + g.slot, JSON.stringify(g));
    return true;
  } catch {
    return false;
  }
}
export function exportCode(g) {
  return btoa(
    String.fromCharCode(...new TextEncoder().encode(JSON.stringify(g))),
  );
}
export function importCode(code) {
  try {
    if (code.length > 100000) return null;
    return validate(
      JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(code.trim()), (c) => c.charCodeAt(0)),
        ),
      ),
    );
  } catch {
    return null;
  }
}
