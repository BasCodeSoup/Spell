// The province: its creatures, its zones, and the making of the land. A valley with a town lies in the
// middle, mountains close it in, and every pass leads into the domain of other creatures. Where
// everything is, is written in places.js; small variations come from fixed random numbers, so the
// land is the same for everyone.
(function (root) {
  const Spell = root.Spell, W = Spell.World, { Land, MAPS, MONSTERS, curve, noise, hash, PLACES } = W;
  const { TREE, ROCK, WATER, WALL, PEAK, CROWN } = W.KIND, { GRASS, DIRT, SAND, MUD, ASH, MOOR, NEEDLES, MEADOW, RED, CAVE, WOOD, STAIRS } = W.GROUND;
  const WIDE = 400, HIGH = 320;

  // ---- creatures ----
  // How strong an adventurer of a level is, about; monsters are measured against it.
  const power = (level) => curve((3 * (level - 1) + 5 * (1 + 0.35 * level)) / 2);
  // tough, might and magic: 1 is an even match for that level.
  function add(id, name, level, look, tough, might, kit, plans, more) {
    const P = power(level), o = more || {};
    MONSTERS[id] = Object.assign({
      name, level, look, xp: Math.round((8 + level * 5) * (o.boss ? 6 : 1)), plans, pause: 75, sight: 8, gear: o.boss ? 1 : 0.24, rune: o.boss ? 0.6 : 0.09,
      kit: Object.assign({ hp: Math.round(54 * P * tough), blade: 1.8 * P * might, spell: 0.5 * P * (o.magic || 1), move: 0.65, swing: 1.55, force: 1, frail: 1 / Math.sqrt(P) }, kit),
    }, o);
  }
  const QUICK = { stab: 3, swing: 3, side: 1 }, MIXED = { swing: 3, stab: 2, heavySwing: 2, side: 2 }, HARD = { heavySwing: 4, heavyStab: 3, side: 2, spin: 1 };
  // runes of a spell: origin, shape, path, element
  add("ghoul", "Ghoul", 7, "ghoul", 0.75, 0.75, { move: 0.86, swing: 1.3 }, QUICK, { pause: 50 });
  add("lich", "Lich", 12, "lich", 3, 1, { move: 0.6, frail: 0.4 }, MIXED, { boss: true, magic: 1.1, spell: [[1, 2, 1, 4], [2, 1, 1, 4], [1, 3, 1, 1]], every: 170, sight: 10 });
  add("orcguard", "Orc warrior", 10, "orcguard", 1.1, 1, { swing: 1.65, force: 1.2 }, HARD, {});
  add("shaman", "Orc shaman", 11, "shaman", 0.7, 0.6, {}, QUICK, { shy: true, magic: 0.9, spell: [[1, 1, 1, 2], [1, 4, 1, 2]], every: 230, sight: 10 });
  add("warlord", "Orc warlord", 15, "warlord", 3.2, 1.25, { swing: 1.6, force: 1.5, frail: 0.35 }, HARD, { boss: true, pause: 50, sight: 10 });
  add("spider", "Forest spider", 13, "spider", 0.6, 0.75, { move: 0.95, swing: 1.25 }, { stab: 5, swing: 2 }, { pause: 45 });
  add("spitter", "Web spitter", 15, "spitter", 0.6, 0.6, { move: 0.75 }, QUICK, { shy: true, magic: 0.7, spell: [[1, 3, 1, 3], [1, 1, 1, 3]], every: 210, sight: 10 });
  add("queen", "Spider queen", 18, "queen", 2.7, 1.05, { move: 0.8, swing: 1.35, frail: 0.35 }, { stab: 4, heavyStab: 3, spin: 2 }, { boss: true, pause: 45, magic: 0.8, spell: [[1, 3, 3, 3], [2, 1, 1, 3]], every: 260, sight: 10 });
  add("troll", "Swamp troll", 19, "troll", 1.15, 0.95, { move: 0.56, swing: 1.85, force: 1.4 }, HARD, { regen: 0.05, pause: 90 });
  add("hag", "Troll hag", 21, "hag", 0.9, 0.7, {}, QUICK, { shy: true, magic: 0.9, spell: [[1, 1, 2, 1], [1, 4, 1, 1], [1, 2, 1, 3]], every: 220, sight: 10 });
  add("trollking", "Troll king", 24, "trollking", 2.5, 1.15, { move: 0.6, swing: 1.7, force: 1.7, frail: 0.25 }, HARD, { boss: true, regen: 0.03, pause: 60, sight: 10 });
  add("elf", "Elven blade", 24, "elf", 0.75, 0.85, { move: 0.85, swing: 1.25 }, QUICK, { parry: 0.3, pause: 55, sight: 9 });
  add("archer", "Elven archer", 25, "archer", 0.65, 0.6, { move: 0.8 }, QUICK, { shy: true, magic: 0.8, spell: [[1, 3, 1, 4], [1, 2, 1, 4]], every: 170, sight: 12 });
  add("elflord", "Lord of Goldenwood", 28, "elflord", 2.3, 1.05, { move: 0.85, swing: 1.2, frail: 0.35 }, { stab: 3, side: 3, heavyStab: 2 }, { boss: true, parry: 0.4, pause: 45, magic: 0.9, spell: [[1, 3, 1, 4], [2, 2, 1, 4]], every: 240, sight: 11 });
  add("minotaur", "Minotaur", 28, "minotaur", 1.2, 1.1, { move: 0.8, swing: 1.65, force: 1.5 }, { heavyStab: 4, heavySwing: 3, spin: 2 }, { pause: 80, sight: 9 });
  add("priest", "Horned priest", 30, "priest", 0.9, 0.7, {}, QUICK, { shy: true, magic: 0.95, spell: [[1, 4, 1, 2], [2, 1, 1, 2], [1, 2, 4, 4]], every: 210, sight: 10 });
  add("asterion", "Asterion", 33, "asterion", 2.9, 1.3, { move: 0.85, swing: 1.5, force: 1.7, frail: 0.22 }, HARD, { boss: true, pause: 45, sight: 11 });
  add("imp", "Imp", 33, "imp", 0.5, 0.65, { move: 0.75, swing: 1.3 }, QUICK, { shy: true, magic: 0.75, spell: [[1, 3, 1, 2]], every: 200, sight: 10 });
  add("demon", "Demon", 36, "demon", 1.2, 1.05, { move: 0.72, swing: 1.5, force: 1.4 }, HARD, { pause: 65, magic: 0.8, spell: [[2, 1, 1, 2]], every: 420, sight: 9 });
  add("dragon", "The Ash Dragon", 40, "dragon", 3.8, 1.25, { move: 0.7, swing: 1.55, force: 1.8, frail: 0.15 }, { heavyStab: 3, spin: 3, heavySwing: 3 }, { boss: true, pause: 55, magic: 1.1, spell: [[1, 4, 1, 2], [1, 1, 1, 2], [1, 3, 3, 2], [2, 1, 1, 2]], every: 200, sight: 13 });

  // What hurts them less (a share) and more (below nothing): water, fire, grass, electric.
  const RES = {
    skeleton: [0.2, -0.2, 0.3, 0], guard: [0.2, -0.2, 0.3, 0], knight: [0.2, 0.2, 0.2, -0.3], ghoul: [0, -0.4, 0.2, 0], lich: [0, -0.3, 0.2, 0.4],
    orcguard: [0, 0, 0, -0.3], shaman: [-0.3, 0.4, 0, 0], warlord: [0, 0.2, 0, -0.3],
    spider: [0, -0.5, 0.4, 0], spitter: [0, -0.5, 0.4, 0], queen: [0, -0.4, 0.5, 0], troll: [0.4, -0.5, 0.2, 0], hag: [0.4, -0.3, 0.2, 0], trollking: [0.4, -0.4, 0.2, 0],
    elf: [0, 0, 0.4, 0], archer: [0, -0.3, 0.4, 0], elflord: [-0.2, 0, 0.4, 0.3], minotaur: [-0.4, 0.3, 0, 0], priest: [-0.4, 0.4, 0, 0], asterion: [-0.3, 0.3, 0, 0.2],
    imp: [-0.5, 0.6, 0, 0], demon: [-0.4, 0.6, 0, 0], dragon: [-0.3, 0.7, 0.2, 0],
  };
  for (const id in RES) MONSTERS[id].res = [0].concat(RES[id]);

  // ---- zones ----
  // at: the middle; level: at the border and at the ruler's seat; runes: held by the ruler, and in the first two chests before.
  const ZONES = [
    { id: "heart", name: "Lindenford Vale", at: [200, 168], ground: GRASS, level: null },
    { id: "moor", name: "The Pale Moor", at: [70, 128], ground: MOOR, boss: "lich", level: [6, 12], runes: [[0, 3], [3, 13], [2, 11]] },
    { id: "fields", name: "The Red Canyon", at: [82, 246], ground: RED, boss: "warlord", level: [9, 15], runes: [[1, 4], [0, 12], [1, 13]] },
    { id: "spider", name: "Hushwood", at: [196, 50], ground: NEEDLES, boss: "queen", level: [13, 18], runes: [[2, 3], [1, 12], [3, 11]] },
    { id: "swamp", name: "Trollmire", at: [338, 164], ground: MUD, boss: "trollking", level: [19, 24], runes: [[3, 3], [3, 12], [0, 14]] },
    { id: "elf", name: "Goldenwood", at: [332, 58], ground: MEADOW, boss: "elflord", level: [24, 28], runes: [[2, 4], [2, 14], [0, 11]] },
    { id: "desert", name: "The Sunken Sands", at: [284, 278], ground: SAND, boss: "asterion", level: [28, 33], runes: [[0, 4], [2, 12], [1, 14]] },
    { id: "ash", name: "The Ashlands", at: [68, 40], ground: ASH, boss: "dragon", level: [33, 40], runes: [[2, 13], [3, 14], [0, 13]] },
  ];
  for (const Z of ZONES) if (PLACES.DOMAINS[Z.id]) { const D = PLACES.DOMAINS[Z.id]; Z.wild = [D.wild]; Z.camp = D.who[D.who.length - 1][1]; }

  // Which zone a tile belongs to and how near the border is. A tile goes with the nearest place.
  const SPOTS = ZONES.flatMap((Z, z) => (z ? PLACES.DOMAINS[Z.id].rooms.map((q) => [z, q.at[0], q.at[1], Math.max(q.r[0], q.r[1])]) : []));
  const inVale = (x, y) => ((x - 200) / 67) ** 2 + ((y - 168) / 55) ** 2 + (noise(x / 9 + 40, y / 9) - 0.5) * 0.22 + (noise(x / 24 + 11, y / 24 + 4) - 0.5) * 0.62;
  function zoneOf(x, y) {
    const u = x + (noise(x / 14, y / 14 + 60) - 0.5) * 12, v = y + (noise(x / 14 + 90, y / 14) - 0.5) * 12, near = new Array(ZONES.length).fill(1e9);
    for (const [z, a, b, r] of SPOTS) near[z] = Math.min(near[z], Math.hypot(u - a, v - b) - r);
    near[0] = (Math.sqrt(Math.max(0, inVale(x, y))) - 1) * 58;
    let z = 0, second = 1e9;
    for (let i = 1; i < near.length; i++) if (near[i] < near[z]) z = i;
    for (let i = 0; i < near.length; i++) if (i !== z) second = Math.min(second, near[i]);
    return [z, second - near[z]];
  }

  function seeded(n) { return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646; }
  // A line through the points, with bends of its own.
  function winding(points, wild) {
    const line = [points[0]];
    for (let k = 1; k < points.length; k++) {
      const [x0, y0] = points[k - 1], [x1, y1] = points[k], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / 7));
      for (let i = 1; i <= n; i++) { const t = i / n, b = i === n ? 0 : (noise(x0 + i * 0.9, y1 + k * 5) - 0.5) * wild; line.push([x0 + (x1 - x0) * t - ((y1 - y0) / l) * b, y0 + (y1 - y0) * t + ((x1 - x0) / l) * b]); }
    }
    return line;
  }

  MAPS.world = function () {
    const L = new Land("world", "Lindenford Vale", WIDE, HIGH, GRASS, 0), rnd = seeded(4711), side = [], { TOWN, DOMAINS } = PLACES;
    L.zones = ZONES; L.zone = new Uint8Array(WIDE * HIGH); L.road = new Uint8Array(WIDE * HIGH);
    // First everything is closed: rock on the borders, and rock, wood or water inside a domain.
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const i = y * WIDE + x, [z, border] = zoneOf(x, y), Z = ZONES[z], shore = Math.min(x, y, WIDE - 1 - x, HIGH - 1 - y) - noise(x / 11, y / 11) * 8;
      L.zone[i] = z; L.ground[i] = Z.ground;
      if (shore < 2) { L.kind[i] = WATER; L.zone[i] = 0; continue; }
      if (!z) { // the valley is open, with a wood in the north and copses along the cliffs
        const e = inVale(x, y), n = noise(x / 6 + 9, y / 6 + 200) * 0.7 + noise(x / 2.5, y / 2.5 + 240) * 0.3;
        if (e > 1) L.kind[i] = ROCK;
        else if (n < (y < 143 ? 0.5 : 0.3) - (e < 0.6 && y > 143 ? 0.14 : 0) + (e > 0.86 ? 0.16 : 0)) L.kind[i] = TREE;
        continue;
      }
      const ridge = border < 13 + noise(x / 7, y / 7 + 30) * 6, fill = DOMAINS[Z.id].fill;
      L.kind[i] = ridge ? ROCK : fill === ROCK && (Z.id === "ash" ? noise(x / 7, y / 7 + 90) < 0.34 : false) ? WATER : fill;
      if (fill === WATER && !ridge && noise(x / 4 + 20, y / 4) < 0.3) L.kind[i] = TREE;
    }
    const river = (pts, wide) => { const line = winding(pts, 7); for (let k = 1; k < line.length; k++) { const [a, b] = line[k - 1], [c, d] = line[k]; for (let t = 0; t < 1; t += 0.08) L.blob(a + (c - a) * t, b + (d - b) * t, wide, wide, WATER); } };
    // Then the places are opened, the river finds its way, and ways are cut between them.
    for (const id in DOMAINS) for (const q of DOMAINS[id].rooms) L.blob(q.at[0], q.at[1], q.r[0], q.r[1], 0);
    for (const id in DOMAINS) roam(L, DOMAINS[id], ZONES.findIndex((Z) => Z.id === id), rnd, side);
    river(PLACES.RIVER, 2.5); L.blob(240, 199, 13, 7, WATER);
    for (const p of PLACES.ROADS) L.way(winding(p, 3), 1.5, DIRT);
    const cut = (Z, D, p, wide) => L.way(winding(p, 6), wide, D.path, Z.id === "ash" ? ASH : undefined);
    ZONES.forEach((Z, z) => { if (z) { const D = DOMAINS[Z.id]; D.rooms.forEach((q) => (q.ways = [])); for (const [a, b, ...bends] of D.links) { const p = [D.rooms[a].at, ...bends, D.rooms[b].at]; cut(Z, D, p, Z.id === "spider" ? 1.4 : 1.9); D.rooms[a].ways.push(p[1]); D.rooms[b].ways.push(p[p.length - 2]); } } });
    for (const [a, i, b, j, ...bends] of PLACES.PASSES) cut(ZONES[1], { path: DIRT }, [DOMAINS[a].rooms[i].at, ...bends, DOMAINS[b].rooms[j].at], 1.8);
    for (const [x, y, w, h] of [[36, 244, 5, 4], [44, 224, 5, 3], [205, 228, 6, 12]]) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (L.road[j * WIDE + i] && !L.kind[j * WIDE + i]) L.ground[j * WIDE + i] = STAIRS; // steps up the steep parts

    for (const id in DOMAINS) wrinkle(L, DOMAINS[id], ZONES.findIndex((Z) => Z.id === id));
    L.ox = TOWN.x; L.oy = TOWN.y; PLACES.town(L); L.ox = L.oy = 0;
    L.safe = [TOWN.x, TOWN.y, TOWN.x + TOWN.w, TOWN.y + TOWN.h]; L.places.push(["Lindenford", ...L.safe]);
    PLACES.valley(L, rnd);
    ZONES.forEach((Z, z) => { if (z) DOMAINS[Z.id].rooms.forEach((q, n) => { L.ox = q.at[0]; L.oy = q.at[1]; if (/smelter|barracks/.test(q.do)) L.blob(0, 0, q.r[0], q.r[1], null, CAVE); PLACES.DO[q.do](L, q, rnd); settle(L, Z, q, n, rnd); }); });
    L.ox = L.oy = 0;
    for (const q of side) pocket(L, q, rnd);
    // Anyone or anything that can't be reached is left out.
    const can = reach(L, Math.floor(W.DOOR[0]), Math.floor(W.DOOR[1]) + 1);
    for (let i = 0; i < can.length; i++) if (!can[i] && !L.kind[i]) { const Z = ZONES[L.zone[i]]; L.kind[i] = L.zone[i] && DOMAINS[Z.id].fill === ROCK ? ROCK : TREE; } // hollows nobody can get to close up
    L.things = L.things.filter((t) => { const i = Math.floor(t.y) * WIDE + Math.floor(t.x); if (t.type !== "chest" || [i - 1, i + 1, i - WIDE, i + WIDE].some((j) => can[j])) return true; L.kind[i] = ROCK; return false; });
    L.spawns = L.spawns.filter((q) => can[Math.floor(q.y) * WIDE + Math.floor(q.x)]);
    heights(L);
    return L;
  };

  // Opens the wild land around the places: hollows beside them and wider ground along the ways, but
  // never through to a place that has no way there. Places marked `shut` keep their walls.
  function roam(L, D, z, rnd, side) {
    const R = D.rooms, tied = R.map((_, i) => new Set([i])), SHUT = (q) => q.shut || q.d === 1;
    for (const [a, b] of D.links) { tied[a].add(b); tied[b].add(a); }
    const edge = (q, x, y) => Math.hypot((x - q.at[0]) / q.r[0], (y - q.at[1]) / q.r[1]) * Math.min(...q.r) - Math.min(...q.r);
    const may = (x, y, ok) => {
      if (x < 4 || y < 4 || x >= L.w - 4 || y >= L.h - 4 || L.zone[y * L.w + x] !== z || zoneOf(x, y)[1] < 7) return false;
      const all = R.map((q) => edge(q, x, y)); let mine = 1e9, other = 1e9;
      all.forEach((d, i) => { if (ok.has(i)) mine = Math.min(mine, d); else other = Math.min(other, d - (SHUT(R[i]) ? 8 : 0)); });
      return other - mine > 3 && other > 4;
    };
    const dig = (cx, cy, rx, ry, ok) => { for (let y = Math.floor(cy - ry * 1.3); y <= cy + ry * 1.3; y++) for (let x = Math.floor(cx - rx * 1.3); x <= cx + rx * 1.3; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 0.65 + noise(x / 4, y / 4) * 0.7 && may(x, y, ok)) L.set(x, y, 0); };
    for (const [a, b, ...bends] of D.links) if (!SHUT(R[a]) && !SHUT(R[b])) {
      const line = winding([R[a].at, ...bends, R[b].at], 6), ok = new Set([a, b]);
      line.forEach(([x, y], k) => { const r = 2.5 + noise(k * 0.7 + a * 5, b * 7) * 6; dig(x + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 6, r * 1.2, r, ok); });
    }
    R.forEach((q, i) => { if (!SHUT(q)) for (let k = 0, turn = rnd() * 6; k < 6; k++) {
      const a = turn + k * 1.05 + rnd() * 0.5, s = 4 + rnd() * 4.5, x = q.at[0] + Math.cos(a) * (q.r[0] + s * 0.7), y = q.at[1] + Math.sin(a) * (q.r[1] + s * 0.7);
      if (!may(Math.round(x), Math.round(y), tied[i])) continue;
      dig(x, y, s * 1.35, s, tied[i]); side.push({ x: Math.round(x), y: Math.round(y), r: s, z, q });
    } });
  }
  // Land is never flat: ridges, thickets, ponds or lava run through the wild parts, so you walk through
  // valleys and around things instead of over an open field. Roads and the places themselves stay clear.
  const WRINKLES = { // [what, how long the folds are, how thick], tried in turn
    moor: [[ROCK, 12, 0.075], [WATER, 9, 0.03, 60], [TREE, 5, 0.05, 20]], fields: [[ROCK, 11, 0.12], [ROCK, 5, 0.05, 40]], spider: [[TREE, 7, 0.13], [TREE, 4, 0.05, 30]],
    swamp: [[WATER, 9, 0.15], [TREE, 5, 0.08, 50]], elf: [[TREE, 8, 0.1], [WATER, 15, 0.022, 70], [TREE, 4, 0.05, 30]], desert: [[ROCK, 13, 0.085], [ROCK, 6, 0.04, 40]], ash: [[ROCK, 11, 0.07], [WATER, 10, 0.055, 60]],
  };
  function wrinkle(L, D, z) {
    const Z = ZONES[z];
    for (let y = 3; y < L.h - 3; y++) for (let x = 3; x < L.w - 3; x++) {
      const i = y * L.w + x;
      if (L.zone[i] !== z || L.kind[i]) continue;
      let clear = 0; for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) clear |= L.road[i + b * L.w + a];
      if (clear || D.rooms.some((q) => ((x - q.at[0]) / q.r[0]) ** 2 + ((y - q.at[1]) / q.r[1]) ** 2 < (q.shut || q.d === 1 ? 1.6 : 0.62))) continue;
      for (const [kind, long, thick, off] of WRINKLES[Z.id]) if (Math.abs(noise(x / long + (off || 0), y / long + z * 9) * 0.8 + noise(x / 4, y / 4 + 77) * 0.2 - 0.5) < thick) { L.kind[i] = kind; break; }
    }
  }
  // What a hollow beside a place holds: growth, and now and then a loner or something left behind.
  const GROWS = { moor: ["rock", "tree", "menhir", "tree"], fields: ["rock", "rock", "skulls", "spike"], spider: ["tree", "stump", "cocoon", "tree"], swamp: ["reeds", "tree", "stump", "reeds"], elf: ["tree", "bloom", "bloom", "tree"], desert: ["rock", "tree", "rock", "column"], ash: ["spike", "tree", "rock", "spike"] };
  function pocket(L, p, rnd) {
    const Z = ZONES[p.z], level = Math.round(Z.level[0] + (Z.level[1] - Z.level[0]) * p.q.d), free = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => L.get(x + a, y + b) === 0 && !L.onRoad(x + a, y + b)) && !PLACES.DOMAINS[Z.id].rooms.some((q) => (q.shut || q.d === 1) && ((x - q.at[0]) / q.r[0]) ** 2 + ((y - q.at[1]) / q.r[1]) ** 2 < 1.9);
    const spot = () => { for (let k = 0; k < 40; k++) { const x = Math.round(p.x + (rnd() * 2 - 1) * p.r * 1.3), y = Math.round(p.y + (rnd() * 2 - 1) * p.r); if (free(x, y)) return [x, y]; } return null; };
    for (let k = 0; k < p.r * 0.8; k++) { const at = spot(), t = GROWS[Z.id][Math.floor(rnd() * 4)]; if (at) t === "tree" ? L.set(at[0], at[1], TREE) : L.prop(t, at[0], at[1]); }
    const far = L.spawns.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > 11), at = spot(), luck = rnd();
    if (at && far && luck < 0.4) L.pack(PLACES.DOMAINS[Z.id].wild, [at], level);
    else if (at && luck > 0.86) L.thing("chest", at[0], at[1], { id: `${Z.id}-side-${p.x}-${p.y}`, loot: { runes: [], gear: [null], level, q: 1 } });
  }

  // Who lives in a place, and what lies there to find.
  function settle(L, Z, q, n, rnd) {
    const D = PLACES.DOMAINS[Z.id], [rx, ry] = q.r, boss = q.d === 1, level = Math.round(Z.level[0] + (Z.level[1] - Z.level[0]) * q.d), spots = [];
    const free = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => L.get(x + a, y + b) === 0) && !spots.some(([a, b]) => Math.hypot(a - x, b - y) < 2.4);
    const spot = (cx, cy, r) => { for (let k = 0; k < 300; k++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (r + k / 40), x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.75); if (free(x, y)) { spots.push([x, y]); return [x, y]; } } return null; };
    // the side that lies furthest from the ways in
    let gx = 0, gy = 0;
    for (const [x, y] of q.ways) { const l = Math.hypot(x - q.at[0], y - q.at[1]) || 1; gx -= (x - q.at[0]) / l; gy -= (y - q.at[1]) / l; }
    const l = Math.hypot(gx, gy) || 1, back = [(gx / l) * rx * 0.55, (gy / l) * ry * 0.5];
    if (!q.d) { const at = spot(back[0] * 0.5, back[1] * 0.5, 4); L.thing("waystone", at[0], at[1], { id: Z.id }); }
    else {
      const found = L.things.filter((t) => t.type === "chest" && new RegExp(`^${Z.id}-\\d+$`).test(t.id)).length;
      const at = boss ? spot(...{ labyrinth: [3, 3], court: [-8, 2], lair: [-6, -2], tomb: [7, -4] }[q.do] || [back[0], back[1]], 3) : spot(back[0], back[1], 3);
      L.thing("chest", at[0], at[1], { id: boss ? "boss-" + Z.id : `${Z.id}-${n}`, loot: { runes: boss ? [Z.runes[0]] : found < 2 ? [Z.runes[found + 1]] : [], gear: [boss ? Z.id : null], level, q: boss ? 3 : q.d >= 0.6 ? 2 : 1 } });
    }
    const crew = D.who.filter(([d]) => q.d >= d).pop()[1];
    if (boss) L.pack(Z.boss, [spot(0, 0, 3)]);
    // They stand in groups of two or three, so a place is a few fights and not one.
    const list = boss ? crew.slice(0, 2) : crew, groups = Math.ceil(list.length / 3), turn = rnd() * 6;
    list.forEach((c, k) => { const a = turn + ((k % groups) * 6.283) / groups, at = spot(Math.cos(a) * rx * 0.45, Math.sin(a) * ry * 0.4, 2.5); if (at) L.pack(c, [at], level); });
    if (q.maze) q.maze.forEach((at, k) => { if (free(...at)) L.pack(k % 3 ? "minotaur" : "priest", [at], level - 2); });
    const NAMES = { x0: q.at[0] - rx - 1, y0: q.at[1] - ry - 1, x1: q.at[0] + rx + 2, y1: q.at[1] + ry + 2 };
    L.places.push([q.n, NAMES.x0, NAMES.y0, NAMES.x1, NAMES.y1, boss]);
  }
  // Mountains rise in steps, further from where you walk.
  function heights(L) {
    const far = new Uint8Array(L.w * L.h).fill(99), line = [];
    L.kind.forEach((k, i) => { if (k !== ROCK) { far[i] = 0; line.push(i); } });
    for (let k = 0; k < line.length; k++) { const i = line[k], x = i % L.w, d = far[i] + 1; if (d > 7) break; for (const j of [x ? i - 1 : -1, x < L.w - 1 ? i + 1 : -1, i - L.w, i + L.w]) if (j >= 0 && j < far.length && far[j] > d) { far[j] = d; line.push(j); } }
    L.kind.forEach((k, i) => { if (k === ROCK) { const d = far[i] + (noise((i % L.w) / 4, Math.floor(i / L.w) / 4 + 50) - 0.5) * 2; if (d > 6) L.kind[i] = CROWN; else if (d > 3) L.kind[i] = PEAK; } });
  }
  function reach(L, x, y) {
    const seen = new Uint8Array(L.w * L.h), line = [y * L.w + x];
    seen[line[0]] = 1;
    for (let k = 0; k < line.length; k++) for (const j of [line[k] - 1, line[k] + 1, line[k] - L.w, line[k] + L.w]) if (!seen[j] && !L.kind[j]) { seen[j] = 1; line.push(j); }
    return seen;
  }
  Object.assign(W, { ZONES, power });
})(typeof window === "undefined" ? globalThis : window);
