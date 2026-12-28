// The dungeons: under every domain lies a deeper place with a ruler of its own. Each is a map apart,
// with the stairs down in one of the places of the domain (STAIRSDOWN in country.js).
// A row in DELVES is a dungeon; delve() lays out its rooms, the same every time.
(function (root) {
  const Spell = root.Spell, W = Spell.World, { Land, MAPS, ZONES, seeded, reach } = W, { DOMAINS, strew } = W.PLACES;
  const { TREE, ROCK, WATER, WALL, PROP } = W.KIND, { CAVE, COBBLE, WOOD, MUD, ASH, SAND, NEEDLES, MEADOW, DIRT } = W.GROUND;

  // style: caves (round), halls (straight, built) or maze; who: groups you meet, from the stairs down;
  // floor and look: what it is made of; goods: what stands about.
  const DELVES = {
    moor: { name: "The Bone Crypts", boss: "barrowking", level: [12, 14], style: "halls", floor: COBBLE, goods: ["coffin", "coffin", "candles", "statue", "grave"], floorGoods: ["bones"], who: [["skeleton", "ghoul", "skeleton"], ["guard", "ghoul", "ghoul"], ["guard", "guard", "ghoul", "guard"]], seat: "altar", seed: 101 },
    fields: { name: "The Drum Pits", boss: "pitmaster", level: [14, 17], style: "caves", floor: CAVE, goods: ["cage", "skulls", "spike", "rack", "crate", "barrel"], floorGoods: ["bones", "furs"], who: [["orc", "orcguard", "orc"], ["orcguard", "shaman", "orcguard"], ["orcguard", "brute", "shaman"]], seat: "throne", seed: 203 },
    crow: { name: "The Crowkeep Cells", boss: "gaoler", level: [15, 18], style: "halls", floor: COBBLE, goods: ["cage", "barrel", "crate", "rack", "cage"], floorGoods: ["bones"], who: [["bandit", "bandit", "bowman"], ["bandit", "chief", "bowman"], ["chief", "bandit", "bowman", "bandit"]], seat: "throne", seed: 307 },
    spider: { name: "The Silk Cellars", boss: "broodmother", level: [17, 20], style: "caves", floor: CAVE, goods: ["cocoon", "cocoon", "eggs", "mushroomy", "stump"], floorGoods: ["web", "web", "bones"], who: [["spider", "spider", "spider"], ["spider", "spitter", "spider"], ["spitter", "spider", "spider", "spitter"]], seat: "eggs", seed: 401 },
    dwarf: { name: "The Deep Forge", boss: "ironwarden", level: [22, 25], style: "halls", floor: COBBLE, goods: ["furnace", "anvil", "crate", "pillar", "rack", "cart"], floorGoods: ["bones"], glow: true, pools: 2, who: [["dwarf", "crossbow", "dwarf"], ["dwarf", "runesmith", "dwarf"], ["dwarf", "crossbow", "runesmith", "dwarf"]], seat: "throne", seed: 503 },
    swamp: { name: "The Drowned Halls", boss: "mossback", level: [23, 26], style: "caves", floor: CAVE, goods: ["mushroomy", "reeds", "reeds", "cauldron", "rock"], floorGoods: ["bones", "mushrooms"], pools: 3, who: [["troll", "troll"], ["troll", "hag", "troll"], ["troll", "hag", "troll", "hag"]], seat: "totem", seed: 601 },
    elf: { name: "The Moonvault", boss: "moonwarden", level: [27, 30], style: "halls", floor: COBBLE, goods: ["marble", "lantern", "statue", "bloom", "marble"], floorGoods: ["mushrooms"], pools: 2, who: [["elf", "archer", "elf"], ["elf", "elf", "archer"], ["elf", "archer", "elf", "archer"]], seat: "statue", seed: 701 },
    desert: { name: "The Undermaze", boss: "whitebull", level: [32, 35], style: "maze", floor: COBBLE, goods: ["column", "idol", "column", "candles"], floorGoods: ["bones"], who: [["minotaur", "minotaur"], ["minotaur", "priest"], ["minotaur", "priest", "minotaur"]], seat: "idol", seed: 809 },
    ash: { name: "The Burning Deep", boss: "pitlord", level: [37, 40], style: "caves", floor: CAVE, goods: ["spike", "spike", "skulls", "cage"], floorGoods: ["bones"], glow: true, pools: 3, who: [["imp", "demon", "imp"], ["demon", "imp", "demon"], ["demon", "demon", "imp", "imp"]], seat: "throne", seed: 907 },
  };
  const NX = 5, NY = 4, SX = 18, SY = 17, WIDE = NX * SX + 6, HIGH = NY * SY + 8;

  function delve(id) {
    const D = DELVES[id], L = new Land("d-" + id, D.name, WIDE, HIGH, D.floor, ROCK), rnd = seeded(D.seed * 7919), built = D.style !== "caves", pick = (l) => l[Math.floor(rnd() * l.length)];
    L.dark = true; L.look = id;
    // A tree of rooms that starts at the stairs, with a few ways around.
    const cells = [], key = (x, y) => y * NX + x, start = key(0, NY - 1), tie = new Map([[start, []]]), links = [], line = [start], far = new Map([[start, 0]]);
    while (line.length) {
      const c = line[line.length - 1], x = c % NX, y = Math.floor(c / NX), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < NX && b < NY && !tie.has(key(a, b)));
      if (!next.length || tie.size >= 16) { line.pop(); continue; }
      const [a, b] = pick(next), n = key(a, b); tie.set(n, [c]); tie.get(c).push(n); links.push([c, n]); far.set(n, far.get(c) + 1); line.push(n);
      if (rnd() < 0.3) line.splice(0, 0, line.pop());
    }
    const deepest = [...far].filter(([c]) => tie.get(c).length === 1 && c !== start).sort((p, q) => q[1] - p[1])[0][0];
    for (const c of tie.keys()) for (const n of [c + 1, c + NX]) if (tie.has(n) && !(n === c + 1 && n % NX === 0) && !tie.get(c).includes(n) && c !== deepest && n !== deepest && rnd() < (D.style === "maze" ? 0.6 : 0.22)) { links.push([c, n]); tie.get(c).push(n); tie.get(n).push(c); }
    const most = far.get(deepest);
    for (const c of tie.keys()) {
      const x = c % NX, y = Math.floor(c / NX), boss = c === deepest, first = c === start;
      cells[c] = { c, boss, first, at: [12 + x * SX + (first ? 0 : Math.round((rnd() - 0.5) * 3)), 12 + y * SY + (first ? 0 : Math.round((rnd() - 0.5) * 3))], r: boss ? [7, 6] : first ? [6, 4] : D.style === "maze" ? [4 + Math.floor(rnd() * 2), 4] : [5 + Math.floor(rnd() * 3), 4 + Math.floor(rnd() * 2)], d: Math.min(1, far.get(c) / most) };
    }
    const wide = D.style === "maze" ? 1.1 : built ? 1.5 : 1.6;
    for (const [a, b] of links) { // ways: square corners between built rooms, winding ones in caves
      const p = cells[a].at, q = cells[b].at, mid = Math.abs(p[0] - q[0]) > Math.abs(p[1] - q[1]) ? [[(p[0] + q[0]) / 2, p[1]], [(p[0] + q[0]) / 2, q[1]]] : [[p[0], (p[1] + q[1]) / 2], [q[0], (p[1] + q[1]) / 2]];
      L.way([p, ...(built ? mid : [[mid[0][0] + (rnd() - 0.5) * 6, mid[0][1] + (rnd() - 0.5) * 6]]), q], wide, D.floor);
    }
    const all = cells.filter(Boolean);
    for (const q of all) { const [x, y] = q.at, [a, b] = q.r; if (built) L.rect(x - a, y - b, a * 2 + 1, b * 2 + 1, 0, D.floor); else L.blob(x, y, a + 1, b + 1, 0, D.floor); }
    if (built) for (let y = 1; y < HIGH - 1; y++) for (let x = 1; x < WIDE - 1; x++) if (L.get(x, y) === ROCK) { let open = false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) open = open || L.get(x + i, y + j) === 0; if (open) L.set(x, y, WALL); }
    if (D.glow) L.molten(0, 0, WIDE, HIGH);
    const [sx, sy] = cells[start].at;
    const ux = sx - 4; // the stairs up stand to the left, out of the way of a passage north
    L.arrive = [ux + 0.5, sy + 1.5]; L.portals.push({ x: ux + 0.5, y: sy - 0.5, to: "world", back: L.id }); L.rect(ux - 1, sy - 4, 3, 7, 0); L.rect(ux - 1, sy - 3, 3, 2, PROP); L.deco("delve", ux, sy - 2);
    const keep = (x, y) => Math.hypot(x - ux, y - sy) > 4;
    let chests = 0;
    for (const q of all) {
      L.ox = q.at[0]; L.oy = q.at[1];
      const [a, b] = q.r, level = Math.round(D.level[0] + (D.level[1] - D.level[0]) * q.d), used = [];
      const spot = (r) => { for (let k = 0; k < 90; k++) { const x = Math.round((rnd() * 2 - 1) * a * r), y = Math.round((rnd() * 2 - 1) * b * r); if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => L.get(x + i, y + j) === 0) && !used.some(([u, v]) => Math.hypot(u - x, v - y) < 2)) { used.push([x, y]); return [x, y]; } } return null; };
      const before = L.kind.slice();
      if (q.boss) { L.big(D.seat, 0, -b + 2, 3, 1); for (const s of [-1, 1]) for (const y of [-3, 3]) L.prop(D.goods[0], s * (a - 1), y); }
      else if (!q.first && D.pools && rnd() < 0.55) for (let k = 0; k < D.pools; k++) L.blob(Math.round((rnd() - 0.5) * a * 1.4), Math.round((rnd() - 0.5) * b * 1.4), 1.6 + rnd(), 1.2 + rnd() * 0.8, WATER);
      if (built && !q.first && !q.boss && a > 5) for (const s of [-1, 1]) for (const t of [-1, 1]) L.prop(D.goods[Math.floor(rnd() * 2)], s * (a - 2), t * (b - 1));
      for (let k = 0; k < (q.boss ? 2 : 3 + rnd() * 4); k++) { const p = spot(1); if (p && keep(p[0] + L.ox, p[1] + L.oy)) L.prop(pick(D.goods), p[0], p[1]); }
      for (let k = 0; k < 2; k++) L.deco(pick(D.floorGoods), Math.round((rnd() - 0.5) * a * 1.4), Math.round((rnd() - 0.5) * b * 1.4));
      if (q.boss) L.pack(D.boss, [spot(0.4) || [0, 1]], D.level[1]);
      if (!q.first) {
        const crew = D.who[Math.min(2, Math.floor(q.d * 3))].slice(0, q.boss ? 2 : 4), end = tie.get(q.c).length === 1;
        for (const t of crew) { const p = spot(0.8); if (p) L.pack(t, [p], level); }
        if (q.boss || end || (rnd() < 0.25 && chests < 6)) { const p = spot(0.7); if (p) { chests++; L.thing("chest", p[0], p[1], { id: q.boss ? `deep-${id}` : `deep-${id}-${q.c}`, loot: { runes: "any", gear: [q.boss ? "d-" + id : null], level, q: q.boss ? 3 : 2, race: id } }); } }
      }
      // nothing in a room may close it off
      const can = reach(L, sx, sy); if (all.some((o) => { let ok = false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) ok = ok || can[(o.at[1] + j) * WIDE + o.at[0] + i]; return !ok; })) { for (let y = -b; y <= b; y++) for (let x = -a; x <= a; x++) if (L.get(x, y) === WATER || (L.get(x, y) === PROP && before[(y + L.oy) * WIDE + x + L.ox] === 0 && !L.things.some((t) => Math.floor(t.x) === x + L.ox && Math.floor(t.y) === y + L.oy))) { L.set(x, y, 0); L.props = L.props.filter((p) => !(Math.floor(p.x) === x + L.ox && Math.floor(p.y) === y + L.oy)); } }
    }
    L.ox = L.oy = 0;
    const can = reach(L, sx, sy);
    L.spawns = L.spawns.filter((s) => can[Math.floor(s.y) * WIDE + Math.floor(s.x)]);
    return L;
  }
  for (const id in DELVES) MAPS["d-" + id] = () => delve(id);
  Object.assign(W, { DELVES });
})(typeof window === "undefined" ? globalThis : window);
