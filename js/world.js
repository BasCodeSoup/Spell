// The adventure: maps, monsters, gear, runes and growth. Like sim.js it draws nothing and touches
// no devices, so it can be tested without a browser. Fights run on the rules in sim.js.
//
// The province and its zones are in province.js. To add to it: a monster is a row in MONSTERS, gear a row in GEAR and a modifier a row in MODS (both in items.js), a findable rune an entry
// in a loot list, a place a function in MAPS. Saves keep names, never positions in these tables.
(function (root) {
  const Spell = root.Spell, { GEAR, SLOTS, QUALITY, UNIQUES, total, makeGear, makeUnique, gearName, effects, worn, usable } = Spell.Items; // gear is in items.js

  // ---- growth ----
  // What you fight with is your stats times what you hold: about half of the growth is in the weapon.
  // One number per stat runs from 0 to about 110 for a finished character that focuses on two.
  // curve() turns it into strength, where 1 is a fighter of the duel: 0.6 at the start, 5 at the end.
  const STATS = {
    str: { name: "Strength", note: "Damage with swords, axes and maces, and how fast you break posture. Heavy gear needs it." },
    vit: { name: "Vitality", note: "Health, and a posture that holds longer." },
    agi: { name: "Agility", note: "Walking speed, dash length, quicker blows, and damage with blades and quarterstaffs. Light gear needs it." },
    mag: { name: "Magic", note: "Spell damage, faster runes and a stronger energy shield. Robes and staffs need it." },
  };
  const TOP_LEVEL = 40, POINTS = 3; // points to spend per level
  const curve = (n) => 0.6 + 0.03 * n + 0.0001 * n * n;
  const need = (level) => Math.round((40 * Math.pow(level, 1.2)) / 5) * 5; // experience to the next level

  // ---- runes and what you carry ----
  // What a rune can carry on top of what it does: name, what the tooltip says, and the numbers for sim.js.
  const TRAITS = {
    swift: { name: "Swift", note: "Cast 30% faster", time: 0.7 },
    fierce: { name: "Fierce", note: "+10% spell damage", power: 1.1 },
    lasting: { name: "Lasting", note: "Ground effects last 50% longer", last: 1.5 },
    broad: { name: "Broad", note: "Ground effects 30% wider", wide: 1.3 },
    fleet: { name: "Fleet", note: "Spells fly 25% faster", fast: 1.25 },
    heavy: { name: "Heavy", note: "+50% posture damage by spells", crush: 1.5 },
    thirsty: { name: "Thirsty", note: "Heals you for 6% of the spell's damage", sip: 0.06 },
    echoing: { name: "Echoing", note: "12% chance that the spell is cast twice", again: 0.12 },
  };
  const BAG = 30, STORE = 60, POUCH = 60;

  const makeRune = (kind, opt, q, trait) => ({ rune: [kind, opt], q: q || 0, trait: trait || null });
  const itemName = (it) => (it.rune ? `${it.trait ? TRAITS[it.trait].name + " " : ""}${Spell.runeName(...it.rune)} rune` : gearName(it));
  function runePower(it) {
    const r = Object.assign({ id: it.rune[1], power: 1, time: 1, last: 1, wide: 1, fast: 1, crush: 1, sip: 0, again: 0 }, it.trait && TRAITS[it.trait]);
    delete r.name; delete r.note;
    r.power *= 1 + 0.04 * it.q; r.time *= 1 - 0.03 * it.q;
    return r;
  }

  // ---- the adventurer; this object is what is saved ----
  // Bag and storage are rows of places, so things stay where you put them.
  const empty = (n) => Array(n).fill(null), roomIn = (box) => box.indexOf(null);
  function newHero() {
    const runes = [0, 1, 2, 3].map(() => [null, null, null, null]);
    runes[0][0] = makeRune(0, 1); runes[1][0] = makeRune(1, 1); runes[2][0] = makeRune(2, 1); runes[3][1] = makeRune(3, 2);
    return {
      v: 6, ways: { town: 1 }, seen: "", level: 1, xp: 0, points: 0, stats: { str: 0, vit: 0, agi: 0, mag: 0 },
      gear: Object.assign(...Object.keys(SLOTS).map((k) => ({ [k]: null })), { weapon: { base: "sword", level: 0, q: 0, s: {}, m: {} } }),
      runes, pouch: empty(POUCH), bag: empty(BAG), store: empty(STORE), opened: {}, slain: {}, map: "home", x: 6, y: 6.5, hp: 1, flasks: 3, frames: 0,
    };
  }
  // A save from this or an older version, made whole; anything unreadable gives nothing.
  function readSave(d) {
    if (!d || typeof d !== "object" || ![1, 2, 3, 4, 5, 6].includes(d.v) || !d.stats || !Array.isArray(d.runes)) return null;
    const H = Object.assign(newHero(), d);
    if (d.v < 6) { // the land was laid out anew: you start in front of your house, and its chests are full again
      H.seen = ""; if (H.map === "world") [H.x, H.y] = DOOR;
      H.ways = { town: 1 }; H.opened = Object.fromEntries(Object.entries(H.opened).filter(([k]) => /^(camp|graveyard|glade|shrine|cave-.*)$/.test(k)));
    }
    const ok = (it) => it && (it.rune ? (Spell.BOOK[it.rune[0]] || {})[it.rune[1]] : GEAR[it.base]);
    const whole = (box, n) => { const all = (Array.isArray(box) ? box : []).map((it) => (ok(it) ? it : null)); while (all.length > n && all.includes(null)) all.splice(roomIn(all), 1); return all.concat(empty(n)).slice(0, n); };
    H.bag = whole(H.bag, BAG); H.store = whole(H.store, STORE);
    H.pouch = whole(H.pouch, POUCH);
    if (d.v < 4) for (const box of [H.bag, H.store]) box.forEach((it, k) => { const room = roomIn(H.pouch); if (it && it.rune && room >= 0) { H.pouch[room] = it; box[k] = null; } }); // runes moved out of the bag
    H.v = 6;
    H.runes = newHero().runes.map((first, k) => { const row = whole(d.runes[k], 4).map((it) => (it && it.rune && it.rune[0] === k ? it : null)); return row.some(Boolean) ? row : first; });
    H.gear = Object.assign(newHero().gear, d.gear);
    if (d.v < 5) for (const box of [H.bag, H.store, Object.values(H.gear)]) for (const it of box) if (it && it.m && it.m.regen) it.m.regen = Math.max(0.1, Math.round(it.m.regen * 2.7) / 10); // health came back far too fast
    for (const k in H.gear) if (!ok(H.gear[k])) H.gear[k] = null;
    if (!MAPS[H.map]) Object.assign(H, { map: "home", x: 6, y: 6.5 });
    return H;
  }
  function sum(H) {
    const n = Object.assign({}, H.stats);
    for (const it of Object.values(worn(H))) for (const k in it.s) n[k] += it.s[k];
    return n;
  }
  function kitOf(H) {
    const n = sum(H), k = {
      hp: Math.round(100 * curve(n.vit)) + (H.level - 1) * 2, move: 0.95 + Math.min(0.3, n.agi * 0.004), dash: 1 + Math.min(0.35, n.agi * 0.005), swing: Math.max(0.72, 1.05 - n.agi * 0.004),
      blade: 1 + n.str * 0.01, force: 1 + n.str * 0.007, frail: 1.1 / (1 + n.vit * 0.02), spell: curve(n.mag) + 0.1, rune: Math.max(0.6, 1.12 - n.mag * 0.006), parry: 0, counter: 1 + n.str * 0.01, rage: 0, ward: 1,
    };
    return k;
  }
  // The kit and the perks together, gear and all.
  function fighterOf(H) { const kit = kitOf(H), perks = effects(worn(H), kit, sum(H)); return { kit, perks }; }
  const slotsOf = (H) => H.runes.map((r) => r.map((it) => it && runePower(it)));

  // ---- monsters ----
  // kit is relative to the same fighter of 1. plans: how often each kind of blow is chosen.
  // pause = frames between attacks, sight = how near you wake it, gear and rune = chance to drop.
  const MONSTERS = {
    skeleton: { name: "Skeleton", level: 1, xp: 14, look: "skeleton", kit: { hp: 24, move: 0.6, swing: 1.6, blade: 1.3, force: 0.8, frail: 1.3 }, plans: { swing: 4, stab: 2, heavySwing: 1 }, pause: 80, sight: 7, gear: 0.2, rune: 0.07 },
    orc: { name: "Orc", level: 4, xp: 32, look: "orc", kit: { hp: 50, move: 0.64, swing: 1.7, blade: 1.75, force: 1.2, frail: 0.9 }, plans: { heavySwing: 3, swing: 2, heavyStab: 2, side: 2 }, pause: 85, sight: 8, gear: 0.28, rune: 0.1 },
    guard: { name: "Skeleton guard", level: 5, xp: 42, look: "guard", kit: { hp: 58, move: 0.62, swing: 1.5, blade: 1.65, force: 1, frail: 0.75 }, plans: { stab: 3, swing: 3, heavyStab: 2, side: 2 }, pause: 65, sight: 7.5, gear: 0.32, rune: 0.12, parry: 0.15 },
    brute: { name: "Orc brute", level: 7, xp: 120, look: "brute", kit: { hp: 130, move: 0.6, swing: 1.8, blade: 2.3, force: 1.6, frail: 0.45 }, plans: { heavySwing: 4, heavyStab: 2, side: 2, spin: 2 }, pause: 60, sight: 9, gear: 1, rune: 0.35, boss: true },
    knight: { name: "Grave knight", level: 9, xp: 180, look: "grave", kit: { hp: 190, move: 0.68, swing: 1.4, blade: 2.3, force: 1.3, frail: 0.45 }, plans: { stab: 3, side: 3, heavyStab: 2, heavySwing: 2, swing: 2 }, pause: 48, sight: 8, gear: 1, rune: 0.5, parry: 0.3, boss: true },
  };
  const RANGE = { stab: 3.1, heavyStab: 3.1, swing: 1.75, heavySwing: 1.8, side: 1.8, spin: 2 };

  // ---- maps ----
  // kind says what stands on a tile, ground what it is made of. See worldart.js for how they look.
  const DOOR = [162, 354.6], MINE = [140, 388]; // where you come out of your house and out of the old mine
  const TREE = 1, ROCK = 2, HOUSE = 3, FENCE = 4, WATER = 5, PROP = 6, WALL = 7, RUIN = 8, PEAK = 9, CROWN = 10, RAIL = 11; // PEAK and CROWN are the higher steps of a mountain
  const GRASS = 0, DIRT = 1, COBBLE = 2, WOOD = 3, CAVE = 4, SAND = 5, MUD = 6, ASH = 7, MOOR = 8, NEEDLES = 9, MEADOW = 10, FURROW = 11, WHEAT = 12, STAIRS = 13, RED = 14, GREENS = 15;
  const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  class Land {
    constructor(id, name, w, h, ground, kind) {
      Object.assign(this, { id, name, w, h, ground: new Uint8Array(w * h).fill(ground), kind: new Uint8Array(w * h).fill(kind), props: [], things: [], portals: [], spawns: [], places: [], houses: [], dark: false, safe: null, ox: 0, oy: 0 });
    }
    // Everything is placed from (ox, oy), so a camp can be drawn anywhere.
    get(x, y) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.kind[y * this.w + x]; }
    set(x, y, kind, ground) { x += this.ox; y += this.oy; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (kind !== null) this.kind[i] = kind; if (ground !== undefined && ground !== null) this.ground[i] = ground; }
    rect(x, y, w, h, kind, ground) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, kind, ground); }
    blob(cx, cy, rx, ry, kind, ground) { for (let y = Math.floor(cy - ry * 1.2); y <= cy + ry * 1.2; y++) for (let x = Math.floor(cx - rx * 1.2); x <= cx + rx * 1.2; x++) { const a = (x + 0.5 - cx) / rx, b = (y + 0.5 - cy) / ry; if (a * a + b * b < 0.8 + noise(x / 3, y / 3) * 0.45) this.set(x, y, kind, ground); } }
    // A way of the given width along points, clearing what stands there.
    way(points, wide, ground, over) {
      for (let k = 1; k < points.length; k++) {
        const [x0, y0] = points[k - 1], [x1, y1] = points[k], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
        for (let i = 0; i <= n; i++) {
          const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
          for (let j = Math.floor(y - wide - 1); j < y + wide + 1; j++) for (let u = Math.floor(x - wide - 1); u < x + wide + 1; u++) {
            const d = Math.hypot(u + 0.5 - x, j + 0.5 - y), k = this.get(u, j);
            if (d < wide) this.set(u, j, 0, k === WATER ? (over === undefined ? WOOD : over) : k === 0 && this.road && this.onRoad(u, j) && this.ground[(j + this.oy) * this.w + u + this.ox] === WOOD ? WOOD : ground); // a bridge
            if (d < wide + 0.6 && this.road) { const a = u + this.ox, b = j + this.oy; if (a >= 0 && b >= 0 && a < this.w && b < this.h) this.road[b * this.w + a] = 1; }
            if (d >= wide && d < wide + 1 && ground !== CAVE && k === TREE) this.set(u, j, 0);
          }
        }
      }
    }
    prop(type, x, y) { this.props.push({ type, x: x + 0.5 + this.ox, y: y + 0.5 + this.oy }); this.set(x, y, PROP); }
    thing(type, x, y, more) { this.things.push(Object.assign({ type, x: x + 0.5 + this.ox, y: y + 0.5 + this.oy }, more)); this.set(x, y, PROP); }
    onRoad(x, y) { return !!this.road && this.road[(y + this.oy) * this.w + x + this.ox] === 1; }
    deco(type, x, y) { this.props.push({ type, x: x + 0.5 + this.ox, y: y + 0.5 + this.oy }); } // stands in nobody's way
    stand(type, x, y) { this.deco(type, x, y); } // on top of a cliff
    big(type, x, y, w, h) { this.rect(x - (w >> 1), y - h + 1, w, h, PROP); this.deco(type, x, y); } // (x, y) is the middle of its foot
    named(name, x0, y0, x1, y1) { this.places.push([name, x0 + this.ox, y0 + this.oy, x1 + this.ox, y1 + this.oy]); }
    hole(x, y) { for (let k = 0; k < 9; k++) if (this.get(x, y - k) !== 0 && this.get(x, y - k + 1) === 0) { this.deco("hole", x, y - k); return; } } // a cave mouth in the cliff to the north
    molten(x, y, w, h) { this.lava = (this.lava || []).concat([[x + this.ox, y + this.oy, x + w + this.ox, y + h + this.oy]]); } // water in this box glows
    ring(cx, cy, rx, ry, ix, iy, kind, keep) { /* keep: not over a road */ for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const n = noise((x + cx + this.ox) / 4, (y + cy + this.oy) / 4) * 0.25; if ((x / rx) ** 2 + (y / ry) ** 2 < 0.85 + n && (x / ix) ** 2 + (y / iy) ** 2 > 0.85 + n && !(keep && this.onRoad(cx + x, cy + y))) this.set(cx + x, cy + y, kind); } }
    folk(x, y, look, name, text) { this.thing("folk", x, y, { look, name, text }); }
    house(x, y, w, h, roof, door, sort) { this.houses.push({ x: x + this.ox, y: y + this.oy, w, h, roof, door, sort }); this.rect(x, y, w, h, HOUSE); }
    // The way down into the dungeon of a domain; spot finds free ground.
    stairs(id, spot) { const at = spot(0, 2, 6); if (!at) return; const [x, y] = at; this.rect(x - 1, y - 2, 3, 2, PROP); this.deco("delve", x, y - 1); this.set(x, y, 0); this.set(x, y + 1, 0); this.portals.push({ x: x + 0.5 + this.ox, y: y + 0.5 + this.oy, to: "d-" + id }); }
    pack(type, list, level) { for (const [x, y] of list) this.spawns.push({ type, level, x: x + 0.5 + this.ox, y: y + 0.5 + this.oy }); }
  }

  const MAPS = {
    home() {
      const L = new Land("home", "Home", 12, 10, WOOD, 0);
      L.rect(0, 0, 12, 2, WALL); L.rect(0, 0, 1, 10, WALL); L.rect(11, 0, 1, 10, WALL); L.rect(0, 8, 12, 2, WALL); L.rect(5, 8, 2, 1, 0);
      L.thing("bed", 2, 3); L.set(2, 4, PROP); L.thing("storage", 8, 2); L.prop("table", 8, 5); L.prop("barrel", 10, 2); L.prop("crate", 1, 7);
      L.portals.push({ x: 6, y: 8.3, to: "world", tx: DOOR[0], ty: DOOR[1] });
      L.safe = [[0, 0, 12, 10]];
      return L;
    },
    cave() {
      const L = new Land("cave", "The Cave", 60, 44, CAVE, ROCK);
      L.dark = true;
      for (const [x, y, rx, ry] of [[8.5, 35, 4.5, 4], [23, 34, 6, 4.5], [41, 35, 7, 4.5], [22, 20, 6.5, 5], [8, 19, 4, 4], [40, 20, 6.5, 5], [50, 8, 7, 5], [24, 7, 5, 3.5]]) L.blob(x, y, rx, ry, 0);
      L.way([[8.5, 35], [23, 34], [41, 35]], 1.6, CAVE); L.way([[23, 34], [22, 20], [40, 20], [42, 28], [41, 35]], 1.5, CAVE);
      L.way([[22, 20], [8, 19]], 1.3, CAVE); L.way([[22, 20], [24, 7]], 1.2, CAVE); L.way([[40, 20], [49, 15], [50, 8]], 1.5, CAVE);
      L.rect(7, 38, 3, 2, 0); L.portals.push({ x: 8.5, y: 39.4, to: "world", tx: MINE[0], ty: MINE[1] });
      L.pack("skeleton", [[21, 33], [25, 35], [39, 34], [43, 36], [19, 20], [24, 21], [42, 33], [23, 9]]);
      L.pack("guard", [[23, 18], [38, 20], [43, 20], [9, 18], [25, 6]]); L.pack("knight", [[50, 7]]);
      L.thing("chest", 6, 18, { id: "cave-west", loot: { runes: [[2, 2]], gear: ["hood"], level: 4 } });
      L.thing("chest", 24, 5, { id: "cave-north", loot: { runes: [[1, 3]], gear: ["staff"], level: 5 } });
      L.thing("chest", 53, 6, { id: "cave-end", loot: { runes: [[3, 4]], gear: ["mail"], level: 8, q: 2 } });
      for (const [t, x, y] of [["bones", 26, 32], ["bones", 44, 33], ["bones", 41, 23], ["bones", 47, 6]]) L.props.push({ type: t, x: x + 0.5, y: y + 0.5 });
      return L;
    },
  };
  // The same creature at another level: deeper in a domain they are stronger, and worth more.
  function atLevel(id, level) {
    const T = MONSTERS[id];
    if (!level || level === T.level) return T;
    const at = (n) => curve((3 * (n - 1) + 5 * (1 + 0.35 * n)) / 2), f = at(level) / at(T.level), k = T.kit;
    return Object.assign({}, T, { level, xp: Math.round((T.xp * (8 + level * 5)) / (8 + T.level * 5)), kit: Object.assign({}, k, { hp: Math.round(k.hp * f), blade: k.blade * f, spell: (k.spell || 0.5) * f, frail: (k.frail || 1) / Math.sqrt(f) }) });
  }
  // The nearest tile you can stand on, for a save made before something was built there.
  function openSpot(L, x, y) {
    const ok = (u, v) => u > 0 && v > 0 && u < L.w && v < L.h && !L.solid[v * L.w + u];
    x = Math.floor(x); y = Math.floor(y);
    for (let r = 0; r < 40; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(x + i, y + j)) return [x + i + 0.5, y + j + 0.5];
    return null;
  }
  const made = {};
  function mapOf(id) {
    if (made[id]) return made[id];
    const L = (made[id] = MAPS[id]());
    L.solid = L.kind.map((k) => (k === 0 ? 0 : k === WATER || k === PROP || k === RAIL ? 2 : 1));
    return L;
  }

  // ---- playing ----
  const NEAR = 20, RESPAWN = 240 * 60, FLASKS = 3;
  const SHIELD_AFTER = 240; // frames without harm before the energy shield returns

  function create(H, rnd) {
    const a = { H, rnd: rnd || Math.random, s: null, mobs: [], drops: [], field: null, map: null, news: [], over: 0, inside: false };
    enter(a, H.map, H.x, H.y);
    const p = a.s.players[0];
    p.hp = Math.max(1, Math.min(1, H.hp) * p.kit.hp);
    return a;
  }

  function enter(a, id, x, y) {
    const H = a.H, L = (a.map = mapOf(id)), s = Spell.create({ cfg: { damage: 4 } }), old = a.s && a.s.players[0];
    s.world = { w: L.w, h: L.h, solid: L.solid }; s.rnd = a.rnd;
    s.phase = "fight";
    if (L.solid[Math.floor(y) * L.w + Math.floor(x)] !== 0) [x, y] = openSpot(L, x, y) || [L.w / 2, L.h / 2];
    const me = Spell.player(x, 1, -1);
    Object.assign(me, { y, fy: 1, fx: 0, target: 0, flaskHeal: 0.5, flasks: H.flasks });
    s.players = [me];
    a.mobs = [null];
    for (const w of L.spawns) {
      const T = atLevel(w.type, w.level), q = Spell.player(w.x, -1, -1);
      Object.assign(q.kit, T.kit);
      if (T.res) q.perks = Object.assign(effects({}, Object.assign({}, q.kit)), { res: T.res });
      Object.assign(q, { y: w.y, hp: T.kit.hp, off: true, level: T.level });
      s.players.push(q);
      a.mobs.push({ type: w.type, T, home: w, awake: false, dead: 0, cd: 60, plan: null, side: 1, lost: 0, seen: -1, cast: 40 });
    }
    a.drops = []; a.field = null;
    a.s = s;
    s.adv = a; // for the drawing
    refit(a);
    me.hp = old ? Math.min(me.kit.hp, old.hp) : me.kit.hp;
    if (id === "home") rest(a);
    a.gate = true; // you arrive in a doorway: step out of it before it works again
    near(a);
    return a;
  }

  // After any change of level, stats, gear or runes. Health keeps its share.
  function refit(a) {
    const p = a.s.players[0], share = p.hp / p.kit.hp;
    const F = fighterOf(a.H);
    p.kit = Object.assign({}, p.kit, F.kit); p.perks = F.perks; p.flaskHeal = 0.5 * (1 + F.perks.flask);
    p.slots = slotsOf(a.H); p.level = a.H.level; p.shield = Math.min(p.kit.shield, p.shield || 0);
    p.hp = share * p.kit.hp;
  }
  function rest(a) { const p = a.s.players[0]; p.hp = p.kit.hp; p.flasks = a.H.flasks = FLASKS; }
  // Everything the save needs that lives in the fight.
  function store(a) {
    const p = a.s.players[0], H = a.H;
    Object.assign(H, { map: a.map.id, x: p.x, y: p.y, hp: Math.max(0.05, p.hp / p.kit.hp), flasks: p.flasks });
    return H;
  }
  const isSafe = (L, x, y) => !!L.safe && L.safe.some((b) => inBox(b, x, y));
  const inBox = (b, x, y) => b && x >= b[0] && y >= b[1] && x < b[2] && y < b[3];
  function placeName(a) { const p = a.s.players[0], q = a.map.places.find(([, ...b]) => inBox(b, p.x, p.y)); return q ? q[0] : a.map.zone ? zoneAt(a).name : a.map.name; }
  const zoneAt = (a) => { const p = a.s.players[0]; return a.map.zones[a.map.zone[Math.floor(p.y) * a.map.w + Math.floor(p.x)]]; };
  // What has been seen of the province, in squares of 8 tiles, kept as a row of 0 and 1.
  const CELL = 8;
  function explore(a) {
    if (!a.map.zone) return;
    const w = Math.ceil(a.map.w / CELL), n = w * Math.ceil(a.map.h / CELL), p = a.s.players[0], cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
    if (a.H.seen.length !== n) a.H.seen = "0".repeat(n);
    let s = a.H.seen;
    for (let y = Math.max(0, cy - 1); y <= cy + 1; y++) for (let x = Math.max(0, cx - 2); x <= Math.min(w - 1, cx + 2); x++) { const i = y * w + x; if (i < n && s[i] === "0") s = s.slice(0, i) + "1" + s.slice(i + 1); }
    a.H.seen = s;
    const z = zoneAt(a);
    if (z !== a.zone) { if (a.zone !== undefined || z.level) a.s.events.push({ type: "zone", zone: z }); a.zone = z; }
    const t = a.map.places.find((q) => (q[6] === "city" || q[6] === "town") && inBox(q.slice(1, 5), p.x, p.y)); // a city or town says its name when you walk in
    if (t && t !== a.town) a.s.events.push({ type: "zone", zone: { name: t[0], people: t[6] === "city" ? "City" : "Town" } });
    a.town = t;
  }
  function travel(a, id) { // from one waystone to another
    const t = a.map.things.find((q) => q.type === "waystone" && q.id === id);
    if (!t || !a.H.ways[id]) return false;
    enter(a, a.map.id, t.x, t.y + 1.3);
    return true;
  }

  // Which monsters take part: alive and near. The dead come back once you are well away.
  function near(a) {
    const P = a.s.players, h = P[0];
    for (let i = 1; i < P.length; i++) {
      const p = P[i], m = a.mobs[i], hx = m.home.x - h.x, hy = m.home.y - h.y;
      if (m.dead) {
        if (m.dead > RESPAWN && hx * hx + hy * hy > 17 * 17) revive(p, m);
        else continue;
      }
      const dx = p.x - h.x, dy = p.y - h.y, off = dx * dx + dy * dy > NEAR * NEAR;
      if (off && !p.off && m.awake) revive(p, m); // you got away: it is back at its post
      p.off = off;
    }
  }
  function revive(p, m) {
    Object.assign(p, { x: m.home.x, y: m.home.y, hp: p.kit.hp, posture: 100, vx: 0, vy: 0, kx: 0, ky: 0, combo: 0, off: true });
    Spell.setState(p, "free");
    Object.assign(m, { dead: 0, awake: false, plan: null, lost: 0, cd: 60 });
  }

  // Steps to the adventurer for every tile around, so monsters walk around corners.
  const FIELD = 57, HALF = 28;
  function flood(a) {
    const s = a.s, p = s.players[0], x0 = Math.floor(p.x) - HALF, y0 = Math.floor(p.y) - HALF;
    const f = new Uint8Array(FIELD * FIELD).fill(255), line = [HALF * FIELD + HALF];
    f[line[0]] = 0;
    for (let k = 0; k < line.length; k++) {
      const i = line[k], d = f[i] + 1;
      if (d > 27) break;
      for (const j of [i - 1, i + 1, i - FIELD, i + FIELD]) if (f[j] === 255 && !Spell.tile(s, x0 + (j % FIELD), y0 + Math.floor(j / FIELD))) { f[j] = d; line.push(j); }
    }
    a.field = { f, x0, y0 };
  }
  function clear(s, ax, ay, bx, by) { // nothing for feet in between
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.4), l = Math.hypot(bx - ax, by - ay) || 1, ox = (-(by - ay) / l) * 0.35, oy = ((bx - ax) / l) * 0.35;
    for (let k = 1; k < n; k++) { const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n; if (Spell.tile(s, x + ox, y + oy) || Spell.tile(s, x - ox, y - oy)) return false; }
    return true;
  }
  function towards(a, p) {
    const s = a.s, h = s.players[0], F = a.field;
    let x = h.x, y = h.y;
    const u = F ? Math.floor(p.x) - F.x0 : 0, v = F ? Math.floor(p.y) - F.y0 : 0;
    if (u > 0 && v > 0 && u < FIELD - 1 && v < FIELD - 1 && !clear(s, p.x, p.y, h.x, h.y)) {
      const i = v * FIELD + u;
      let best = F.f[i], at = -1;
      for (const j of [i - 1, i + 1, i - FIELD, i + FIELD]) if (F.f[j] < best) { best = F.f[j]; at = j; }
      if (at >= 0) { x = F.x0 + (at % FIELD) + 0.5; y = F.y0 + Math.floor(at / FIELD) + 0.5; }
    }
    const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  }

  function choose(a, T) {
    const all = Object.entries(T.plans);
    let r = a.rnd() * all.reduce((n, [, v]) => n + v, 0);
    for (const [k, v] of all) if ((r -= v) < 0) return k;
    return all[0][0];
  }

  // One monster's input for this step, in the same terms as a player's.
  function brain(a, i, busy) {
    const s = a.s, p = s.players[i], m = a.mobs[i], T = m.T || MONSTERS[m.type], h = s.players[0];
    const out = Object.assign({}, Spell.NO_INPUT), dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const hx = m.home.x - p.x, hy = m.home.y - p.y, away = Math.hypot(hx, hy);
    const lost = h.hp <= 0 || isSafe(a.map, h.x, h.y);
    if (!m.awake) {
      if (!lost && ((d < T.sight && !Spell.shielded(s, p, h)) || p.sinceHit < 5)) {
        m.awake = true; m.cd = 25 + a.rnd() * 30;
        s.events.push({ type: "wake", who: i });
        a.mobs.forEach((o, j) => { if (o && !o.awake && !o.dead && Math.hypot(s.players[j].x - p.x, s.players[j].y - p.y) < 3.5) { o.awake = true; o.cd = 60 + a.rnd() * 50; } }); // its companions too
      } else if (away > 0.6) { out.mx = (hx / away) * 0.6; out.my = (hy / away) * 0.6; out.ax = hx / away; out.ay = hy / away; if (++m.lost > 600) revive(p, m); }
      else m.lost = 0;
      return out;
    }
    m.lost = d > T.sight + 5 || lost ? m.lost + 1 : 0;
    if (m.lost > 120 || away > 24) { m.awake = false; m.plan = null; m.lost = 0; p.hp = p.kit.hp; return out; }
    out.ax = ux; out.ay = uy;
    if (p.state === "attack") { // a light that landed sometimes goes on
      if (p.landed >= 0 && p.t === p.landed + 3 && a.rnd() < 0.35) out[a.rnd() < 0.5 ? "heavy" : "light"] = true;
      return out;
    }
    if (p.state !== "free") return out;
    if (T.parry && Spell.stage(h) === "start" && d < 3.2 && m.seen !== h.attackId) {
      m.seen = h.attackId; // decides once for every blow
      if (a.rnd() < T.parry) { out.dodge = true; return out; }
    }
    m.cd--;
    const [tx, ty] = towards(a, p);
    if (T.spell && --m.cast <= 0 && d > 2.6 && d < 9.5 && busy < 3 && !Spell.shielded(s, p, h)) { // the short cast can be seen coming
      p.runes = T.spell[Math.floor(a.rnd() * T.spell.length)].slice(); out.cast = true;
      m.cast = T.every * (0.7 + a.rnd() * 0.6); m.cd = Math.max(m.cd, 40);
      return out;
    }
    if (T.shy && d < 4.5 && !m.plan && (m.cd > 0 || d > 2.4)) { out.mx = -ux * 0.6 - uy * m.side * 0.3; out.my = -uy * 0.6 + ux * m.side * 0.3; return out; }
    if (!m.plan && m.cd <= 0 && busy < 2 && d < (T.shy ? 2.5 : 7)) m.plan = choose(a, T);
    if (m.plan) {
      if (d < RANGE[m.plan] && !Spell.shielded(s, p, h)) {
        const heavy = /heavy|spin/.test(m.plan), side = m.plan === "side" ? (a.rnd() < 0.5 ? -1 : 1) : 0;
        out[heavy || (side && a.rnd() < 0.4) ? "heavy" : "light"] = true;
        if (/tab/.test(m.plan)) { out.mx = ux; out.my = uy; }
        if (side) { out.mx = -uy * side; out.my = ux * side; }
        if (m.plan === "spin") p.sinceDash = 0; // it needs no dash to spin
        m.plan = null;
        m.cd = T.pause * (0.7 + a.rnd() * 0.8);
        m.side = -m.side;
      } else { out.mx = tx; out.my = ty; if (++m.wait > 200) { m.plan = null; m.wait = 0; } }
      return out;
    }
    m.wait = 0;
    // Waiting for its turn: keeps a sword's length away and circles.
    if (d > (T.shy ? 7.5 : 4.2)) { out.mx = tx; out.my = ty; }
    else if (d < 2.6) { out.mx = -ux * 0.7 - uy * m.side * 0.4; out.my = -uy * 0.7 + ux * m.side * 0.4; }
    else { out.mx = -uy * m.side * 0.45; out.my = ux * m.side * 0.45; }
    return out;
  }

  function aimAt(a) { // whom touch aiming and the far-off origins are meant for
    const P = a.s.players, h = P[0];
    let best = 11, at = 0;
    for (let i = 1; i < P.length; i++) {
      const p = P[i];
      if (p.off) continue;
      const dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy) || 1, v = d - 2 * ((dx * h.fx + dy * h.fy) / d) - (i === h.target ? 0.8 : 0);
      if (d < 11 && v < best && (a.mobs[i].awake || d < 7) && !Spell.shielded(a.s, h, p)) { best = v; at = i; }
    }
    h.target = at;
  }

  function gain(a, xp) {
    const H = a.H;
    if (H.level >= TOP_LEVEL) return;
    H.xp += xp;
    while (H.level < TOP_LEVEL && H.xp >= need(H.level)) {
      H.xp -= need(H.level); H.level++; H.points += POINTS;
      refit(a);
      a.s.players[0].hp = a.s.players[0].kit.hp;
      a.s.events.push({ type: "level", level: H.level });
    }
    if (H.level >= TOP_LEVEL) H.xp = 0;
  }

  // 0 plain to 3 noble; the mythic ones lie with the rulers of the zones.
  const quality = (a, boss, level) => { const r = a.rnd() / (1 + a.s.players[0].perks.find); return r < (boss ? 0.14 : 0.02) && level > 5 ? 3 : r < (boss ? 0.5 : 0.13) ? 2 : r < (boss ? 1 : 0.5) ? 1 : 0; };
  function randomRune(a, level, boss) {
    const from = Spell.ALL_RUNES.filter(([k, v]) => Spell.BOOK[k][v][2] <= level + (boss ? 3 : 0)), [k, v] = from[Math.floor(a.rnd() * from.length)], t = Object.keys(TRAITS);
    return makeRune(k, v, quality(a, boss, 0), a.rnd() < (boss ? 0.8 : 0.4) ? t[Math.floor(a.rnd() * t.length)] : null);
  }
  const raceBase = (a, race) => { const all = Spell.Items.RACES[race].bases, fit = all.filter((b) => !lacksStats(a.H, b)); const from = fit.length && a.rnd() < 0.6 ? fit : all; return from[Math.floor(a.rnd() * from.length)]; };
  // Whether gear of this kind asks for something you put nothing in.
  const lacksStats = (H, b) => Object.keys(GEAR[b].need || {}).some((k) => !H.stats[k]);
  const randomGear = (a, level, boss, race) => { if (race && a.rnd() < (boss ? 0.7 : 0.4)) return makeGear(raceBase(a, race), level, quality(a, boss, level), a.rnd, race); const top = Object.keys(STATS).sort((x, y) => a.H.stats[y] - a.H.stats[x]).slice(0, 2), mine = (b) => !GEAR[b].need || top.some((k) => GEAR[b].need[k]), all = Object.keys(GEAR).filter((b) => a.H.level < 3 || a.rnd() < 0.5 || mine(b)); return makeGear(all[Math.floor(a.rnd() * all.length)], level, quality(a, boss, level), a.rnd); };
  function drop(a, item, x, y) { a.drops.push({ item, x, y, t: 0 }); }
  const heal = (p, n) => { p.hp = Math.min(p.kit.hp, p.hp + n); };
  function slay(a, i) {
    const p = a.s.players[i], m = a.mobs[i], T = m.T || MONSTERS[m.type];
    p.off = true; m.dead = 1; m.awake = false;
    a.H.slain[m.type] = (a.H.slain[m.type] || 0) + 1;
    a.s.events.push({ type: "slain", who: i, monster: m.type, xp: T.xp, x: p.x, y: p.y });
    if (a.rnd() < T.gear) drop(a, randomGear(a, T.level, T.boss, T.race), p.x, p.y);
    if (a.rnd() < T.rune) drop(a, randomRune(a, T.level, T.boss), p.x + (a.rnd() - 0.5), p.y + 0.4);
    const h = a.s.players[0], X = h.perks;
    if (X.feast && h.hp > 0) heal(h, X.feast);
    gain(a, Math.round(T.xp * (1 + X.xp)));
  }

  const REACH = 1.7;
  function atHand(a) { // what the use button would do here
    const p = a.s.players[0];
    let best = REACH, at = null;
    for (const t of a.map.things) { const d = Math.hypot(t.x - p.x, t.y - p.y); if (d < best && !(t.type === "chest" && a.H.opened[t.id])) { best = d; at = t; } }
    return at;
  }
  const VERB = { chest: "Open the chest", storage: "Open your storage", bed: "Sleep", elder: "Talk to the elder", folk: "Talk", sign: "Read", well: "Fill your flasks", waystone: "Touch the waystone" };
  function advice(H) {
    const o = H.opened;
    if (H.level < 2) return ["The dead walk the northern wood, just past the gate. Watch the blade go back, step aside, then strike.", "Your spell is four runes: cast them one by one, then let go. It hurts far more than your sword."];
    if (H.points) return ["You have grown, but you haven't chosen how. Spend your points on what you want to be."];
    if (!o.glade) return ["Cross the bridge and look behind the pasture. An overgrown path goes north from there, and it leads somewhere."];
    if (!o.graveyard) return ["Take the north gate and turn west in the wood. Something is kept in the old graveyard."];
    if (!o.camp) return ["Orcs sit in the burnt farm east of the river. Draw them out one by one, and mind the big one."];
    if (!o["cave-end"]) return ["The old mine lies in the cliff behind the western fields. A knight is buried at the far end, and he doesn't like it."];
    const next = [["moor", "The Pale Moor lies north-west, past the shore road. No path leads there any more. The further you go in, the longer they have been dead."], ["fields", "Go west and then south over the Ember Downs. The orcs have cut their stronghold into the red rock: a gate, a yard, caves, a ward, and then the hall."], ["crow", "South of Oakhollow the pines close up. Outlaws hold an old keep in there, and they rob all three cities from it."], ["spider", "Leave the Karrowgate road at Millbrook and go north, until the woods go quiet. Follow the webs if you want to find the Queen."], ["dwarf", "Behind Karrowgate an old cairn road climbs to the dwarves. They don't open their gate. You will have to."], ["swamp", "Between the three cities lies a mere with islands. Trolls heal, so don't give them time. Fire helps."], ["elf", "Follow the moor east from Highcairn until the leaves turn gold. The elves shoot first."], ["desert", "Through the south gate of Port Solace, where the grass stops, the sand has swallowed a city. The bulls live under it."], ["ash", "North of Cinderwatch the ground is warm. There is a dragon. I have nothing wise to say about dragons."]].find(([id]) => !o["boss-" + id]);
    return [next ? next[1] : "There is nothing left in this province that you should fear. They should fear you."];
  }
  function use(a) {
    const t = atHand(a), p = a.s.players[0], ev = a.s.events;
    if (!t || p.hp <= 0) return;
    if (t.type === "chest") {
      a.H.opened[t.id] = 1;
      const L = t.loot;
      if (L.runes === "any") drop(a, randomRune(a, L.level, true), p.x + 0.4, p.y);
      else L.runes.forEach(([k, v], n) => drop(a, makeRune(k, v, 1), p.x + 0.2 * n, p.y));
      L.gear.forEach((g) => drop(a, UNIQUES[g] ? makeUnique(g) : g ? makeGear(g, L.level, L.q || 1, a.rnd) : randomGear(a, L.level, true, L.race), p.x, p.y));
      ev.push({ type: "chest", x: t.x, y: t.y });
    } else if (t.type === "storage") ev.push({ type: "storage" });
    else if (t.type === "waystone") { const fresh = !a.H.ways[t.id]; a.H.ways[t.id] = 1; p.flasks = FLASKS; ev.push({ type: "waystone", id: t.id, fresh }); }
    else if (t.type === "bed" || t.type === "well") { if (t.type === "bed") rest(a); else p.flasks = FLASKS; ev.push({ type: "rest", text: t.type === "bed" ? "Rested. Health and flasks are full." : "Flasks filled." }); }
    else ev.push({ type: "talk", who: t.type === "elder" ? "Elder" : t.name || "Sign", text: t.text || advice(a.H) });
  }

  function pickUp(a) {
    const p = a.s.players[0];
    a.full = false;
    a.drops = a.drops.filter((q) => {
      q.t++;
      if (q.t < 25 || Math.hypot(q.x - p.x, q.y - p.y) > 1) return true;
      const it = q.item, row = it.rune && a.H.runes[it.rune[0]], slot = row ? roomIn(row) : -1, box = it.rune ? "pouch" : "bag", room = roomIn(a.H[box]);
      if (slot >= 0 && !row.some((r) => r && r.rune[1] === it.rune[1])) { row[slot] = it; refit(a); a.s.events.push({ type: "loot", item: it, slotted: true }); return false; } // a new rune goes straight into an empty slot
      if (room < 0) { a.full = box; return true; }
      a.H[box][room] = it; a.s.events.push({ type: "loot", item: it });
      return false;
    });
  }

  // Where a portal puts you: at a fixed spot, at the start of a dungeon, or back at the stairs you came from.
  function landing(g) {
    if (g.tx) return [g.tx, g.ty];
    const there = mapOf(g.to), up = g.back && there.portals.find((q) => q.to === g.back);
    return up ? [up.x, up.y + 0.6] : there.arrive;
  }

  function step(a, input) {
    const s = a.s, P = s.players, h = P[0], H = a.H;
    H.frames++;
    if (s.frame % 12 === 0) { near(a); flood(a); }
    aimAt(a);
    let busy = 0;
    const woken = [];
    P.forEach((p, i) => { if (i && !p.off && (p.state === "attack" || a.mobs[i].plan)) busy++; });
    const told = s.events; s.events = woken; // step() starts a new list, so what the monsters report is kept aside
    const ins = P.map((p, i) => { if (!i) return h.hp > 0 ? input : null; if (p.off) return null; const had = a.mobs[i].plan, q = brain(a, i, busy); if (!had && a.mobs[i].plan) busy++; return q; });
    s.events = told;
    Spell.step(s, ins);
    s.events.push(...woken);
    for (let i = 1; i < P.length; i++) {
      if (a.mobs[i].dead) a.mobs[i].dead++;
      else if (P[i].hp <= 0) slay(a, i);
      else if (!P[i].off && P[i].sinceHit > 150 && MONSTERS[a.mobs[i].type].regen) P[i].hp = Math.min(P[i].kit.hp, P[i].hp + (P[i].kit.hp * MONSTERS[a.mobs[i].type].regen) / 60);
    }
    if (h.hp <= 0) { // you wake up at home; it costs a tenth of a level, never a level or an item
      if (!a.over++) { H.xp = Math.max(0, Math.round(H.xp - need(H.level) * 0.1)); s.events.push({ type: "died" }); }
      return a;
    }
    // The energy shield comes back when nothing has harmed you for a while.
    const whole = h.hp + h.shield;
    a.calm = whole < a.whole - 0.001 ? 0 : (a.calm || 0) + 1; 
    if (h.shield < h.kit.shield && a.calm > SHIELD_AFTER * (1 - h.perks.recharge)) h.shield = Math.min(h.kit.shield, h.shield + h.kit.shield / 180);
    if (h.perks.regen) heal(h, h.perks.regen / 60);
    if (h.perks.riposte && s.events.some((e) => (e.type === "parry" || e.type === "counter") && e.who === 0)) heal(h, h.perks.riposte);
    if (isSafe(a.map, h.x, h.y)) h.hp = Math.min(h.kit.hp, h.hp + h.kit.hp * 0.0002);
    a.whole = h.hp + h.shield;
    pickUp(a);
    if (s.frame % 20 === 0) explore(a);
    if (input && input.use) use(a);
    const g = a.map.portals.find((q) => Math.abs(q.x - h.x) < 0.75 && Math.abs(q.y - h.y) < 0.75 && Math.hypot(q.x - h.x, q.y - h.y) < 0.75);
    if (!g) a.gate = false;
    else if (!a.gate && h.state === "free") { const ev = s.events; H.flasks = h.flasks; enter(a, g.to, ...landing(g)); a.s.events = ev.concat({ type: "travel", to: g.to }); }
    return a;
  }
  function wakeUp(a) { a.over = 0; a.s.players[0].hp = 1; enter(a, "home", 6, 5); }

  // ---- what the character screen does ----
  function spend(a, stat) { const H = a.H; if (H.points > 0 && STATS[stat]) { H.points--; H.stats[stat]++; refit(a); } }
  // Places are named "bag 3", "store 12", "pouch 7", "gear head" and "rune 0 1" (the row and the slot).
  function boxOf(H, at) { const [w, i, j] = at.split(" "); return w === "bag" ? [H.bag, +i] : w === "store" ? [H.store, +i] : w === "pouch" ? [H.pouch, +i] : w === "gear" ? [H.gear, i] : [H.runes[i], +j]; }
  const look = (H, at) => { const [box, k] = boxOf(H, at); return box[k] || null; };
  function fits(it, at) {
    const [w, i] = at.split(" ");
    if (w === "gear") return !it.rune && GEAR[it.base].slot === i.replace("2", "");
    if (w === "rune") return !!it.rune && it.rune[0] === +i;
    return (w === "pouch") === !!it.rune; // runes have a place of their own
  }
  // You are never without a weapon, and never without any rune of a row.
  const spare = (H, from, to) => from !== "gear weapon" && (!from.startsWith("rune") || (to || "").startsWith(from.slice(0, 6)) || H.runes[+from[5]].filter(Boolean).length > 1);
  // Moves a thing to a place; what lay there comes back the other way. False when it can't.
  function drag(a, from, to) {
    const H = a.H, it = look(H, from), other = look(H, to);
    if (!it || from === to || !fits(it, to) || (other && !fits(other, from))) return false;
    if (!other && !spare(H, from, to)) return false;
    if ((to.startsWith("gear") && !usable(H, it)) || (other && from.startsWith("gear") && !usable(H, other))) return false;
    const [A, i] = boxOf(H, from), [B, j] = boxOf(H, to);
    B[j] = it; A[i] = other;
    refit(a);
    return true;
  }
  // Where a thing would go when you put it on: for rings the empty finger first, for runes the slot
  // with the same rune, then an empty one, then the last.
  function runeHome(row, it) { const same = row.findIndex((r) => r && r.rune[1] === it.rune[1]), room = roomIn(row); return `rune ${it.rune[0]} ${same >= 0 ? same : room >= 0 ? room : 3}`; }
  const homeOf = (H, it) => (it.rune ? runeHome(H.runes[it.rune[0]], it) : "gear " + (GEAR[it.base].slot === "ring" && H.gear.ring && !H.gear.ring2 ? "ring2" : GEAR[it.base].slot));
  const equip = (a, at) => { const it = look(a.H, at); return !!it && drag(a, at, homeOf(a.H, it)); };
  // The pouch in order: by row, then rune, the best first.
  function tidy(a) { const all = a.H.pouch.filter(Boolean).sort((x, y) => x.rune[0] - y.rune[0] || x.rune[1] - y.rune[1] || y.q - x.q); a.H.pouch = all.concat(empty(POUCH - all.length)); }
  const stow = (a, from, box) => { const k = roomIn(a.H[box]); return k >= 0 && drag(a, from, `${box} ${k}`); }; // to the first free place
  function discard(a, at) { const [box, k] = boxOf(a.H, at); if (/^(bag|store|pouch)/.test(at)) box[k] = null; }

  Spell.World = { isSafe, landing, STATS, SLOTS, GEAR, QUALITY, TRAITS, MONSTERS, MAPS, BAG, STORE, POUCH, FLASKS, TOP_LEVEL, POINTS, spare, tidy, VERB, KIND: { TREE, ROCK, HOUSE, FENCE, WATER, PROP, WALL, RUIN, PEAK, CROWN, RAIL }, GROUND: { GRASS, DIRT, COBBLE, WOOD, CAVE, SAND, MUD, ASH, MOOR, NEEDLES, MEADOW, FURROW, WHEAT, STAIRS, RED, GREENS }, Land, DOOR, MINE, atLevel,
    curve, need, total, travel, CELL, zoneAt, makeGear, makeRune, itemName, runePower, newHero, readSave, sum, kitOf, mapOf, create, enter, step, store, wakeUp, atHand, placeName, spend, equip, discard, drag, fits, look, homeOf, stow, fighterOf, gain, noise, hash };
})(typeof window === "undefined" ? globalThis : window);
