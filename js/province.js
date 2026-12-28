// The province: its creatures, its zones, and the making of the land. Where everything lies is written
// in country.js (cities, roads, open country) and places.js (Lindenford, the domains of the creatures);
// small variations come from fixed random numbers, so the land is the same for everyone.
(function (root) {
  const Spell = root.Spell, W = Spell.World, { Land, MAPS, MONSTERS, curve, noise, hash, PLACES } = W;
  const { TREE, ROCK, WATER, WALL, PEAK, CROWN, PROP } = W.KIND, { GRASS, DIRT, SAND, MUD, ASH, MOOR, NEEDLES, MEADOW, RED, CAVE, WOOD, STAIRS } = W.GROUND;
  const { WIDE, HIGH, LANDS, DOMAINS, levelAt } = PLACES;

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

  // the open country: animals and outlaws
  add("wolf", "Wolf", 2, "wolf", 0.55, 0.65, { move: 0.98, swing: 1.3 }, { stab: 5, swing: 1 }, { pause: 60, sight: 9 });
  add("alpha", "Old wolf", 6, "alpha", 1.3, 0.95, { move: 1, swing: 1.25 }, { stab: 4, heavyStab: 2, swing: 1 }, { pause: 50, sight: 10, gear: 0.6 });
  add("boar", "Wild boar", 3, "boar", 0.85, 0.8, { move: 0.85, swing: 1.6, force: 1.5 }, { heavyStab: 4, stab: 2 }, { pause: 90, sight: 6 });
  add("bear", "Bear", 7, "bear", 1.7, 1.2, { move: 0.8, swing: 1.7, force: 1.6 }, { heavySwing: 4, swing: 2, side: 2 }, { pause: 80, sight: 7, gear: 0.4 });
  add("bandit", "Bandit", 3, "bandit", 0.8, 0.8, { move: 0.75, swing: 1.45 }, QUICK, { pause: 65 });
  add("bowman", "Bandit archer", 4, "bowman", 0.6, 0.6, { move: 0.7 }, QUICK, { shy: true, magic: 0.6, spell: [[1, 3, 1, 3]], every: 200, sight: 10 });
  add("chief", "Bandit chief", 8, "chief", 1.7, 1.05, { move: 0.75, swing: 1.45, force: 1.3 }, MIXED, { pause: 55, parry: 0.2, sight: 9, gear: 0.9, rune: 0.3 });
  add("crowlord", "The Crow Lord", 16, "crowlord", 3, 1.15, { move: 0.8, swing: 1.35, force: 1.2, frail: 0.35 }, { stab: 3, side: 3, heavyStab: 2 }, { boss: true, parry: 0.3, pause: 48, sight: 10 });
  add("dwarf", "Dwarf warrior", 18, "dwarf", 1.1, 0.95, { move: 0.58, swing: 1.6, force: 1.4, frail: 0.7 }, HARD, { pause: 75, parry: 0.1 });
  add("crossbow", "Dwarf crossbow", 19, "crossbow", 0.7, 0.6, { move: 0.58 }, QUICK, { shy: true, magic: 0.8, spell: [[1, 3, 1, 4]], every: 210, sight: 11 });
  add("runesmith", "Dwarf runesmith", 20, "runesmith", 0.85, 0.6, {}, QUICK, { shy: true, magic: 0.85, spell: [[1, 4, 1, 2], [2, 1, 1, 4]], every: 230, sight: 10 });
  add("forgeking", "The Forge King", 23, "forgeking", 2.8, 1.2, { move: 0.6, swing: 1.6, force: 1.7, frail: 0.25 }, HARD, { boss: true, pause: 55, magic: 0.7, spell: [[2, 1, 1, 2]], every: 330, sight: 10 });
  // who waits at the bottom of the dungeons
  add("barrowking", "The Barrow King", 14, "grave", 3, 1.1, { move: 0.68, swing: 1.4, force: 1.3, frail: 0.35 }, MIXED, { boss: true, parry: 0.25, pause: 50, sight: 10 });
  add("pitmaster", "Gorak the Pitmaster", 17, "warlord", 3.3, 1.2, { move: 0.62, swing: 1.6, force: 1.7, frail: 0.3 }, HARD, { boss: true, pause: 52, sight: 10 });
  add("gaoler", "The Black Gaoler", 18, "crowlord", 3, 1.15, { move: 0.75, swing: 1.45, force: 1.4, frail: 0.35 }, HARD, { boss: true, parry: 0.2, pause: 52, sight: 10 });
  add("broodmother", "The Broodmother", 20, "queen", 2.8, 1.1, { move: 0.75, swing: 1.4, frail: 0.33 }, { stab: 4, heavyStab: 3, spin: 2 }, { boss: true, pause: 48, magic: 0.8, spell: [[2, 1, 1, 3], [1, 2, 1, 3]], every: 240, sight: 10 });
  add("ironwarden", "The Iron Warden", 25, "forgeking", 2.9, 1.15, { move: 0.58, swing: 1.6, force: 1.7, frail: 0.24 }, HARD, { boss: true, pause: 55, magic: 0.8, spell: [[2, 1, 1, 4], [1, 4, 1, 4]], every: 300, sight: 10 });
  add("mossback", "Old Mossback", 26, "trollking", 2.6, 1.15, { move: 0.58, swing: 1.75, force: 1.8, frail: 0.24 }, HARD, { boss: true, regen: 0.02, pause: 60, sight: 10 });
  add("moonwarden", "The Moon Warden", 30, "elflord", 2.4, 1.05, { move: 0.85, swing: 1.2, frail: 0.33 }, { stab: 3, side: 3, heavyStab: 2 }, { boss: true, parry: 0.35, pause: 48, magic: 0.95, spell: [[1, 3, 1, 1], [2, 2, 1, 1]], every: 230, sight: 11 });
  add("whitebull", "The White Bull", 35, "asterion", 2.9, 1.25, { move: 0.88, swing: 1.55, force: 1.7, frail: 0.22 }, { heavyStab: 4, heavySwing: 3, spin: 2 }, { boss: true, pause: 48, sight: 11 });
  add("pitlord", "The Pit Lord", 40, "demon", 3.3, 1.2, { move: 0.7, swing: 1.55, force: 1.7, frail: 0.18 }, HARD, { boss: true, pause: 55, magic: 1, spell: [[2, 1, 1, 2], [1, 4, 1, 2]], every: 260, sight: 11 });

  // What hurts them less (a share) and more (below nothing): water, fire, grass, electric.
  const RES = {
    skeleton: [0.2, -0.2, 0.3, 0], guard: [0.2, -0.2, 0.3, 0], knight: [0.2, 0.2, 0.2, -0.3], ghoul: [0, -0.4, 0.2, 0], lich: [0, -0.3, 0.2, 0.4],
    orcguard: [0, 0, 0, -0.3], shaman: [-0.3, 0.4, 0, 0], warlord: [0, 0.2, 0, -0.3],
    spider: [0, -0.5, 0.4, 0], spitter: [0, -0.5, 0.4, 0], queen: [0, -0.4, 0.5, 0], troll: [0.4, -0.5, 0.2, 0], hag: [0.4, -0.3, 0.2, 0], trollking: [0.4, -0.4, 0.2, 0],
    elf: [0, 0, 0.4, 0], archer: [0, -0.3, 0.4, 0], elflord: [-0.2, 0, 0.4, 0.3], minotaur: [-0.4, 0.3, 0, 0], priest: [-0.4, 0.4, 0, 0], asterion: [-0.3, 0.3, 0, 0.2],
    bear: [0.1, -0.2, 0, 0], dwarf: [0, 0.3, 0, -0.2], crossbow: [0, 0.2, 0, -0.2], runesmith: [-0.2, 0.4, 0, 0.2], forgeking: [-0.3, 0.5, 0, -0.1],
    barrowking: [0.2, -0.2, 0.2, 0], pitmaster: [0, 0.2, 0, -0.3], broodmother: [0, -0.4, 0.5, 0], ironwarden: [-0.3, 0.3, 0, 0.3], mossback: [0.4, -0.4, 0.2, 0], moonwarden: [0.4, 0, 0.3, -0.2], whitebull: [-0.3, 0.3, 0, 0.2], pitlord: [-0.4, 0.7, 0, 0],
    imp: [-0.5, 0.6, 0, 0], demon: [-0.4, 0.6, 0, 0], dragon: [-0.3, 0.7, 0.2, 0],
  };
  for (const id in RES) MONSTERS[id].res = [0].concat(RES[id]);

  // Whose gear they carry (see RACES in items.js).
  const KIN = { moor: ["skeleton", "guard", "knight", "ghoul", "lich", "barrowking"], fields: ["orc", "brute", "orcguard", "shaman", "warlord", "pitmaster"], spider: ["spider", "spitter", "queen", "broodmother"], swamp: ["troll", "hag", "trollking", "mossback"], elf: ["elf", "archer", "elflord", "moonwarden"], desert: ["minotaur", "priest", "asterion", "whitebull"], ash: ["imp", "demon", "dragon", "pitlord"], dwarf: ["dwarf", "crossbow", "runesmith", "forgeking", "ironwarden"], crow: ["bandit", "bowman", "chief", "crowlord", "gaoler"] };
  for (const race in KIN) for (const id of KIN[race]) MONSTERS[id].race = race;

  // ---- zones ----
  // First the open country, then the domains. level: at the border and at the ruler's seat; runes: held
  // by the ruler, and in the first two chests before.
  const ZONES = LANDS.map((Z) => ({ id: Z.id, name: Z.name, ground: Z.ground, land: Z, level: Z.id === "heart" ? null : [levelAt(...Z.at), levelAt(...Z.at)] })).concat([
    { id: "moor", name: "The Pale Moor", people: "Land of the dead", ground: MOOR, boss: "lich", level: [6, 12], runes: [[0, 3], [3, 13], [2, 11]] },
    { id: "fields", name: "The Red Canyon", people: "Land of the orcs", ground: RED, boss: "warlord", level: [9, 15], runes: [[1, 4], [0, 12], [1, 13]] },
    { id: "crow", name: "Crowkeep Wood", people: "Land of the outlaws", ground: NEEDLES, boss: "crowlord", level: [11, 16], runes: [[2, 11], [0, 12], [1, 12]] },
    { id: "spider", name: "Hushwood", people: "Land of the spiders", ground: NEEDLES, boss: "queen", level: [13, 18], runes: [[2, 3], [1, 12], [3, 11]] },
    { id: "dwarf", name: "The Iron Peaks", people: "Land of the dwarves", ground: MOOR, boss: "forgeking", level: [17, 23], runes: [[1, 14], [3, 13], [0, 14]] },
    { id: "swamp", name: "Trollmire", people: "Land of the trolls", ground: MUD, boss: "trollking", level: [19, 24], runes: [[3, 3], [3, 12], [0, 14]] },
    { id: "elf", name: "Goldenwood", people: "Land of the elves", ground: MEADOW, boss: "elflord", level: [24, 28], runes: [[2, 4], [2, 14], [0, 11]] },
    { id: "desert", name: "The Sunken Sands", people: "Land of the minotaurs", ground: SAND, boss: "asterion", level: [28, 33], runes: [[0, 4], [2, 12], [1, 14]] },
    { id: "ash", name: "The Ashlands", people: "Land of the demons", ground: ASH, boss: "dragon", level: [33, 40], runes: [[2, 13], [3, 14], [0, 13]] },
  ]);
  for (const Z of ZONES) { const R = Z.land ? [Z.land] : DOMAINS[Z.id].rooms; Z.at = [0, 1].map((k) => R.reduce((n, q) => n + q.at[k], 0) / R.length); }
  const FIRST = LANDS.length; // zones from here on are domains
  for (const Z of ZONES) if (Z.boss) { const D = DOMAINS[Z.id]; Z.wild = [D.wild]; Z.camp = D.who[D.who.length - 1][1]; }

  // Which zone a tile belongs to, and how deep it lies in a domain. A domain reaches a bit beyond its
  // places and the ways between them; everything else is open country and goes with the nearest name.
  const AREAS = ZONES.map((Z) => {
    if (!Z.boss) return null;
    const D = DOMAINS[Z.id], spots = D.rooms.map((q) => [q.at[0], q.at[1], q.r[0], q.r[1]]);
    for (const [a, b, ...bends] of D.links) { const p = [D.rooms[a].at, ...bends, D.rooms[b].at]; for (let k = 1; k < p.length; k++) for (let t = 0.1; t < 1; t += 0.1) spots.push([p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t, 3, 3]); }
    const xs = spots.map((q) => q[0]), ys = spots.map((q) => q[1]);
    const box = [Math.min(...xs) - 48, Math.min(...ys) - 42, Math.max(...xs) + 48, Math.max(...ys) + 42].map((v) => Math.floor(v / 4) * 4);
    // how far it is to the nearest of them, measured every four tiles
    const w = (box[2] - box[0]) / 4 + 2, h = (box[3] - box[1]) / 4 + 2, far = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let near = 1e9; for (const [a, b, rx, ry] of spots) { const dx = Math.max(0, Math.abs(box[0] + i * 4 - a) - rx * 0.7), dy = Math.max(0, Math.abs(box[1] + j * 4 - b) - ry * 0.7), d = dx * dx + dy * dy; if (d < near) near = d; } far[j * w + i] = Math.sqrt(near); }
    return { box, w, far };
  });
  function zoneOf(x, y) {
    let z = -1, deep = 0, wave = null;
    for (let i = FIRST; i < ZONES.length; i++) {
      const { box, w, far } = AREAS[i];
      if (x < box[0] || y < box[1] || x >= box[2] || y >= box[3]) continue;
      const u = (x - box[0]) >> 2, v = (y - box[1]) >> 2, s = (x - box[0]) / 4 - u, r = (y - box[1]) / 4 - v, k = v * w + u;
      const near = (far[k] * (1 - s) + far[k + 1] * s) * (1 - r) + (far[k + w] * (1 - s) + far[k + w + 1] * s) * r;
      if (near > 27) continue;
      if (wave === null) wave = (noise(x / 15, y / 15 + 60) - 0.5) * 14 + (noise(x / 5 + 9, y / 5) - 0.5) * 5;
      const d = 17 + wave - near;
      if (d > deep) { deep = d; z = i; }
    }
    if (z >= 0) return [z, deep];
    const u = x + (noise(x / 24, y / 24 + 60) - 0.5) * 50, v = y + (noise(x / 24 + 90, y / 24) - 0.5) * 50;
    let best = 1e9;
    for (let i = 0; i < FIRST; i++) { const Q = LANDS[i], a = u - Q.at[0], b = v - Q.at[1], d = Math.sqrt(a * a + b * b) - Q.pull; if (d < best) { best = d; z = i; } }
    return [z, 0];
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

  // How often noise stays under a value, turned around: under which value it stays for a given share.
  const SHARES = (() => { const all = []; for (let k = 0; k < 4000; k++) { const x = (k % 80) * 1.7, y = Math.floor(k / 80) * 1.9; all.push(noise(x / 7 + 9, y / 7 + 200) * 0.7 + noise(x / 2.6, y / 2.6 + 240) * 0.3); } all.sort((a, b) => a - b); return (p) => all[Math.max(0, Math.min(3999, Math.floor(p * 4000)))]; })();
  const rough = (x, y, long, off) => noise(x / long + off, y / long + 200) * 0.7 + noise(x / (long * 0.37), y / (long * 0.37) + off) * 0.3;
  const HAMLETS = ["Barley End", "Three Oaks", "Pebblebrook", "Crook Hollow", "Withy Green", "Larkfield", "Hollin", "Ashby Cross", "Mossgate", "Fenwick", "Reedham", "Thistledown", "Applecot", "Stonecot", "Eastmere", "Cold Barrow", "Longacre", "Marlow", "Briar Hill", "Tanner's Rest", "Oxley", "Dunmere"];

  MAPS.world = function () {
    const L = new Land("world", "The Province", WIDE, HIGH, GRASS, 0), rnd = seeded(4711), side = [], { TOWN } = PLACES, vale = (x, y, w, h) => [x + PLACES.VALE[0], y + PLACES.VALE[1], w, h];
    L.zones = ZONES; L.zone = new Uint8Array(WIDE * HIGH); L.road = new Uint8Array(WIDE * HIGH); L.deep = new Uint8Array(WIDE * HIGH);
    // The open country has woods, crags and water in it; a domain is closed at first: rock, wood or water.
    const cut3 = LANDS.map((Q) => [Q.water, Q.rock, Q.trees].map((p) => Array.from({ length: 21 }, (_, k) => SHARES(Math.min(0.8, p * (0.35 + k * 0.065)))))); // by how wild a stretch is
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const i = y * WIDE + x, [z, deep] = zoneOf(x, y), Z = ZONES[z], edge = Math.min(x, y, WIDE - 1 - x, HIGH - 1 - y);
      L.zone[i] = z; L.deep[i] = Math.min(255, deep); L.ground[i] = Z.ground;
      if (edge < 12 && edge - noise(x / 11, y / 11) * 9 < 2) { L.kind[i] = WATER; continue; }
      if (z < FIRST) {
        const [wet, high, wood] = cut3[z], wild = Math.round(noise(x / 38 + 70, y / 38) * 20), n = noise(x / 40 + 5, y / 40 + 31);
        if (rough(x, y, 13, 400) < wet[Math.round(n * 20)] - 0.02) L.kind[i] = WATER;
        else if (rough(x, y, 9, 700) < high[20 - Math.round(n * 20)]) L.kind[i] = ROCK;
        else if (rough(x, y, 7, 9) < wood[wild]) L.kind[i] = TREE;
        continue;
      }
      const fill = DOMAINS[Z.id].fill;
      L.kind[i] = fill === ROCK && Z.id === "ash" && deep > 9 && noise(x / 7, y / 7 + 90) < 0.34 ? WATER : fill;
      if (fill === WATER && noise(x / 4 + 20, y / 4) < (deep < 7 ? 0.62 : 0.3)) L.kind[i] = TREE;
      if (Z.id === "moor" && deep < 6 && noise(x / 5, y / 5 + 12) < 0.5) L.kind[i] = TREE;
    }
    const marks = L.road; L.road = null; // roads look for dry ground: only rivers and lakes are crossed
    for (const [p, wide] of PLACES.ROADS) L.way(winding(p, 4), wide + 2.5, null, null);
    L.road = marks;
    for (const [x, y, rx, ry] of PLACES.LAKES) L.blob(x, y, rx, ry, WATER);
    const rivers = PLACES.RIVERS.map((pts) => winding(pts, 9));
    for (const line of rivers) for (let k = 1; k < line.length; k++) { const [a, b] = line[k - 1], [c, d] = line[k]; for (let t = 0; t < 1; t += 0.1) { const r = 2.2 + noise((a + b) / 15, 3) * 1.4; L.blob(a + (c - a) * t, b + (d - b) * t, r, r, WATER); } }

    // Then the places are opened and ways are cut between them.
    ZONES.forEach((Z) => { if (Z.boss) for (const q of DOMAINS[Z.id].rooms) L.blob(q.at[0], q.at[1], q.r[0], q.r[1], 0); });
    ZONES.forEach((Z, z) => { if (Z.boss) roam(L, DOMAINS[Z.id], z, rnd, side); });
    for (const p of PLACES.LOST) L.way(winding(p, 9), 1.1, null);
    for (const [p, wide, ground] of PLACES.ROADS) L.way(winding(p, 4), wide, ground);
    for (const line of rivers) for (let k = 6; k < line.length - 3; k += 7) { // footbridges between the big ones
      const [x, y] = line[k], [u, v] = line[k + 1], l = Math.hypot(u - x, v - y) || 1; let near = false;
      for (let j = -9; j < 10; j++) for (let i = -9; i < 10; i++) near = near || L.onRoad(Math.round(x + i), Math.round(y + j));
      if (!near && !ZONES[L.zone[Math.round(y) * WIDE + Math.round(x)]].boss) L.way([[x - ((v - y) / l) * 7, y + ((u - x) / l) * 7], [x + ((v - y) / l) * 7, y - ((u - x) / l) * 7]], 1.1, null);
    }
    ZONES.forEach((Z) => { if (Z.boss) { const D = DOMAINS[Z.id]; D.rooms.forEach((q) => (q.ways = [])); for (const [a, b, ...bends] of D.links) { const p = [D.rooms[a].at, ...bends, D.rooms[b].at]; L.way(winding(p, 6), Z.id === "spider" ? 1.4 : 1.9, D.path, Z.id === "ash" ? ASH : undefined); D.rooms[a].ways.push(p[1]); D.rooms[b].ways.push(p[p.length - 2]); } } });
    for (const [x, y, w, h] of PLACES.STEPS) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (L.road[j * WIDE + i] && !L.kind[j * WIDE + i]) L.ground[j * WIDE + i] = STAIRS; // steps up the steep parts
    ZONES.forEach((Z, z) => { if (Z.boss) wrinkle(L, DOMAINS[Z.id], z); });

    // Cities and towns. Nothing harms you there.
    const at = (x, y) => { L.ox = x; L.oy = y; }, home = (name, x0, y0, x1, y1, kind) => { L.safe.push([x0, y0, x1, y1]); L.places.push([name, x0, y0, x1, y1, false, kind]); };
    L.safe = [];
    at(TOWN.x, TOWN.y); PLACES.town(L); home("Lindenford", TOWN.x, TOWN.y, TOWN.x + TOWN.w, TOWN.y + TOWN.h, "city");
    at(...PLACES.VALE); PLACES.valley(L, rnd);
    for (const C of PLACES.CITIES) { at(C.x, C.y); C.build(L, rnd); home(C.n, C.x, C.y, C.x + C.w, C.y + C.h, "city"); }
    for (const T of PLACES.TOWNS) { at(...T.at); PLACES.smalltown(L, T, rnd); home(T.n, T.at[0] - 21, T.at[1] - 16, T.at[0] + 22, T.at[1] + 17, "town"); }
    ZONES.forEach((Z) => { if (Z.boss) DOMAINS[Z.id].rooms.forEach((q, n) => { at(...q.at); if (/smelter|barracks|khardum|forgehall/.test(q.do)) L.blob(0, 0, q.r[0], q.r[1], null, CAVE); PLACES.DO[q.do](L, q, rnd); settle(L, Z, q, n, rnd); }); });
    at(0, 0);
    for (const q of side) pocket(L, q, rnd);
    const can = countryside(L, seeded(90210), vale(138, 115, 132, 107));
    // Anyone or anything that can't be reached is left out, and hollows nobody can get to close up.
    for (let i = 0; i < can.length; i++) if (!can[i] && !L.kind[i]) { const Z = ZONES[L.zone[i]]; L.kind[i] = Z.boss && DOMAINS[Z.id].fill === ROCK ? ROCK : TREE; }
    L.things = L.things.filter((t) => { const i = Math.floor(t.y) * WIDE + Math.floor(t.x); if ([i - 1, i + 1, i - WIDE, i + WIDE].some((j) => can[j])) return true; L.kind[i] = TREE; return false; });
    L.spawns = L.spawns.filter((q) => can[Math.floor(q.y) * WIDE + Math.floor(q.x)] && !L.safe.some(([a, b, c, d]) => q.x > a - 3 && q.y > b - 3 && q.x < c + 3 && q.y < d + 3));
    heights(L);
    return L;
  };

  // Everything in the open country: what country.js lists for a stretch of land gets a spot of its own
  // there, away from roads, towns and each other, and a way in. Returns which tiles can be reached.
  function countryside(L, rnd, valley) {
    const { STAY } = PLACES, taken = L.safe.map(([a, b, c, d]) => [(a + c) / 2, (b + d) / 2, (c - a) / 2 + 5, (d - b) / 2 + 5]).concat([[valley[0] + valley[2] / 2, valley[1] + valley[3] / 2, valley[2] / 2, valley[3] / 2]]), sites = [], names = HAMLETS.slice();
    const fits = (x, y, rx, ry, z) => {
      if (x < rx + 6 || y < ry + 6 || x > WIDE - rx - 6 || y > HIGH - ry - 6 || taken.some(([a, b, c, d]) => Math.abs(x - a) < rx + c + 2 && Math.abs(y - b) < ry + d + 2)) return false;
      let wet = 0;
      for (let j = -ry - 1; j <= ry + 1; j++) for (let i = -rx - 1; i <= rx + 1; i++) { const k = (y + j) * WIDE + x + i; if (L.zone[k] >= FIRST || L.road[k]) return false; wet += L.kind[k] === WATER; }
      return L.zone[y * WIDE + x] === z && wet < rx * ry * 0.7;
    };
    // the big ones first, in turns over the lands
    const wish = LANDS.flatMap((Q, z) => Object.entries(Q.places).flatMap(([type, n]) => Array.from({ length: n }, (_, k) => [z, type, k]))).sort((a, b) => STAY[b[1]].r[0] - STAY[a[1]].r[0] || a[2] - b[2]);
    const boxes = LANDS.map(() => [WIDE, HIGH, 0, 0]);
    for (let y = 0; y < HIGH; y += 4) for (let x = 0; x < WIDE; x += 4) { const z = L.zone[y * WIDE + x], b = boxes[z]; if (b) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } }
    for (const [z, type, n] of wish) {
      const [rx, ry] = STAY[type].r, b = boxes[z];
      for (let k = 0; k < 140; k++) {
        const x = Math.round(b[0] + rnd() * (b[2] - b[0])), y = Math.round(b[1] + rnd() * (b[3] - b[1]));
        if (!fits(x, y, rx, ry, z)) continue;
        taken.push([x, y, rx, ry]); sites.push({ x, y, type, key: `${LANDS[z].id}-${type}-${n}`, rx, ry }); break;
      }
    }
    for (const q of sites) {
      const S = STAY[q.type]; L.ox = q.x; L.oy = q.y;
      L.blob(0, 0, q.rx, q.ry, 0);
      S.do(L, { r: S.r, key: q.key, level: levelAt(q.x, q.y), rnd });
      const name = q.type === "hamlet" && names.length ? names.shift() : S.name[0].toUpperCase() + S.name.slice(1);
      L.places.push([name, q.x - q.rx, q.y - q.ry, q.x + q.rx, q.y + q.ry, false, q.type]);
    }
    L.ox = L.oy = 0;
    // A path to every place that has people in it, and at least a way through the bushes to the others.
    let can = reach(L, Math.floor(W.DOOR[0]), Math.floor(W.DOOR[1]) + 1);
    const nearest = (x, y, ok, far) => { for (let r = 1; r < far; r++) for (let k = -r; k <= r; k++) for (const [u, v] of [[x + k, y - r], [x + k, y + r], [x - r, y + k], [x + r, y + k]]) if (u > 1 && v > 1 && u < WIDE - 2 && v < HIGH - 2 && ok(v * WIDE + u)) return [u, v]; return null; };
    const PEOPLE = /hamlet|farm|mill|vineyard|cutters|fishers|quarrylet/;
    const join = (from, to, wide, ground) => { L.way(winding([from, to], 5), wide, ground); };
    const stand = (q) => (L.kind[q.y * WIDE + q.x] === 0 ? [q.x, q.y] : nearest(q.x, q.y, (i) => L.kind[i] === 0, 9) || [q.x, q.y]);
    for (const q of sites) if (PEOPLE.test(q.type)) { const door = [q.x, q.y + q.ry - 1], way = nearest(q.x, q.y + q.ry, (i) => L.road[i] === 1 && L.zone[i] < FIRST, 60); if (way) trail(L, door, way, taken, q); }
    for (let round = 0; round < 3; round++) {
      can = reach(L, Math.floor(W.DOOR[0]), Math.floor(W.DOOR[1]) + 1);
      for (const q of sites) { const at = stand(q); if (can[at[1] * WIDE + at[0]]) continue; const to = nearest(at[0], at[1], (i) => can[i] === 1, 90); if (to) { join(at, to, 1.1, null); reach(L, at[0], at[1], can); } }
    }
    // Growth of the land itself, and what roams between the places.
    const free = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => L.kind[(y + b) * WIDE + x + a] === 0 && !L.road[(y + b) * WIDE + x + a]) && L.ground[y * WIDE + x] === LANDS[L.zone[y * WIDE + x]].ground;
    const ROAM = { heart: ["wolf", "boar", "skeleton"], wolfswood: ["wolf", "wolf", "bear"], shore: ["boar", "bandit", "skeleton"], downs: ["orc", "wolf", "orc"], march: ["wolf", "bandit", "boar"], fells: ["bear", "wolf", "bandit"], dale: ["bandit", "bear", "wolf"], pines: ["bandit", "wolf", "bowman"], meadows: ["boar", "bandit", "wolf"], ironmoor: ["ghoul", "guard", "wolf"], lakes: ["bear", "wolf", "bandit"], amber: ["bandit", "minotaur", "boar"], thornwild: ["spider", "wolf", "bear"], cinder: ["orcguard", "imp", "guard"] };
    const QUIET = /hamlet|farm|mill|vineyard|shrine|hermit|hunter|fishers|cutters/; // nothing roams between people's houses
    const crowd = new Set(L.spawns.map((s) => `${Math.floor(s.x / 13)},${Math.floor(s.y / 13)}`));
    for (let k = 0; k < 9000; k++) {
      const x = 4 + Math.floor(rnd() * (WIDE - 8)), y = 4 + Math.floor(rnd() * (HIGH - 8)), z = L.zone[y * WIDE + x];
      if (z >= FIRST || !can[y * WIDE + x] || !free(x, y) || L.safe.some(([a, b, c, d]) => x > a - 8 && y > b - 8 && x < c + 8 && y < d + 8)) continue;
      const cell = `${Math.floor(x / 13)},${Math.floor(y / 13)}`;
      if (k % 5 === 0) { if (crowd.has(cell) || sites.some((q) => QUIET.test(q.type) && Math.abs(x - q.x) < q.rx + 3 && Math.abs(y - q.y) < q.ry + 3)) continue; crowd.add(cell); const R = ROAM[LANDS[z].id], who = R[Math.floor(rnd() * 3)], level = levelAt(x, y); L.pack(who, [[x, y]], level); if (who === "wolf" && rnd() < 0.6 && free(x + 2, y)) L.pack(who, [[x + 2, y]], level); }
      else if (k % 5 < 4) { const G = LANDS[z].grows, t = G[Math.floor(rnd() * 4)]; if (t === "tree") L.set(x, y, TREE); else L.prop(t, x, y); }
    }
    return reach(L, Math.floor(W.DOOR[0]), Math.floor(W.DOOR[1]) + 1);
  }
  // A path that walks around lakes, houses and fields instead of through them.
  function trail(L, from, to) {
    const cost = (k) => (k === 0 ? 1 : k === TREE ? 1.6 : k === ROCK ? 5 : k === WATER ? 7 : 0), pad = 14, x0 = Math.max(2, Math.min(from[0], to[0]) - pad), y0 = Math.max(2, Math.min(from[1], to[1]) - pad), w = Math.min(WIDE - 2, Math.max(from[0], to[0]) + pad) - x0, h = Math.min(HIGH - 2, Math.max(from[1], to[1]) + pad) - y0;
    const far = new Float32Array(w * h).fill(1e9), back = new Int32Array(w * h).fill(-1), start = (from[1] - y0) * w + from[0] - x0, end = (to[1] - y0) * w + to[0] - x0, rows = [[start]];
    far[start] = 0;
    for (let d = 0; d < rows.length; d++) for (const i of rows[d] || []) {
      if (i === end) { d = rows.length; break; }
      if (Math.floor(far[i]) < d) continue;
      const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= w * h) continue; const c = cost(L.kind[(y0 + Math.floor(j / w)) * WIDE + x0 + (j % w)]); if (c && far[i] + c < far[j]) { far[j] = far[i] + c; back[j] = i; const s = Math.floor(far[j]); (rows[s] = rows[s] || []).push(j); } }
    }
    if (back[end] < 0) return;
    const line = []; for (let i = end; i >= 0; i = back[i]) line.push([x0 + (i % w) + 0.5, y0 + Math.floor(i / w) + 0.5]);
    L.way(line.filter((_, k) => k % 5 === 0 || k === line.length - 1), 0.95, DIRT);
  }

  // Opens the wild land around the places: hollows beside them and wider ground along the ways, but
  // never through to a place that has no way there. Places marked `shut` keep their walls.
  function roam(L, D, z, rnd, side) {
    const R = D.rooms, tied = R.map((_, i) => new Set([i])), SHUT = (q) => q.shut || q.d === 1;
    for (const [a, b] of D.links) { tied[a].add(b); tied[b].add(a); }
    const edge = (q, x, y) => Math.hypot((x - q.at[0]) / q.r[0], (y - q.at[1]) / q.r[1]) * Math.min(...q.r) - Math.min(...q.r);
    const may = (x, y, ok) => {
      if (x < 4 || y < 4 || x >= L.w - 4 || y >= L.h - 4 || L.zone[y * L.w + x] !== z || L.deep[y * L.w + x] < 7) return false;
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
    swamp: [[WATER, 9, 0.15], [TREE, 5, 0.08, 50]], dwarf: [[ROCK, 11, 0.09], [ROCK, 5, 0.04, 40], [TREE, 5, 0.04, 20]], crow: [[TREE, 7, 0.13], [ROCK, 9, 0.03, 30]], elf: [[TREE, 8, 0.1], [WATER, 15, 0.022, 70], [TREE, 4, 0.05, 30]], desert: [[ROCK, 13, 0.085], [ROCK, 6, 0.04, 40]], ash: [[ROCK, 11, 0.07], [WATER, 10, 0.055, 60]],
  };
  function wrinkle(L, D, z) {
    const Z = ZONES[z], [x0, y0, x1, y1] = AREAS[z].box.map(Math.floor);
    for (let y = Math.max(3, y0); y < Math.min(L.h - 3, y1); y++) for (let x = Math.max(3, x0); x < Math.min(L.w - 3, x1); x++) {
      const i = y * L.w + x;
      if (L.zone[i] !== z || L.kind[i]) continue;
      let clear = 0; for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) clear |= L.road[i + b * L.w + a];
      if (clear || D.rooms.some((q) => ((x - q.at[0]) / q.r[0]) ** 2 + ((y - q.at[1]) / q.r[1]) ** 2 < (q.shut || q.d === 1 ? 1.6 : 0.62))) continue;
      for (const [kind, long, thick, off] of WRINKLES[Z.id]) if (Math.abs(noise(x / long + (off || 0), y / long + z * 9) * 0.8 + noise(x / 4, y / 4 + 77) * 0.2 - 0.5) < thick) { L.kind[i] = kind; break; }
    }
  }
  // What a hollow beside a place holds: growth, and now and then a loner or something left behind.
  const GROWS = { moor: ["rock", "tree", "menhir", "tree"], fields: ["rock", "rock", "skulls", "spike"], spider: ["tree", "stump", "cocoon", "tree"], swamp: ["reeds", "tree", "stump", "reeds"], dwarf: ["rock", "rock", "menhir", "tree"], crow: ["tree", "stump", "logs", "tree"], elf: ["tree", "bloom", "bloom", "tree"], desert: ["rock", "tree", "rock", "column"], ash: ["spike", "tree", "rock", "spike"] };
  function pocket(L, p, rnd) {
    const Z = ZONES[p.z], level = Math.round(Z.level[0] + (Z.level[1] - Z.level[0]) * p.q.d), free = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => L.get(x + a, y + b) === 0 && !L.onRoad(x + a, y + b)) && !PLACES.DOMAINS[Z.id].rooms.some((q) => (q.shut || q.d === 1) && ((x - q.at[0]) / q.r[0]) ** 2 + ((y - q.at[1]) / q.r[1]) ** 2 < 1.9);
    const spot = () => { for (let k = 0; k < 40; k++) { const x = Math.round(p.x + (rnd() * 2 - 1) * p.r * 1.3), y = Math.round(p.y + (rnd() * 2 - 1) * p.r); if (free(x, y)) return [x, y]; } return null; };
    for (let k = 0; k < p.r * 0.8; k++) { const at = spot(), t = GROWS[Z.id][Math.floor(rnd() * 4)]; if (at) t === "tree" ? L.set(at[0], at[1], TREE) : L.prop(t, at[0], at[1]); }
    const far = L.spawns.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > 11), at = spot(), luck = rnd();
    if (at && far && luck < 0.4) L.pack(PLACES.DOMAINS[Z.id].wild, [at], level);
    else if (at && luck > 0.86) L.thing("chest", at[0], at[1], { id: `${Z.id}-side-${p.x}-${p.y}`, loot: { runes: [], gear: [null], level, q: 1, race: Z.id } });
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
    if (!q.d) { const at = spot(back[0] * 0.5, back[1] * 0.5, 4); L.thing("waystone", at[0], at[1], { id: Z.id, name: Z.name }); }
    else {
      const found = L.things.filter((t) => t.type === "chest" && new RegExp(`^${Z.id}-\\d+$`).test(t.id)).length;
      const at = boss ? spot(...{ labyrinth: [3, 3], court: [-8, 2], lair: [-6, -2], tomb: [7, -4], crowkeep: [-3, 2], forgehall: [6, 2] }[q.do] || [back[0], back[1]], 3) : spot(back[0], back[1], 3);
      L.thing("chest", at[0], at[1], { id: boss ? "boss-" + Z.id : `${Z.id}-${n}`, loot: { runes: boss ? [Z.runes[0]] : found < 2 ? [Z.runes[found + 1]] : [], gear: [boss ? Z.id : null], level, q: boss ? 3 : q.d >= 0.6 ? 2 : 1, race: Z.id } });
    }
    const crew = D.who.filter(([d]) => q.d >= d).pop()[1];
    if (boss) L.pack(Z.boss, [spot(0, 0, 3)]);
    // They stand in groups of two or three, so a place is a few fights and not one.
    const list = boss ? crew.slice(0, 2) : crew, groups = Math.ceil(list.length / 3), turn = rnd() * 6;
    list.forEach((c, k) => { const a = turn + ((k % groups) * 6.283) / groups, at = spot(Math.cos(a) * rx * 0.45, Math.sin(a) * ry * 0.4, 2.5); if (at) L.pack(c, [at], level); });
    if (q.maze) q.maze.forEach((at, k) => { if (free(...at)) L.pack(k % 3 ? "minotaur" : "priest", [at], level - 2); });
    if (PLACES.STAIRSDOWN[Z.id] === n) L.stairs(Z.id, spot);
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
  function reach(L, x, y, seen) {
    seen = seen || new Uint8Array(L.w * L.h); const line = [y * L.w + x];
    seen[line[0]] = 1;
    for (let k = 0; k < line.length; k++) for (const j of [line[k] - 1, line[k] + 1, line[k] - L.w, line[k] + L.w]) if (!seen[j] && !L.kind[j]) { seen[j] = 1; line.push(j); }
    return seen;
  }
  Object.assign(W, { ZONES, power, seeded, reach });
})(typeof window === "undefined" ? globalThis : window);
