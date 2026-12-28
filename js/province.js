// The province: a land of zones, each held by its own creatures. All of it is made from the tables
// below by fixed random numbers, so it is the same for everyone and nothing is placed by hand.
(function (root) {
  const Spell = root.Spell, W = Spell.World, { Land, MAPS, MONSTERS, HX, HY, curve, noise, hash } = W;
  const { TREE, ROCK, FENCE, WATER, PROP, RUIN } = W.KIND, { GRASS, DIRT, COBBLE, WOOD, SAND, MUD, ASH, MOOR, NEEDLES, MEADOW } = W.GROUND;
  const WIDE = 400, HIGH = 320;

  // ---- creatures ----
  // How strong an adventurer of a level is, about; monsters are measured against it.
  const power = (level) => curve((3 * (level - 1) + 5 * (1 + 0.35 * level)) / 2);
  // tough, might and magic: 1 is an even match for that level.
  function add(id, name, level, look, tough, might, kit, plans, more) {
    const P = power(level), o = more || {};
    MONSTERS[id] = Object.assign({
      name, level, look, xp: Math.round((8 + level * 5) * (o.boss ? 6 : 1)), plans, pause: 75, sight: 8, gear: o.boss ? 1 : 0.24, rune: o.boss ? 0.5 : 0.07,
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
  // at: about where the middle lies; wood: how much grows there; wild: who roams alone;
  // camp: who lives in its camps; sites: how many; build: what a camp looks like; rune: held by the boss.
  const ZONES = [
    { id: "heart", name: "The Wilds", at: [198, 160], ground: GRASS, wood: 0.47, wild: ["skeleton"], level: null },
    { id: "moor", name: "The Pale Moor", at: [78, 128], ground: MOOR, wood: 0.34, wild: ["ghoul", "skeleton"], camp: ["ghoul", "ghoul", "guard", "ghoul"], boss: "lich", sites: 5, build: "graves", site: "Barrow", level: [6, 12], rune: [0, 3] },
    { id: "fields", name: "The Red Fields", at: [84, 240], ground: GRASS, wood: 0.27, wild: ["orc"], camp: ["orcguard", "orc", "orcguard", "shaman", "orc"], boss: "warlord", sites: 5, build: "stronghold", site: "Orc stronghold", level: [9, 15], rune: [1, 4] },
    { id: "spider", name: "Hushwood", at: [208, 56], ground: NEEDLES, wood: 0.53, wild: ["spider"], camp: ["spider", "spider", "spitter", "spider"], boss: "queen", sites: 5, build: "nest", site: "Spider nest", level: [13, 18], rune: [2, 3] },
    { id: "swamp", name: "Trollmire", at: [322, 205], ground: MUD, wood: 0.4, wild: ["troll"], camp: ["troll", "hag", "troll"], boss: "trollking", sites: 5, build: "trolls", site: "Troll camp", level: [19, 24], rune: [3, 3] },
    { id: "elf", name: "Goldenwood", at: [326, 78], ground: MEADOW, wood: 0.48, wild: ["elf"], camp: ["elf", "archer", "elf", "archer"], boss: "elflord", sites: 5, build: "outpost", site: "Elven outpost", level: [24, 28], rune: [2, 4] },
    { id: "desert", name: "The Sunken Sands", at: [232, 272], ground: SAND, wood: 0.24, wild: ["minotaur"], camp: ["minotaur", "priest", "minotaur", "minotaur"], boss: "asterion", sites: 4, build: "temple", site: "Minotaur temple", level: [28, 33], rune: [0, 4] },
    { id: "ash", name: "The Ashlands", at: [62, 40], ground: ASH, wood: 0.3, wild: ["imp"], camp: ["demon", "imp", "imp", "demon"], boss: "dragon", sites: 4, build: "pit", site: "Demon pit", level: [33, 40], rune: null },
  ];

  const river = (y) => 133 + 9 * Math.sin(y / 31) + (noise(y / 9, 7) - 0.5) * 6;
  // Which zone a tile belongs to: the nearest middle, with borders that wander.
  function zoneOf(x, y) {
    const u = x + (noise(x / 22, y / 22 + 60) - 0.5) * 46, v = y + (noise(x / 22 + 90, y / 22) - 0.5) * 46;
    if (x > HX - 2 && x < HX + 98 && y > HY - 2 && y < HY + 66) return 0;
    let best = 1e9, at = 0;
    ZONES.forEach((Z, i) => { const d = Math.hypot(u - Z.at[0], v - Z.at[1]) - (i ? 0 : 4); if (d < best) { best = d; at = i; } });
    return at;
  }

  // ---- camps ---- (drawn around 0, 0; gates are the directions roads come from)
  function ring(L, r, kind, gates, squash) {
    const n = Math.ceil(r * 9);
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; if (!gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 2.1 / r)) L.set(Math.floor(Math.cos(a) * r), Math.floor(Math.sin(a) * r * (squash || 1)), kind); }
  }
  const BUILD = {
    graves(L, g, big) { L.blob(0, 0, 11, 9, 0); ring(L, 10, RUIN, g.concat([0.9, 2.5, 4.2]), 0.8); for (const [x, y] of [[-5, -3], [-2, -5], [3, -4], [6, 0], [-6, 2], [4, 4], [-3, 4]]) L.prop("grave", x, y); if (big) L.prop("candles", 0, -3); },
    stronghold(L, g, big) { L.blob(0, 0, big ? 15 : 13, big ? 14 : 12, 0); ring(L, big ? 13 : 11, FENCE, g, 0.9); for (const [x, y] of [[-6, -5], [5, -6], [-5, 6]]) { L.rect(x - 1, y - 1, 3, 2, PROP); L.prop("tent", x, y); } L.prop("fire", 0, 0); L.prop("crate", 7, 3); L.prop("barrel", 7, 4); L.prop("totem", -8, 0); },
    nest(L, g, big) { L.blob(0, 0, 10, 9, 0); for (const [x, y] of [[-6, -4], [5, -5], [7, 2], [-7, 3], [-1, 6]]) L.prop("cocoon", x, y); for (const [x, y] of [[-3, -3], [3, 1], [-2, 3], [0, -6], [5, 5]]) L.props.push({ type: "web", x: L.ox + x + 0.5, y: L.oy + y + 0.5 }); },
    trolls(L, g, big) { L.blob(0, 0, 11, 9, 0, DIRT); L.prop("fire", 0, 0); for (const [x, y] of [[-6, -4], [6, -4]]) { L.rect(x - 1, y - 1, 3, 2, PROP); L.prop("hut", x, y); } for (const [x, y] of [[4, 3], [-3, 4], [-7, 2]]) L.props.push({ type: "bones", x: L.ox + x + 0.5, y: L.oy + y + 0.5 }); L.prop("totem", 7, 2); },
    outpost(L, g, big) { L.blob(0, 0, 13, 11, 0); L.house(-9, -8, 5, 4, "leaf"); L.house(4, -8, 5, 4, "leaf"); if (big) L.house(-3, -10, 6, 4, "leaf"); L.prop("lantern", -3, 0); L.prop("lantern", 3, 0); L.prop("lantern", 0, 6); },
    temple(L, g, big) {
      const w = big ? 13 : 11, h = big ? 10 : 8; L.rect(-w - 1, -h - 1, w * 2 + 3, h * 2 + 3, 0); L.rect(-w, -h, w * 2 + 1, h * 2 + 1, RUIN, COBBLE); L.rect(-w + 1, -h + 1, w * 2 - 1, h * 2 - 1, 0, COBBLE);
      for (const a of g) for (let t = 0; t < 26; t++) for (const o of [-1, 0, 1]) { const x = Math.round(Math.cos(a) * t - Math.sin(a) * o), y = Math.round(Math.sin(a) * t + Math.cos(a) * o); if (Math.abs(x) <= w && Math.abs(y) <= h) L.set(x, y, 0); }
      for (const x of [-7, -3, 3, 7]) for (const y of [-4, 4]) L.prop("column", x, y);
      if (big) L.prop("idol", 0, -7);
    },
    pit(L, g, big) { L.blob(0, 0, big ? 16 : 12, big ? 13 : 10, 0); for (const [x, y] of [[-7, -5], [7, 5], [6, -6]]) L.blob(x, y, 2.4, 1.8, WATER); for (const [x, y] of [[-4, 5], [3, -4], [-8, 1]]) L.prop("spike", x, y); if (big) for (const [x, y] of [[-3, -6], [5, 1], [2, 6]]) L.props.push({ type: "bones", x: L.ox + x + 0.5, y: L.oy + y + 0.5 }); },
  };

  function seeded(n) { return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646; }

  // Picks the places for camps in every zone, nearest to the town first; the last one is the boss's.
  function sites(rnd) {
    const all = [];
    ZONES.forEach((Z, z) => {
      if (!Z.sites) return;
      const mine = [];
      for (let far = 40; mine.length < Z.sites && far > 20; far -= 4) for (let k = 0; k < 500 && mine.length < Z.sites; k++) {
        const x = Math.floor(28 + rnd() * (WIDE - 56)), y = Math.floor(26 + rnd() * (HIGH - 52));
        if (Math.abs(x - river(y)) < 22 || (x > HX - 18 && x < HX + 114 && y > HY - 16 && y < HY + 80)) continue;
        if (![[0, 0], [12, 0], [-12, 0], [0, 10], [0, -10]].every(([a, b]) => zoneOf(x + a, y + b) === z)) continue;
        if (all.concat(mine).some((q) => Math.hypot(q.x - x, q.y - y) < far)) continue;
        mine.push({ x, y, z, gates: [] });
      }
      mine.sort((a, b) => Math.hypot(a.x - 200, a.y - 160) - Math.hypot(b.x - 200, b.y - 160));
      mine.forEach((q, i) => { q.n = i; q.boss = i === mine.length - 1; });
      all.push(...mine);
    });
    return all;
  }

  // Roads join every camp to the nearest place already on a road, around the walls of the old corner.
  const HUBS = [[58, 35], [20, 14], [3, 53], [95, 44], [95, 12]].map(([x, y]) => ({ x: x + HX, y: y + HY, gates: [] }));
  const SHUT = [[2, 19, 36, 49], [70, 17, 98, 42], [42, 1, 71, 21], [54, 47, 95, 66]].map(([a, b, c, d]) => [a + HX, b + HY, c + HX, d + HY]);
  function crosses(p, q) { for (let k = 0; k <= 60; k++) { const x = p.x + ((q.x - p.x) * k) / 60, y = p.y + ((q.y - p.y) * k) / 60; if (SHUT.some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3])) return true; } return false; }
  // The first camp of these zones has its own road from the old corner, so nobody has to cross a harder zone first.
  const DIRECT = { moor: 2, spider: 4 };
  function roads(L, all) {
    const on = HUBS.slice(), left = all.slice(), first = Object.entries(DIRECT).map(([id, hub]) => [HUBS[hub], all.find((q) => ZONES[q.z].id === id)]);
    while (left.length) {
      let best = 1e9, pair = first.shift();
      if (pair) best = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y);
      else for (const q of left) for (const p of on) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < best && !crosses(p, q)) { best = d; pair = [p, q]; } }
      if (!pair) throw Error("a camp has no road");
      const [p, q] = pair, n = Math.max(3, Math.round(best / 9)), line = [];
      for (let k = 0; k <= n; k++) { const t = k / n, bend = Math.sin(Math.PI * t) * (noise(k * 0.8 + p.x, q.y) - 0.5) * 9; line.push([p.x + (q.x - p.x) * t - ((q.y - p.y) / best) * bend, p.y + (q.y - p.y) * t + ((q.x - p.x) / best) * bend]); }
      L.way(line, 1.35, DIRT);
      const a = line[1], b = line[n - 1];
      p.gates.push(Math.atan2(a[1] - p.y, a[0] - p.x)); q.gates.push(Math.atan2(b[1] - q.y, b[0] - q.x));
      q.road = b;
      on.push(q); left.splice(left.indexOf(q), 1);
    }
  }

  MAPS.world = function () {
    const L = new Land("world", "The Wilds", WIDE, HIGH, GRASS, 0), rnd = seeded(4711), heart = MAPS.heart;
    L.zones = ZONES; L.zone = new Uint8Array(WIDE * HIGH);
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const i = y * WIDE + x, z = zoneOf(x, y), Z = ZONES[z], n = noise((x - HX) / 6 + 9, (y - HY) / 6 + 200) * 0.7 + noise((x - HX) / 2.5, (y - HY) / 2.5 + 240) * 0.3;
      const shore = Math.min(x, y, WIDE - 1 - x, HIGH - 1 - y) - noise(x / 11, y / 11) * 13;
      L.zone[i] = z; L.ground[i] = Z.ground;
      if (shore < 3 || Math.abs(x - river(y)) < 3) L.kind[i] = WATER;
      else if (n < Z.wood || hash(x * 7, y * 3) < 0.03) L.kind[i] = n < Z.wood - 0.06 || n >= Z.wood ? TREE : hash(x, y) < 0.75 ? TREE : 0;
      const m = noise(x / 9 + 30, y / 9 + 11);
      if (L.kind[i] !== WATER && ((Z.id === "swamp" && m < 0.27) || (Z.id === "ash" && m < 0.18))) L.kind[i] = WATER;
      if (L.kind[i] !== WATER && ((Z.id === "ash" && m > 0.72) || (Z.id === "desert" && m > 0.8))) L.kind[i] = ROCK;
      // clearings, so that forests stay walkable
      if (L.kind[i] === TREE && noise(x / 7 + 70, y / 7 + 20) > 0.56) L.kind[i] = 0;
    }
    const all = sites(rnd);
    // hubs lead to the old crossroads
    L.ox = HX; L.oy = HY;
    L.way([[58, 35], [52, 43], [46, 54], [3, 53]], 1.4, DIRT); L.way([[62, 43], [78, 44], [95, 44]], 1.4, DIRT); L.way([[18, 24], [20, 14]], 1, DIRT); L.way([[56, 24], [72, 20], [95, 12]], 1.2, DIRT);
    L.ox = L.oy = 0;
    roads(L, all);
    L.ox = HX; L.oy = HY; heart(L); L.ox = L.oy = 0;
    const used = {};
    for (const q of all) {
      const Z = ZONES[q.z], id = `${Z.id}-${q.n}`, lead = q.gates[0], M = MONSTERS;
      L.ox = q.x; L.oy = q.y;
      BUILD[Z.build](L, q.gates, q.boss);
      const crew = q.boss ? [Z.camp[0], Z.camp[1]] : Z.camp.slice(0, 3 + ((q.n + q.z) % (Z.camp.length - 1))), spots = [];
      const free = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => L.get(x + a, y + b) === 0) && !spots.some(([a, b]) => Math.hypot(a - x, b - y) < 3);
      const spot = (r0, r1) => { for (let k = 0; k < 400; k++) { const a = rnd() * 6.283, r = r0 + rnd() * (r1 - r0), x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r * 0.8); if (free(x, y)) { spots.push([x, y]); return [x, y]; } } return [0, 1]; };
      const far = [Math.round(-Math.cos(lead) * 6), Math.round(-Math.sin(lead) * 5)]; // the chest lies at the back
      let box = null;
      for (let r = 0; r < 6 && !box; r++) for (let j = -r; j <= r && !box; j++) for (let i = -r; i <= r && !box; i++) if (free(far[0] + i, far[1] + j)) box = [far[0] + i, far[1] + j];
      box = box || spot(3, 7); spots.push(box);
      L.thing("chest", box[0], box[1], { id: q.boss ? "boss-" + Z.id : id, loot: { runes: q.boss && Z.rune ? [Z.rune] : [], gear: [q.boss ? Z.id : null], level: q.boss ? Z.level[1] : Z.level[0] + q.n, q: q.boss ? 3 : 1 } });
      if (q.boss) L.pack(Z.boss, [spot(1, 5)]);
      for (const c of crew) L.pack(c, [spot(2, 7)]);
      L.ox = L.oy = 0;
      L.places.push([q.boss ? { graves: "The Lich's barrow", stronghold: "The Warlord's hold", nest: "The Queen's nest", trolls: "The Troll king's hall", outpost: "The Golden court", temple: "Asterion's temple", pit: "The Dragon's lair" }[Z.build] : Z.site, q.x - 13, q.y - 11, q.x + 14, q.y + 12, q.boss]);
      if (!used[Z.id]) { // the first camp of a zone has a waystone a little way down the road
        used[Z.id] = true;
        let at = null;
        for (let d = 17; d < 30 && !at; d++) for (const o of [2.4, -2.4, 3.4, -3.4]) { const x = Math.round(q.x + Math.cos(lead) * d - Math.sin(lead) * o), y = Math.round(q.y + Math.sin(lead) * d + Math.cos(lead) * o); if (!at && L.get(x, y) !== WATER && x > 6 && y > 6) at = [x, y]; }
        const [x, y] = at; L.way([[x + 0.5, y + 1.5], [q.x + Math.cos(lead) * 20, q.y + Math.sin(lead) * 20]], 1.6); L.rect(x - 1, y - 1, 3, 4, 0);
        L.thing("waystone", x, y, { id: Z.id });
      }
    }
    // Loners between the camps: few, and never close together.
    const lone = L.spawns.map((q) => q), can = reach(L, HX + 58, HY + 35);
    for (let k = 0; k < 2600; k++) {
      const x = Math.floor(10 + rnd() * (WIDE - 20)), y = Math.floor(10 + rnd() * (HIGH - 20)), z = L.zone[y * WIDE + x], Z = ZONES[z];
      if (!can[y * WIDE + x] || (!z && x > HX && x < HX + 96 && y > HY && y < HY + 64) || lone.some((q) => Math.hypot(q.x - x, q.y - y) < 27)) continue;
      const type = Z.wild[Math.floor(rnd() * Z.wild.length)];
      L.pack(type, rnd() < 0.25 && can[y * WIDE + x + 1] ? [[x, y], [x + 1, y]] : [[x, y]]);
      lone.push({ x, y });
    }
    // Whatever the roads could not reach after all is left out.
    L.spawns = L.spawns.filter((q) => can[Math.floor(q.y) * WIDE + Math.floor(q.x)]);
    return L;
  };
  function reach(L, x, y) {
    const seen = new Uint8Array(L.w * L.h), line = [y * L.w + x];
    seen[line[0]] = 1;
    for (let k = 0; k < line.length; k++) for (const j of [line[k] - 1, line[k] + 1, line[k] - L.w, line[k] + L.w]) if (!seen[j] && !L.kind[j]) { seen[j] = 1; line.push(j); }
    return seen;
  }
  Object.assign(W, { ZONES, power });
})(typeof window === "undefined" ? globalThis : window);
