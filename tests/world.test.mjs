// Run with: node --test tests/world.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import "../js/sim.js";
import "../js/runes.js";
import "../js/items.js";
import "../js/world.js";
import "../js/places.js";
import "../js/country.js";
import "../js/province.js";
import "../js/dungeons.js";
const S = globalThis.Spell, W = S.World;
const seeded = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const start = (H = W.newHero(), seed = 7) => W.create(H, seeded(seed));

// Tiles that can be walked to from a point.
function reach(L, x, y) {
  const seen = new Set([Math.floor(y) * L.w + Math.floor(x)]), line = [...seen];
  for (const i of line) for (const j of [i - 1, i + 1, i - L.w, i + L.w]) if (!L.solid[j] && !seen.has(j)) { seen.add(j); line.push(j); }
  return (u, v) => seen.has(Math.floor(v) * L.w + Math.floor(u));
}

test("everything on every map can be reached, and nobody walks off it", () => {
  for (const [id, x, y] of [["home", 6, 5], ["world", ...W.DOOR], ["cave", 8.5, 37], ...Object.keys(W.DELVES).map((d) => ["d-" + d, ...W.mapOf("d-" + d).arrive])]) {
    const L = W.mapOf(id), can = reach(L, x, y);
    for (let i = 0; i < L.w; i++) assert.ok(!can(i, 0) && !can(i, L.h - 1), id);
    for (let j = 0; j < L.h; j++) assert.ok(!can(0, j) && !can(L.w - 1, j), id);
    for (const q of L.portals) { assert.ok(can(q.x, q.y), `${id} door`); const M = W.mapOf(q.to), [u, v] = W.landing(q); assert.ok(!M.solid[Math.floor(v) * M.w + Math.floor(u)], `${id} arrival`); }
    for (const q of L.spawns) assert.ok(can(q.x, q.y), `${id} ${q.type} ${q.x},${q.y}`);
    for (const t of L.things) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => can(t.x + a, t.y + b)), `${id} ${t.type} ${t.x},${t.y}`);
  }
});

test("the province holds every zone, its ruler, a waystone, and all runes", () => {
  const L = W.mapOf("world");
  for (const Z of W.ZONES) if (Z.boss) {
    assert.equal(L.spawns.filter((q) => q.type === Z.boss).length, 1, Z.boss);
    assert.ok(L.things.some((q) => q.type === "waystone" && q.id === Z.id), Z.id);
    assert.ok(L.things.some((q) => q.id === "boss-" + Z.id), Z.id);
  }
  assert.equal(new Set(L.things.filter((t) => t.id).map((t) => t.type + t.id)).size, L.things.filter((t) => t.id).length);
  const all = new Set([...W.newHero().runes.flat().filter(Boolean).map((r) => r.rune), ...["cave", "world"].flatMap((m) => W.mapOf(m).things).flatMap((t) => (t.loot && Array.isArray(t.loot.runes) ? t.loot.runes : []))].map(String));
  assert.equal(all.size, S.ALL_RUNES.length);
  assert.equal(S.ALL_RUNES.length, 32);
});

// Steps from your door to every tile; `shut` closes tiles.
function steps(L, shut) {
  const d = new Int32Array(L.w * L.h).fill(-1), line = [Math.floor(W.DOOR[1]) * L.w + Math.floor(W.DOOR[0])];
  d[line[0]] = 0;
  for (const i of line) for (const j of [i - 1, i + 1, i - L.w, i + L.w]) if (d[j] < 0 && !L.solid[j] && !(shut && shut(j % L.w, Math.floor(j / L.w)))) { d[j] = d[i] + 1; line.push(j); }
  return (q) => { let best = Infinity; for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const v = d[(q.at[1] + y) * L.w + q.at[0] + x]; if (v >= 0) best = Math.min(best, v); } return best; };
}
test("deeper in a domain is further from home and holds stronger creatures", () => {
  const L = W.mapOf("world"), far = steps(L);
  for (const Z of W.ZONES) if (Z.boss) {
    const R = W.PLACES.DOMAINS[Z.id].rooms, near = (q) => L.spawns.filter((s) => s.level && Math.abs(s.x - q.at[0]) < q.r[0] && Math.abs(s.y - q.at[1]) < q.r[1]);
    const seat = R.find((q) => q.d === 1), gate = R[0]; assert.deepEqual([gate.d, seat.d], [0, 1]);
    for (const q of R) if (q !== seat) assert.ok(far(q) < far(seat), `${q.n} lies beyond ${seat.n}`);
    assert.ok(Math.max(...near(gate).map((s) => s.level)) < Math.min(...near(seat).map((s) => s.level)), Z.id);
  }
});

test("the orc stronghold is entered by its gates only", () => {
  const L = W.mapOf("world"), F = W.PLACES.DOMAINS.fields.rooms, shut = (y, x0, x1) => { const f = steps(L, (x, v) => v === y && x >= x0 && x <= x1); return F.map((q) => f(q) < Infinity); };
  assert.deepEqual(shut(569, 82, 94), [true, true, true, true, false, false, false, false, false]);
  assert.deepEqual(shut(524, 60, 74), [true, true, true, true, true, true, true, true, false]);
});

test("every dungeon has its ruler, more than a dozen fights and stairs both ways", () => {
  const L = W.mapOf("world");
  assert.deepEqual(Object.keys(W.DELVES).sort(), W.ZONES.filter((Z) => Z.boss).map((Z) => Z.id).sort());
  for (const id in W.DELVES) {
    const D = W.mapOf("d-" + id), a = start(), down = L.portals.find((q) => q.to === "d-" + id);
    assert.equal(D.spawns.filter((q) => q.type === W.DELVES[id].boss).length, 1, id); assert.ok(D.spawns.length > 25, id);
    assert.ok(D.things.some((q) => q.id === "deep-" + id && q.loot.gear[0] === "d-" + id), id);
    W.enter(a, "world", down.x, down.y); const go = () => { a.gate = false; W.step(a, S.NO_INPUT); };
    go(); assert.equal(a.map.id, "d-" + id); const up = D.portals[0]; Object.assign(a.s.players[0], { x: up.x, y: up.y });
    go(); assert.equal(a.map.id, "world"); assert.ok(Math.hypot(a.s.players[0].x - down.x, a.s.players[0].y - down.y) < 2, id);
  }
});

test("three cities and the towns are joined by roads, and are safe", () => {
  const L = W.mapOf("world"), can = reach({ w: L.w, h: L.h, solid: L.kind.map((k, i) => (k || !(L.road[i] || L.ground[i] === W.GROUND.COBBLE) ? 1 : 0)) }, 180, 356), cities = L.places.filter((q) => q[6] === "city"), towns = L.places.filter((q) => q[6] === "town");
  assert.equal(cities.length, 3); assert.equal(towns.length, 9);
  for (const [n, x0, y0, x1, y1] of [...cities, ...towns]) {
    let ok = false; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) ok = ok || can(x, y); assert.ok(ok, `no road to ${n}`);
    assert.ok(L.things.some((t) => t.type === "waystone" && t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1), n); assert.ok(W.isSafe(L, (x0 + x1) / 2, (y0 + y1) / 2));
    assert.ok(!L.spawns.some((s) => s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1), n);
  }
});

test("gear of one people works together from two and four pieces on", () => {
  const I = S.Items, it = (base) => ({ base, level: 1, q: 0, s: {}, m: {}, race: "elf" }), R = I.RACES.elf;
  assert.deepEqual(I.sums({ a: it("hood") }), {}); assert.deepEqual(I.sums({ a: it("hood"), b: it("boots") }), R.two);
  assert.deepEqual(I.sums({ a: it("hood"), b: it("boots"), c: it("ring"), d: it("dagger") }), { ...R.two, ...R.four });
  const r = seeded(3); for (const k in I.RACES) for (const b of I.RACES[k].bases) { const g = W.makeGear(b, 20, 1, r, k); assert.ok(g.race === k && W.itemName(g).includes(I.RACES[k].name.toLowerCase()) || W.itemName(g).includes(I.RACES[k].name), W.itemName(g)); }
  for (const T of Object.values(W.MONSTERS)) assert.ok(!T.race || I.RACES[T.race]);
});

test("a creature set at another level changes with it", () => {
  const a = start(); W.enter(a, "world", ...W.DOOR);
  const at = (type) => a.mobs.map((m, i) => m && m.type === type && [m.T.level, a.s.players[i].kit.hp, m.T.xp]).filter(Boolean).sort((x, y) => x[0] - y[0]);
  const g = at("ghoul"), lo = g[0], hi = g[g.length - 1]; assert.ok(hi[0] > lo[0] && hi[1] > lo[1] && hi[2] > lo[2]);
});

test("older saves start in front of the house, and nobody is left inside a rock", () => {
  for (const v of [1, 2, 5]) {
    const H = W.readSave(JSON.parse(JSON.stringify(Object.assign(W.newHero(), { v, map: "world", x: 40, y: 34, seen: "111", opened: { camp: 1, "boss-ash": 1 }, ways: { town: 1, ash: 1 } }))));
    assert.deepEqual([H.v, H.x, H.y, H.seen, H.opened, H.ways], [6, ...W.DOOR, "", { camp: 1 }, { town: 1 }]);
  }
  const a = start(); W.enter(a, "world", 190, 96.5); const L = a.map;
  for (const [x, y] of [[10, 300], [180, 100], [222, 150], [1, 1], [399, 319]]) { W.enter(a, "world", x, y); const p = a.s.players[0]; assert.equal(L.solid[Math.floor(p.y) * L.w + Math.floor(p.x)], 0); }
});

test("dragging swaps, refuses what does not fit and never leaves you without a weapon", () => {
  const a = start(), H = a.H, r = seeded(5);
  H.level = 20; for (const k in H.stats) H.stats[k] = 30;
  H.bag[4] = W.makeGear("ring", 10, 2, r); H.bag[5] = W.makeGear("ring", 10, 2, r); H.bag[6] = W.makeGear("helm", 10, 2, r);
  assert.equal(W.drag(a, "bag 6", "gear feet"), false); assert.ok(W.drag(a, "bag 4", "gear ring2")); assert.ok(W.equip(a, "bag 5"));
  assert.ok(H.gear.ring && H.gear.ring2); assert.equal(W.drag(a, "gear weapon", "bag 9"), false); assert.equal(W.drag(a, "rune 0 0", "pouch 9"), false);
  assert.equal(W.drag(a, "gear ring", "bag 6"), false); assert.equal(H.bag[6].base, "helm");
});

test("modifiers work in a fight", () => {
  const blow = (m, res) => {
    const a = start(); a.H.gear.ring = { base: "ring", level: 1, q: 1, s: {}, m }; W.enter(a, "world", 181, 360);
    const P = a.s.players[0], q = S.player(P.x + 1.2, -1, -1); q.y = P.y; q.hp = q.kit.hp = 500; if (res) q.perks = { ...S.Items.effects({}, { ...q.kit }), res: [0, 0, res, 0, 0] };
    a.s.players = [P, q]; P.fx = 1; P.fy = 0; P.hp = 30;
    for (let f = 0; f < 60; f++) S.step(a.s, [{ ...S.NO_INPUT, ax: 1, heavy: f === 0 }, S.NO_INPUT]);
    return { lost: 500 - q.hp, hero: P.hp, marks: a.s.marks.filter((k) => k.mine === 0).length };
  };
  const plain = blow({}), near = (x, y) => assert.ok(Math.abs(x - y) < 0.02, `${x} is not ${y}`);
  assert.ok(plain.lost > 0);
  near(blow({ heavy: 50 }).lost, plain.lost * 1.5);
  near(blow({ hit2: 5 }).lost, plain.lost + 10);
  near(blow({ hit2: 5 }, 0.5).lost, plain.lost + 5);
  assert.ok(blow({ leech: 8 }).hero > 30);
  assert.equal(blow({ lay1: 100 }).marks, 3);
});

test("a beginner gains nothing from an endgame chest, also not in an old save", () => {
  const a = start(), H = a.H, I = S.Items; H.level = 3; H.stats.str = 6;
  const plain = JSON.stringify(W.fighterOf(H)), r = seeded(4);
  for (const b in I.GEAR) { H.bag[0] = W.makeGear(b, 36, 3, r); assert.equal(W.equip(a, "bag 0"), false, b); assert.equal(W.drag(a, "bag 0", W.homeOf(H, H.bag[0])), false, b); }
  for (const b of ["axe", "mail", "helm", "ring", "amulet"]) H.gear[I.GEAR[b].slot] = W.makeGear(b, 36, 3, r);
  H.gear.weapon = null; assert.equal(JSON.stringify(W.fighterOf(H)), plain);
  H.level = 40; H.stats.str = 60; H.stats.vit = 57; H.stats.agi = H.stats.mag = 25;
  assert.ok(W.fighterOf(H).kit.hp > 200 && W.fighterOf(H).perks.plate > 100);
});

test("level and kind decide what gear does", () => {
  const I = S.Items, g = (b, level, q = 1) => ({ base: b, level, q, s: {}, m: {} });
  assert.ok(I.attackOf(g("sword", 40)).cut > 3.5 * I.attackOf(g("sword", 1)).cut);
  assert.ok(I.attackOf(g("mace", 10)).crack > I.attackOf(g("axe", 10)).crack && I.attackOf(g("axe", 10)).cut > I.attackOf(g("mace", 10)).cut);
  for (const b in I.GEAR) if (I.GEAR[b].def) for (let l = 2; l <= 40; l += 6) assert.ok(I.defenceOf(g(b, l + 4)) > I.defenceOf(g(b, l)));
  // against stronger enemies the same armour is worth less
  const X = { armour: 0, evade: 0, plate: 100, veil: 100 }; assert.ok(S.armour(X, 5) > S.armour(X, 30) && S.evasion(X, 5) > S.evasion(X, 30));
});

test("the energy shield takes harm first and returns after a pause", () => {
  const a = start(), H = a.H, p = a.s.players[0]; H.level = 12; H.stats.mag = 30;
  H.gear.body = { base: "robe", level: 12, q: 1, s: {}, m: {} }; W.enter(a, "home", 6, 5); const h = a.s.players[0];
  for (let i = 0; i < 600; i++) W.step(a, S.NO_INPUT);
  assert.ok(h.kit.shield > 10); assert.equal(h.shield, h.kit.shield);
  h.shield -= 5; const hp = h.hp; W.step(a, S.NO_INPUT); for (let i = 0; i < 200; i++) W.step(a, S.NO_INPUT);
  assert.ok(h.shield < h.kit.shield); assert.ok(h.hp <= hp + 1); for (let i = 0; i < 120; i++) W.step(a, S.NO_INPUT);
  assert.equal(h.shield, h.kit.shield);
});

test("every kind of gear rolls modifiers with a readable line", () => {
  const I = S.Items, r = seeded(11), met = new Set();
  for (const b in I.GEAR) for (let k = 0; k < 150; k++) { const it = W.makeGear(b, 1 + (k % 40), k % 4, r); for (const id in it.m) { met.add(id); assert.ok(it.m[id] > 0); } assert.ok(!/#|undefined|NaN/.test(I.modLines(it).join() + W.itemName(it))); }
  assert.equal(met.size, Object.keys(I.MODS).length);
  for (const u in I.UNIQUES) assert.ok(I.modLines(I.makeUnique(u)).length === 5 && W.ZONES.some((Z) => Z.id === u.replace("d-", "")));
});

test("an adventurer starts below a duel fighter and can end about five times as strong", () => {
  const H = W.newHero(), k = W.fighterOf(H).kit;
  assert.ok(k.hp < 70 && k.blade < 0.7 && k.spell < 0.8);
  // Focused on strength and vitality, with gear of the same level that helps both.
  const at = (level, q) => { const n = ((level - 1) * W.POINTS + 5 * Math.round((1 + level * 0.35) * (1 + q * 0.2))) / 2; return W.curve(n); };
  assert.ok(at(4, 0) < 1 && at(9, 1) > 1, `${at(4, 0)} ${at(9, 1)}`);
  assert.ok(at(W.TOP_LEVEL, 3) > 4.5 && at(W.TOP_LEVEL, 3) < 5.8, String(at(W.TOP_LEVEL, 3)));
});

test("only runes you own can be cast", () => {
  const a = start(), p = a.s.players[0];
  const press = (o, n) => { const ev = []; for (let i = 0; i < n; i++) { W.step(a, { ...S.NO_INPUT, ...(i ? {} : o) }); ev.push(...a.s.events); } return ev; };
  assert.ok(press({ rune: 3 }, 90).some((e) => e.type === "locked"));
  assert.equal(p.runes.length, 0);
  for (const r of [1, 1, 1, 2]) press({ rune: r }, 90);
  assert.deepEqual(p.runes, [1, 1, 1, 2]);
  assert.ok(press({ cast: true, ay: -1 }, 40).some((e) => e.type === "release"));
});

test("any rune of a row goes in any slot, and runes have a place of their own", () => {
  const a = start(), H = a.H, p = a.s.players[0];
  H.pouch[4] = W.makeRune(1, 14, 1); H.pouch[5] = W.makeRune(3, 11); H.bag[0] = W.makeGear("axe", 5, 1, seeded(3));
  assert.equal(W.drag(a, "pouch 4", "rune 0 2"), false); assert.equal(W.drag(a, "pouch 4", "bag 3"), false); assert.equal(W.drag(a, "bag 0", "pouch 9"), false);
  assert.ok(W.drag(a, "pouch 4", "rune 1 3")); assert.equal(p.slots[1][3].id, 14);
  assert.ok(W.drag(a, "rune 1 0", "rune 1 3")); assert.equal(p.slots[1][0].id, 14); assert.equal(p.slots[1][3].id, 1); // two slots change places
  assert.ok(W.stow(a, "rune 1 3", "pouch")); assert.equal(W.stow(a, "rune 1 0", "pouch"), false); // the last one of a row stays
  assert.ok(W.drag(a, "pouch 5", "rune 3 0"));
  const press = (o, n) => { const ev = []; for (let i = 0; i < n; i++) { W.step(a, { ...S.NO_INPUT, ...(i ? {} : o) }); ev.push(...a.s.events); } return ev; };
  for (const r of [1, 1, 1, 1]) press({ rune: r }, 90);
  assert.deepEqual(p.runes, [1, 14, 1, 11]);
  assert.ok(press({ cast: true, ay: -1 }, 40).some((e) => e.type === "release" && e.skin === 11 && e.el === 1));
});

test("runes in the bag and chest of an older save move to the pouch", () => {
  const H = W.newHero(), row = [null, null, null, null];
  const old = { ...H, v: 3, runes: [[W.makeRune(0, 1), ...row.slice(1)], [W.makeRune(1, 1), null, W.makeRune(1, 3), null], [W.makeRune(2, 1), ...row.slice(1)], [null, W.makeRune(3, 2), null, null]] };
  delete old.pouch; old.bag[3] = W.makeRune(3, 4, 2, "swift"); old.store[9] = W.makeRune(0, 2); old.bag[1] = W.makeGear("axe", 5, 1, seeded(3));
  const now = W.readSave(JSON.parse(JSON.stringify(old)));
  assert.equal(now.v, 6); assert.deepEqual(now.pouch.filter(Boolean).map((r) => r.rune), [[3, 4], [0, 2]]);
  assert.equal(now.bag.filter(Boolean).length, 1); assert.equal(now.runes[1][2].rune[1], 3);
});

test("every combination of runes flies, ends and leaves the fight whole", () => {
  const a = start(); W.enter(a, "world", 172, 168);
  const s = a.s, p = s.players[0], part = (id) => ({ id, power: 1, time: 1, last: 1, wide: 1, fast: 1, crush: 1, sip: 0.05, again: 0.5 });
  const foe = s.players[1], row = (k) => Object.keys(S.BOOK[k]).map(Number);
  let hits = 0;
  for (const o of row(0)) for (const shape of row(1)) for (const path of row(2)) {
    const el = row(3)[(o + shape * 3 + path) % 8], runes = [o, shape, path, el];
    Object.assign(foe, { off: false, x: p.x + 4, y: p.y, hp: 1e6, state: "free" });
    p.hp = p.kit.hp; p.runes = runes; p.parts = runes.map(part); p.clone = { x: p.x, y: p.y };
    S.step(s, [{ ...S.NO_INPUT, ax: 1, cast: true }]);
    let n = 0;
    do { S.step(s, [S.NO_INPUT]); hits += s.events.filter((e) => e.type === "spellHit").length; n++; } while ((n < 60 || s.spells.length || (s.later && s.later.length)) && n < 2400);
    assert.ok(n < 2400, `${runes} never ends`);
    assert.ok([p.x, p.y, p.hp, foe.x, foe.y, foe.hp].every(Number.isFinite), String(runes));
    s.marks.length = 0;
  }
  assert.ok(hits > 500, String(hits));
});

test("doors lead somewhere and back, and do not bounce", () => {
  const a = start();
  const walk = (my, n) => { for (let i = 0; i < n && !a.s.events.some((e) => e.type === "travel"); i++) W.step(a, { ...S.NO_INPUT, my }); };
  walk(1, 200); assert.equal(a.map.id, "world");
  a.s.events = []; for (let i = 0; i < 60; i++) W.step(a, S.NO_INPUT);
  assert.equal(a.map.id, "world");
  a.s.events = []; walk(-1, 200); assert.equal(a.map.id, "home");
});

test("nobody is thrown through a wall", () => {
  const a = start(), p = a.s.players[0];
  for (let k = 0; k < 40; k++) {
    Object.assign(p, { x: 6, y: 5, kx: Math.cos(k) * 60, ky: Math.sin(k) * 60 });
    a.gate = true;
    for (let i = 0; i < 40; i++) { W.step(a, S.NO_INPUT); a.gate = true; assert.ok(!S.tile(a.s, p.x, p.y), `${p.x},${p.y}`); }
  }
});

test("levels, gear, runes and storage keep everything", () => {
  const a = start(), H = a.H;
  W.gain(a, W.need(1) + W.need(2) + 5);
  assert.deepEqual([H.level, H.xp, H.points], [3, 5, 6]);
  const hp = a.s.players[0].kit.hp; W.spend(a, "vit"); assert.ok(a.s.players[0].kit.hp > hp); assert.equal(H.points, 5);
  H.stats.str = 5; H.bag[0] = W.makeGear("axe", 5, 1, seeded(3)); H.pouch[1] = W.makeRune(3, 2, 2, "fierce");
  W.equip(a, "bag 0"); assert.equal(H.gear.weapon.base, "axe"); assert.equal(H.bag[0].base, "sword");
  W.equip(a, "pouch 1"); assert.equal(H.runes[3][1].trait, "fierce"); assert.equal(H.pouch.filter(Boolean).length, 1);
  assert.ok(W.stow(a, "bag 0", "store")); assert.equal(H.store[0].base, "sword"); assert.ok(W.drag(a, "store 0", "bag 7")); assert.equal(H.bag[7].base, "sword");
  const again = W.readSave(JSON.parse(JSON.stringify(W.store(a))));
  assert.deepEqual(again, H);
  assert.equal(W.readSave({ v: 9 }), null); assert.equal(W.readSave("x"), null);
});

test("dying costs a little experience and nothing else", () => {
  const a = start(); a.H.xp = 30; a.H.bag[0] = W.makeRune(1, 2);
  a.s.players[0].hp = 0; W.step(a, S.NO_INPUT);
  assert.ok(a.s.events.some((e) => e.type === "died")); W.wakeUp(a);
  assert.deepEqual([a.map.id, a.H.xp, a.H.bag.filter(Boolean).length, a.H.level], ["home", 26, 1, 1]);
  assert.equal(a.s.players[0].hp, a.s.players[0].kit.hp);
});

// A plain player: walks up, strikes, steps away from blows most of the time, casts when there is room.
export function autopilot(a, rnd, skill = 0.6) {
  const s = a.s, p = s.players[0], o = { ...S.NO_INPUT }, foe = s.players[p.target], mem = (a.mem = a.mem || {});
  if (!p.target || !foe) return o;
  const dx = foe.x - p.x, dy = foe.y - p.y, d = Math.hypot(dx, dy) || 1; o.ax = dx / d; o.ay = dy / d;
  for (let i = 1; i < s.players.length; i++) {
    const q = s.players[i];
    if (q.off || S.stage(q) !== "start" || Math.hypot(q.x - p.x, q.y - p.y) > 3.6 || q.t < S.moveOf(q).su - 7) continue;
    if (mem[i] !== q.attackId) { mem[i] = q.attackId; if (rnd() < skill) { o.dodge = true; o.mx = -o.ay; o.my = o.ax; return o; } }
  }
  if (p.hp < p.kit.hp * 0.4 && p.flasks && d > 3) { o.drink = true; return o; }
  if (p.runes.length === 4 && d < 8) { o.cast = true; return o; }
  if (d > 4.2 && p.state === "free") { o.rune = [1, 1, 1, 2][p.runes.length]; return o; }
  if (d > 1.7) { o.mx = o.ax; o.my = o.ay; } else if (p.state === "free" && S.stage(foe) !== "start") o[rnd() < 0.5 ? "heavy" : "light"] = true;
  return o;
}
