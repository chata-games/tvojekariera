import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../game/career.js";
import { frameDelta } from "../game/pitch.js";

test("frame timing cannot reverse time or jump after a suspended tab", () => {
  assert.equal(frameDelta(100, 116), 0);
  assert.equal(frameDelta(116, 100), 0.016);
  assert.equal(frameDelta(10000, 100), 0.04);
});
const fresh = (position) =>
  C.createCareer({ name: "Matěj Černý", position: position || "ATT" });
const win = { gf: 3, ga: 0, goals: 2, assists: 1, rating: 9 };
test("each position has its own weighted attribute profile", () => {
  for (const pos of Object.keys(C.POSITIONS)) {
    const g = fresh(pos);
    assert.equal(g.player.age, 16);
    assert.ok(C.overall(g.player) >= 38);
    assert.equal(g.table.length, 12);
    assert.equal(g.player.position, pos);
  }
});
test("preparation is allowed once per week and never skips a fixture", () => {
  const g = fresh();
  g.player.energie = 50;
  assert.equal(C.prepare(g, "rest"), true);
  assert.equal(g.week, 1);
  assert.equal(g.player.energie, 80);
  assert.equal(C.prepare(g, "střelba", 1), false);
  C.finishMatch(g, win);
  assert.equal(g.week, 2);
  assert.equal(g.prepared, false);
  assert.equal(C.prepare(g, "střelba", 1), true);
  assert.ok(g.player.attrs.střelba > 49);
});
test("all clubs play one league fixture and scores remain consistent", () => {
  const g = fresh();
  C.finishMatch(g, win);
  assert.ok(g.table.every((t) => t.played === 1));
  assert.equal(
    g.table.reduce((a, t) => a + t.gf, 0),
    g.table.reduce((a, t) => a + t.ga, 0),
  );
  assert.equal(g.table.find((t) => t.own).pts, 3);
  assert.equal(g.stats.goals, 2);
});
test("cup and national games do not change league points", () => {
  const g = fresh();
  g.week = 10;
  C.finishMatch(g, win);
  assert.equal(g.cupWins, 1);
  assert.ok(g.table.every((t) => t.played === 0));
  g.player.reputace = 70;
  g.week = 14;
  C.finishMatch(g, win);
  assert.equal(g.worldWins, 1);
  assert.ok(g.table.every((t) => t.played === 0));
});
test("one full season resets only seasonal stats, ages player, and awards earned cups", () => {
  const g = fresh();
  for (let i = 0; i < 30; i++) C.finishMatch(g, win);
  assert.equal(g.season, 2);
  assert.equal(g.week, 1);
  assert.equal(g.player.age, 17);
  assert.equal(g.stats.matches, 30);
  assert.equal(g.stats.goals, 60);
  assert.equal(g.stats.seasonMatches, 0);
  assert.equal(g.trophies.cup, 1);
  assert.equal(g.history.length, 1);
  C.finishMatch(g, { ...win, rating: 5 });
  assert.equal(g.stats.seasonRating, 5);
});
test("world cup requires four wins in the fourth season", () => {
  const g = fresh();
  g.season = 4;
  g.player.reputace = 80;
  g.worldWins = 3;
  C.endSeason(g);
  assert.equal(g.trophies.ws, 0);
  g.season = 8;
  g.worldWins = 4;
  C.endSeason(g);
  assert.equal(g.trophies.ws, 1);
});
test("transfers promote qualified players and assign a new own club", () => {
  const g = fresh();
  g.player.reputace = 50;
  for (const a of C.ATTRS) g.player.attrs[a] = 60;
  C.makeOffers(g);
  assert.equal(g.offers[0].tier, 2);
  const offer = g.offers[0];
  assert.equal(C.acceptOffer(g, 0), true);
  assert.equal(g.player.club, offer.club);
  assert.equal(g.table.filter((t) => t.own).length, 1);
  assert.equal(g.table.find((t) => t.own).name, offer.club);
  assert.equal(g.offers.length, 0);
});
test("simulation cannot exceed rating cap or score uncredited goals", () => {
  for (const pos of Object.keys(C.POSITIONS)) {
    const g = fresh(pos);
    for (let i = 0; i < 50; i++) {
      const r = C.simulate(g);
      assert.ok(r.rating <= 7);
      assert.ok(r.goals + r.assists <= r.gf);
    }
  }
});
test("all twenty seasons remain valid and career ends at age 36", () => {
  const g = fresh();
  for (let i = 0; i < 600; i++) C.finishMatch(g, win);
  assert.equal(g.player.age, 36);
  assert.equal(g.ended, true);
  assert.equal(g.stats.matches, 600);
  assert.ok(C.validate(g));
  assert.equal(C.finishMatch(g, win), null);
});
test("Czech save codes round trip and invalid codes are rejected", () => {
  const g = fresh();
  const loaded = C.importCode(C.exportCode(g));
  assert.equal(loaded.player.name, "Matěj Černý");
  assert.deepEqual(loaded.player.attrs, g.player.attrs);
  assert.equal(C.importCode("invalid"), null);
  const invalid = structuredClone(g);
  invalid.player.attrs.střelba = "99";
  assert.equal(C.validate(invalid), null);
  invalid.player.attrs.střelba = 99;
  invalid.table = [];
  assert.equal(C.validate(invalid), null);
});
test("missing or blocked storage does not crash and all slots are independent", () => {
  const storage = new Map();
  storage.setItem = storage.set;
  storage.getItem = storage.get;
  const g = fresh();
  assert.equal(C.writeSlot(g, storage), true);
  assert.equal(C.readSlot(1, storage).player.name, g.player.name);
  assert.equal(C.readSlot(2, storage), null);
  const blocked = {
    setItem() {
      throw Error("Quota");
    },
    getItem() {
      throw Error("Denied");
    },
  };
  assert.equal(C.writeSlot(g, blocked), false);
  assert.equal(C.readSlot(1, blocked), null);
});
test("legacy saves migrate without losing career totals", () => {
  const g = fresh();
  g.version = 1;
  delete g.stats.seasonMatches;
  g.stats.matches = 18;
  g.stats.seasonRating = 7;
  const migrated = C.validate(g);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.stats.matches, 18);
  assert.equal(migrated.stats.seasonRating, 0);
});
