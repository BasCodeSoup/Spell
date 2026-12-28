// The land between everything: three cities, small towns and the roads that tie them together, and what
// you come across when you leave those roads. The domains of the creatures (places.js) are moved to where
// they lie in this land, far from the roads. province.js turns all of it into tiles.
(function (root) {
  const Spell = root.Spell, W = Spell.World, { PLACES, hash } = W, { DOMAINS, around, spread, lay, strew, field, ruin, gate } = PLACES;
  const { TREE, ROCK, FENCE, WATER, PROP, WALL, RUIN, HOUSE } = W.KIND, { GRASS, DIRT, COBBLE, WOOD, CAVE, SAND, MUD, MOOR, NEEDLES, MEADOW, RED, FURROW, WHEAT, STAIRS, GREENS } = W.GROUND;
  const WIDE = 860, HIGH = 680, VALE = PLACES.VALE; // VALE: how far the old valley was moved

  // ---- where the domains lie ----
  const MOVED = { moor: [25, 52], fields: [20, 297], spider: [94, 111], swamp: [108, 230], elf: [370, 59], desert: [405, 333], ash: [697, 285] };
  DOMAINS.elf.rooms.push({ n: "Silverbough, city of the elves", at: [394, 22], r: [23, 13], d: 0.7, do: "silverbough" });
  DOMAINS.elf.links.push([3, 7]);
  for (const id in MOVED) { const [a, b] = MOVED[id], D = DOMAINS[id]; for (const q of D.rooms) q.at = [q.at[0] + a, q.at[1] + b]; D.links = D.links.map(([i, j, ...bends]) => [i, j, ...bends.map(([x, y]) => [x + a, y + b])]); }
  DOMAINS.dwarf = { fill: ROCK, path: COBBLE, wild: "dwarf", who: [[0, ["dwarf"]], [0.2, ["dwarf", "dwarf"]], [0.4, ["dwarf", "crossbow", "dwarf"]], [0.6, ["dwarf", "runesmith", "dwarf"]], [0.8, ["dwarf", "crossbow", "dwarf", "runesmith", "dwarf", "crossbow"]]],
    rooms: [
      { n: "The cairn road", at: [472, 122], r: [13, 8], d: 0, do: "cairns" }, { n: "The goat terraces", at: [432, 104], r: [13, 9], d: 0.15, do: "goats" }, { n: "The ore works", at: [506, 98], r: [14, 9], d: 0.3, do: "oreworks" }, { n: "The chained bridge", at: [416, 72], r: [13, 9], d: 0.45, do: "chasm" },
      { n: "The great gate", at: [470, 76], r: [15, 7], d: 0.6, do: "greatgate", shut: true }, { n: "Khardum, city of the dwarves", at: [468, 42], r: [27, 14], d: 0.8, do: "khardum", shut: true }, { n: "The Forge King's hall", at: [412, 32], r: [16, 10], d: 1, do: "forgehall" },
    ], links: [[0, 1], [0, 2, [490, 114]], [1, 3], [2, 4, [492, 84]], [3, 4, [440, 78]], [4, 5], [5, 6]] };
  DOMAINS.crow = { fill: TREE, path: DIRT, wild: "bandit", who: [[0, ["bandit"]], [0.2, ["bandit", "bowman"]], [0.5, ["bandit", "bowman", "bandit"]], [0.8, ["bandit", "bowman", "bandit", "chief", "bandit"]]],
    rooms: [
      { n: "The hanged man's oak", at: [348, 560], r: [12, 8], d: 0, do: "hanging" }, { n: "The thieves' market", at: [316, 574], r: [14, 9], d: 0.3, do: "thieves" }, { n: "The smugglers' pond", at: [366, 592], r: [13, 9], d: 0.35, do: "smugglers" },
      { n: "The outer bailey", at: [336, 604], r: [14, 8], d: 0.7, do: "bailey", shut: true }, { n: "Crowkeep", at: [334, 634], r: [18, 11], d: 1, do: "crowkeep" },
    ], links: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]] };
  const STEPS = [[56, 541, 5, 4], [64, 521, 5, 3]]; // roads that climb steeply become stairs

  // ---- the open country ---- at: the middle of each stretch of land; every spot goes with the nearest
  // trees, rock and water: how much of it is covered; grows: what lies about.
  const LANDS = [
    { id: "heart", name: "Lindenford Vale", at: [180, 356], pull: 26, ground: GRASS, trees: 0.33, rock: 0.02, water: 0.1, grows: ["rock", "stump", "logs", "bloom"], places: { hamlet: 2, farm: 4, mill: 2, wolves: 2, boars: 3, camp: 1, ruin: 2, glade: 2, grove: 2, orchard: 3, pond: 2, shrine: 2, barrowlet: 2, charcoal: 1, pasture: 3 } },
    { id: "wolfswood", name: "Wolfswood", at: [185, 80], pull: 0, ground: NEEDLES, trees: 0.53, rock: 0.04, water: 0.12, grows: ["stump", "logs", "rock", "mushroomy"], places: { wolves: 6, bears: 4, cutters: 3, glade: 3, camp: 2, hermit: 2, stones: 2, pond: 2, ruin: 1, grove: 2, crag: 2, hunter: 2 } },
    { id: "shore", name: "The Grey Shore", at: [40, 350], pull: 0, ground: GRASS, trees: 0.26, rock: 0.06, water: 0.16, grows: ["rock", "reeds", "rock", "stump"], places: { fishers: 5, wreck: 4, ruin: 2, boars: 2, camp: 3, stones: 2, barrowlet: 3, pasture: 2, pond: 2, crag: 2 } },
    { id: "downs", name: "The Ember Downs", at: [120, 455], pull: 0, ground: MEADOW, trees: 0.3, rock: 0.08, water: 0.06, grows: ["rock", "stump", "rock", "hay"], places: { burnt: 5, camp: 3, wolves: 2, crag: 3, ruin: 2, quarrylet: 2, pasture: 2, wreckage: 3, watch: 2, barrowlet: 1 } },
    { id: "march", name: "The Midmarch", at: [320, 380], pull: 10, ground: GRASS, trees: 0.3, rock: 0.025, water: 0.12, grows: ["stump", "bloom", "logs", "rock"], places: { hamlet: 3, farm: 4, mill: 2, camp: 3, wolves: 3, orchard: 2, pond: 2, shrine: 2, watch: 2, ruin: 2, vineyard: 2, pasture: 3, wreckage: 2, boars: 2 } },
    { id: "fells", name: "The High Fells", at: [395, 200], pull: 0, ground: MOOR, trees: 0.27, rock: 0.13, water: 0.09, grows: ["rock", "menhir", "rock", "tree"], places: { crag: 5, bears: 4, stones: 3, wolves: 3, quarrylet: 3, watch: 2, hermit: 2, barrowlet: 2, pasture: 2, camp: 2, tarn: 3 } },
    { id: "dale", name: "Karrow Dale", at: [480, 230], pull: 12, ground: GRASS, trees: 0.31, rock: 0.07, water: 0.09, grows: ["rock", "logs", "stump", "bloom"], places: { hamlet: 3, farm: 3, quarrylet: 3, camp: 3, crag: 2, bears: 2, mill: 1, pasture: 3, shrine: 2, watch: 2, wolves: 2, cutters: 2 } },
    { id: "pines", name: "Blackpine", at: [260, 600], pull: 0, ground: NEEDLES, trees: 0.54, rock: 0.04, water: 0.1, grows: ["stump", "logs", "mushroomy", "stump"], places: { camp: 6, wolves: 4, cutters: 3, charcoal: 3, glade: 2, bears: 2, ruin: 2, hermit: 1, grove: 2, wreckage: 2 } },
    { id: "meadows", name: "The Long Meadows", at: [480, 490], pull: 8, ground: GRASS, trees: 0.24, rock: 0.02, water: 0.13, grows: ["bloom", "hay", "stump", "bloom"], places: { hamlet: 3, farm: 5, vineyard: 3, mill: 3, pasture: 3, camp: 3, wolves: 2, pond: 2, orchard: 2, ruin: 2, shrine: 2, boars: 2, watch: 1 } },
    { id: "ironmoor", name: "Ironmoor", at: [590, 110], pull: 0, ground: MOOR, trees: 0.25, rock: 0.09, water: 0.13, grows: ["menhir", "rock", "reeds", "tree"], places: { barrowlet: 5, stones: 4, ruin: 4, wolves: 3, crag: 3, tarn: 3, camp: 2, hermit: 2, battlefield: 4, watch: 1 } },
    { id: "lakes", name: "Lakeland", at: [560, 370], pull: 6, ground: GRASS, trees: 0.34, rock: 0.03, water: 0.27, grows: ["reeds", "bloom", "logs", "reeds"], places: { fishers: 5, tarn: 3, hamlet: 2, glade: 2, bears: 3, camp: 3, wolves: 2, ruin: 2, hermit: 2, shrine: 2, webs: 2, pond: 2 } },
    { id: "amber", name: "The Amber Coast", at: [650, 490], pull: 14, ground: MEADOW, trees: 0.27, rock: 0.05, water: 0.07, grows: ["hay", "rock", "bloom", "column"], places: { vineyard: 5, hamlet: 2, farm: 3, camp: 3, oldtemple: 4, wreckage: 2, pasture: 2, ruin: 2, watch: 2, crag: 1, fishers: 2, wolves: 2 } },
    { id: "thornwild", name: "Thornwild", at: [770, 215], pull: 0, ground: NEEDLES, trees: 0.55, rock: 0.05, water: 0.1, grows: ["mushroomy", "stump", "cocoon", "logs"], places: { webs: 5, wolves: 4, bears: 3, oldtemple: 3, glade: 2, ruin: 3, hermit: 1, battlefield: 2, grove: 2, camp: 1 } },
    { id: "cinder", name: "The Cinder Marches", at: [780, 425], pull: 0, ground: RED, trees: 0.27, rock: 0.13, water: 0.02, grows: ["rock", "skulls", "spike", "rock"], places: { burnt: 4, battlefield: 5, crag: 4, camp: 3, ruin: 3, oldtemple: 2, wolves: 3, quarrylet: 2, watch: 2 } },
  ];
  const levelAt = (x, y) => Math.max(1, Math.min(34, Math.round(0.4 + Math.hypot(x - 180, y - 356) * 0.046)));

  // ---- roads, rivers and lakes ----
  const at = ([x, y]) => [x + VALE[0], y + VALE[1]];
  const ROADS = [ // [points, width, ground]
    [[at([219, 163.5]), [240, 352], [270, 338], [305, 322], [338, 296], [366, 262], [396, 222], [424, 191]], 1.8, DIRT], // Lindenford to Karrowgate
    [[[487, 190], [516, 206], [540, 232], [560, 256], [588, 292], [618, 330], [644, 360], [655, 388], [662, 424], [655, 450], [652, 476]], 1.8, DIRT], // Karrowgate to Port Solace
    [[at([196.5, 188]), at([191, 200]), at([193, 214]), [200, 420], [240, 444], [290, 456], [346, 478], [408, 512], [470, 534], [530, 524], [580, 506], [620, 502]], 1.8, DIRT], // Lindenford to Port Solace
    [[at([163, 165.5]), at([150, 166]), [124, 352], [90, 344], [52, 340]], 1.5, DIRT], // to Greyhaven
    [[at([189.5, 143]), [181, 300], [172, 262], [184, 214], [194, 160], [190, 96]], 1.5, DIRT], // to Wolfwatch
    [[[560, 256], [584, 216], [604, 170], [606, 112]], 1.4, DIRT], // to Highcairn
    [[[655, 388], [700, 396], [740, 410], [790, 436]], 1.4, DIRT], // to Cinderwatch
    [[[652, 524], [650, 548], [640, 566]], 1.6, DIRT], // Port Solace, south gate, towards the desert
    [[[455, 162], [457, 146], [470, 132]], 1.5, DIRT], // Karrowgate, north gate, towards the mountains
  ];
  // Ways that nobody keeps up: they lead off a road and into a domain. Only the ground is clear.
  const LOST = [
    [[178, 236], [160, 220], [131, 194]], [[136, 422], [130, 452], [132, 484], [136, 513]], [[150, 390], [124, 430], [136, 470]], [[372, 252], [338, 226], [282, 197]], [[270, 338], [276, 270], [282, 197]],
    [[408, 512], [396, 470], [372, 420], [396, 394]], [[600, 350], [546, 334], [470, 338], [412, 352], [396, 394]], [[604, 170], [630, 130], [656, 111]], [[720, 250], [690, 190], [676, 151]], [[618, 330], [680, 300], [720, 250]], [[740, 410], [742, 380], [765, 355]],
    [[640, 566], [630, 578], [619, 585]], [[346, 478], [352, 520], [348, 560]], [[240, 444], [236, 520], [286, 566], [348, 560]], [[470, 132], [472, 122]],
  ];
  const RIVERS = [
    [[258, 8], [236, 44], [222, 104], [212, 170], [214, 232], at([214, 96]), at([219, 118]), at([224, 140]), at([222, 160]), at([223, 182]), at([234, 196]), at([250, 203]), [292, 398], [340, 432], [372, 476], [392, 540], [440, 600], [452, 674]],
    [[540, 60], [534, 120], [512, 160], [506, 214], [520, 262], [508, 320], [524, 352], [556, 420], [600, 456], [700, 462], [740, 490]],
  ];
  const LAKES = [[548, 372, 24, 15], [604, 410, 18, 11], [500, 300, 13, 9], [352, 350, 15, 9], [92, 300, 13, 8], [236, 480, 14, 9], [430, 580, 15, 10], [630, 210, 13, 9], [700, 250, 14, 8], [300, 80, 16, 10], [120, 60, 15, 9], [785, 505, 88, 30]]; // the last one is the bay

  // ---- cities ----
  // Streets first, then houses wherever a plot is free, and gardens, trees and goods in what is left.
  const LOOKS = { b: ["slate", "blue", "slate", "red"], c: ["red", "blue", "straw", "red"], t: ["straw", "red", "straw", "blue"] };
  const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [u, v] = poly[j]; if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };
  function wall(L, poly, towers) {
    poly.forEach(([a, b], i) => { const [u, v] = poly[(i + 1) % poly.length], n = Math.max(Math.abs(u - a), Math.abs(v - b)); let py = b; for (let k = 0; k <= n; k++) { const x = Math.round(a + ((u - a) * k) / n), y = Math.round(b + ((v - b) * k) / n); L.set(x, y, WALL); if (y !== py) L.set(x, py, WALL); py = y; } });
    for (const [x, y] of [...poly, ...towers]) L.rect(x - 1, y - 1, 3, 3, WALL);
  }
  // Fills a part of town with houses. ok tells which tiles belong to it.
  function plots(L, x0, y0, x1, y1, ok, roofs, rnd, gap) {
    const free = (x, y, w, h) => { for (let j = -2; j <= h; j++) for (let i = -1; i <= w; i++) { if (L.get(x + i, y + j) !== 0) return false; if (i >= 0 && j >= 0 && i < w && j < h && (L.onRoad(x + i, y + j) || !ok(x + i, y + j))) return false; } return true; }; // it may stand right at the street
    for (let y = y0; y < y1; y += 1) for (let x = x0 + Math.floor(rnd() * 3); x < x1; x++) {
      let w = 5 + Math.floor(rnd() * 4); const h = 4 + (rnd() < 0.35 ? 1 : 0);
      if (rnd() < (gap || 0.1)) continue;
      while (w > 4 && !free(x, y, w, h)) w--;
      if (w < 5) continue;
      L.house(x, y, w, h, roofs[Math.floor(rnd() * roofs.length)], false, rnd() < 0.1 ? "barn" : undefined); x += w + Math.floor(rnd() * 2);
    }
    const goods = ["barrel", "crate", "logs", "bench", "hay", "tree", "tree", "tree", "bloom", "cart"];
    for (let k = 0; k < (x1 - x0) * (y1 - y0) * 0.045; k++) {
      const x = x0 + Math.floor(rnd() * (x1 - x0)), y = y0 + Math.floor(rnd() * (y1 - y0));
      if (L.get(x, y) || L.onRoad(x, y) || !ok(x, y) || [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => L.get(x + a, y + b) > 0).length > 1) continue;
      const t = goods[Math.floor(rnd() * goods.length)]; if (t === "tree") L.set(x, y, TREE); else L.prop(t, x, y);
    }
    for (let k = 0; k < 9; k++) { const x = x0 + Math.floor(rnd() * (x1 - x0)), y = y0 + Math.floor(rnd() * (y1 - y0)); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) if (!L.get(x + i, y + j) && !L.onRoad(x + i, y + j) && ok(x + i, y + j)) L.set(x + i, y + j, 0, GREENS); }
  }
  const GOSSIP = {
    karrow: [["Stonecutter", ["Our walls are dwarf work, from when they still traded with us.", "Khardum lies in the mountain north of the city. The old cairn road still finds it."]], ["Quartermaster", ["The road east forks after Stonebridge. North is Highcairn and the moor, south is Port Solace."]], ["Innkeeper", ["Folk who walk along the lake shore south-west of here talk about boards on black water. Trolls, if you ask me."]], ["Hunter", ["There is a wood west of the Fells where no bird sings. Everything in it is wrapped in silk."]], ["Priestess", ["The dead on Ironmoor stay in their barrows if you leave the stones alone."]], ["Smith", ["A dwarven mail outlasts the one who wears it. They only make them for themselves."]], ["Captain of the guard", ["Bandits take tolls on every road. Burn their camps when you find them."]]],
    solace: [["Harbour master", ["No ship has sailed since the mountain in the east began to smoke."]], ["Fishwife", ["South of the gate the grass stops and the sand begins. Bulls that walk upright, my brother said. He didn't say more."]], ["Sailor", ["From the sea you can see gold leaves in the north. An entire wood of them, and lights in the trees at night."]], ["Merchant", ["Elven blades weigh nothing. I sold one once. They came to get it back."]], ["Innkeeper", ["Don't take the Cinder road unless you carry water. And a will."]], ["Scholar", ["Every people buries its best work deep. Look for stairs that go down, in the places where they live."]], ["Captain of the guard", ["Cinderwatch is our last post. What comes out of the Ashlands gets that far and no further."]]],
  };
  // Karrowgate: a mountain city around a keep, grey roofs, three gates.
  function karrowgate(L, rnd) {
    const poly = [[14, 0], [46, 0], [62, 12], [62, 38], [50, 48], [18, 48], [0, 36], [0, 14]], ok = (x, y) => inside(poly, x, y) && inside(poly, x - 2, y) && inside(poly, x + 2, y) && inside(poly, x, y + 2) && inside(poly, x, y - 2);
    for (let y = -4; y < 53; y++) for (let x = -4; x < 67; x++) if ([[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].some(([a, b]) => inside(poly, x + a, y + b))) L.set(x, y, 0, GRASS);
    wall(L, poly, [[26, 0], [34, 0], [0, 24], [0, 32], [62, 20], [62, 32], [30, 48], [38, 48]]);
    for (const [pts, r] of [[[[30, -5], [30, 6], [22, 12], [20, 22], [31, 28]], 1.5], [[[-5, 28], [12, 28], [31, 28], [48, 26], [67, 26]], 1.7], [[[34, 28], [34, 40], [34, 54]], 1.5], [[[10, 28], [12, 14], [22, 10]], 1.1], [[[50, 26], [52, 12], [44, 7], [30, 5]], 1.1], [[[12, 28], [16, 40], [34, 41], [50, 38], [50, 26]], 1.1]]) L.way(pts, r, COBBLE);
    for (let y = 20; y < 37; y++) for (let x = 20; x < 44; x++) if (((x - 32) / 10.5) ** 2 + ((y - 29) / 6.5) ** 2 < 1) L.set(x, y, 0, COBBLE);
    // the keep, on its terrace in the middle
    L.rect(26, 8, 22, 13, 0, COBBLE); for (let i = 0; i < 22; i++) for (const y of [8, 20]) L.set(26 + i, y, WALL); for (let j = 0; j < 13; j++) for (const x of [26, 47]) L.set(x, 8 + j, WALL);
    for (const [x, y] of [[26, 8], [47, 8], [26, 20], [47, 20]]) L.rect(x - 1, y - 1, 3, 3, WALL); L.rect(35, 20, 4, 2, 0, STAIRS);
    L.house(31, 10, 12, 6, "slate", false, "tower"); L.prop("statue", 30, 18); L.prop("statue", 44, 18); L.deco("banner", 34, 19); L.deco("banner", 40, 19);
    L.house(6, 21, 7, 4, "slate", false, "smith"); L.house(38, 33, 9, 5, "red", false, "inn");
    L.thing("waystone", 28, 27, { id: "karrow", name: "Karrowgate" }); L.thing("well", 36, 27); L.thing("storage", 37, 32, {});
    for (const [t, x, y] of [["stall", 24, 26], ["stall2", 25, 31], ["stall", 30, 33], ["stall2", 40, 27], ["statue", 32, 30], ["lamp", 21, 25], ["lamp", 42, 24], ["lamp", 28, 34], ["lamp", 5, 26], ["lamp", 57, 24], ["lamp", 32, 44], ["lamp", 27, 4], ["anvil", 14, 25], ["rack", 5, 24], ["bench", 27, 24], ["bench", 38, 24]]) if (!L.get(x, y)) L.prop(t, x, y);
    GOSSIP.karrow.forEach(([n, t], k) => L.folk(...[[12, 32], [55, 29], [44, 39], [7, 31], [24, 8], [13, 26], [37, 23]][k], [3, 4, 2, 5, 1, 3, 4][k], n, t));
    plots(L, 2, 2, 61, 47, ok, LOOKS.b, rnd);
  }
  // Port Solace: a harbour city that opens on the bay, with quays and ships instead of an eastern wall.
  function portsolace(L, rnd) {
    const poly = [[10, 0], [48, 0], [64, 6], [64, 42], [50, 48], [12, 48], [0, 38], [0, 10]], ok = (x, y) => x < 58 && inside(poly, x, y) && inside(poly, x - 2, y) && inside(poly, x, y + 2) && inside(poly, x, y - 2);
    for (let y = -4; y < 53; y++) for (let x = -4; x < 60; x++) if ([[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].some(([a, b]) => inside(poly, x + a, y + b))) L.set(x, y, 0, GRASS);
    for (let y = 4; y < 45; y++) for (let x = 62; x < 74; x++) if (L.get(x, y) !== WATER) L.set(x, y, WATER);
    wall(L, [[60, 6], [48, 0], [10, 0], [0, 10], [0, 38], [12, 48], [50, 48], [60, 43]], [[28, 0], [36, 0], [0, 20], [0, 30], [28, 48], [36, 48]]);
    for (let y = 6; y <= 43; y++) L.set(60, y, 0, WOOD); // the wall was only drawn to the water
    L.rect(57, 5, 5, 39, 0, WOOD); for (const y of [10, 20, 30, 39]) L.rect(62, y, 9, 2, 0, WOOD);
    for (const [pts, r] of [[[[32, -5], [32, 10], [30, 24]], 1.6], [[[-5, 26], [12, 26], [30, 25], [46, 24], [58, 24]], 1.7], [[[30, 25], [32, 38], [32, 54]], 1.6], [[[12, 26], [13, 12], [32, 10], [48, 10], [58, 13]], 1.1], [[[14, 26], [16, 38], [32, 39], [48, 38], [58, 37]], 1.1], [[[46, 10], [46, 38]], 1]]) L.way(pts, r, COBBLE);
    for (let y = 16; y < 34; y++) for (let x = 18; x < 44; x++) if (((x - 30) / 10) ** 2 + ((y - 25) / 6.5) ** 2 < 1) L.set(x, y, 0, COBBLE);
    L.house(17, 3, 10, 6, "blue", false, "tower"); L.house(35, 14, 9, 5, "red", false, "inn"); L.house(50, 28, 6, 5, "slate", false, "smith"); L.house(49, 14, 7, 5, "straw", false, "barn"); L.house(50, 40, 6, 4, "straw", false, "barn");
    L.thing("waystone", 26, 24, { id: "solace", name: "Port Solace" }); L.thing("well", 33, 22); L.thing("storage", 34, 28, {});
    for (const [t, x, y] of [["stall2", 22, 23], ["stall", 23, 28], ["stall2", 28, 30], ["stall", 37, 23], ["stall", 38, 27], ["statue", 30, 21], ["lamp", 20, 26], ["lamp", 40, 22], ["lamp", 35, 5], ["lamp", 35, 43], ["lamp", 5, 24], ["lamp", 58, 9], ["lamp", 58, 27], ["lamp", 58, 42], ["crate", 59, 12], ["crate", 60, 13], ["barrel", 59, 17], ["crate", 60, 22], ["barrel", 58, 33], ["barrel", 59, 33], ["crate", 60, 36], ["logs", 60, 27], ["anvil", 52, 34], ["bench", 27, 20]]) if (!L.get(x, y)) L.prop(t, x, y);
    lay(L, "boat", [[66, 14], [68, 17], [65, 25], [69, 34], [66, 36], [67, 7], [76, 22]]);
    GOSSIP.solace.forEach(([n, t], k) => L.folk(...[[58, 20], [59, 30], [61, 15], [25, 27], [40, 20], [24, 10], [34, 45]][k], [1, 5, 3, 2, 2, 0, 4][k], n, t));
    plots(L, 2, 2, 57, 47, ok, LOOKS.c, rnd);
  }
  const CITIES = [{ id: "karrow", n: "Karrowgate", x: 424, y: 162, w: 63, h: 49, build: karrowgate }, { id: "solace", n: "Port Solace", x: 620, y: 476, w: 72, h: 49, build: portsolace }];

  // ---- small towns ---- at a road: houses along it, a green in the middle and fields around
  const TOWNS = [
    { id: "millbrook", n: "Millbrook", at: [305, 322], say: ["Lindenford is a day west, Karrowgate a day north-east. Keep to the road after dark.", "My cousin went picking mushrooms north of here. The wood is full of webs, she says."] },
    { id: "stonebridge", n: "Stonebridge", at: [560, 256], say: ["You can hear hammers under the mountain, when the wind is north-west.", "Highcairn is up the north road. They count the barrows there, every morning."] },
    { id: "ferrywick", n: "Ferrywick", at: [655, 388], say: ["The road east goes to Cinderwatch. The sky is red there, also at noon.", "The lakes are lovely until something big stands up in them."] },
    { id: "oakhollow", n: "Oakhollow", at: [290, 456], say: ["Men with black feathers on their coats come out of the pines in the south. They have an old castle there.", "Orc drums, some nights. West, over the downs."] },
    { id: "southmere", n: "Southmere", at: [470, 534], say: ["Half way! Port Solace is east, Lindenford west.", "North of us lies the mere. Nobody fishes it. The trolls do."] },
    { id: "greyhaven", n: "Greyhaven", at: [50, 340], say: ["The fog comes from the Pale Moor. It lies inland, north of here.", "We bury our dead at sea now. They stay there."] },
    { id: "wolfwatch", n: "Wolfwatch", at: [190, 92], say: ["Count the howls. One is a wolf, two is a pack, and three means shut the door.", "Nothing north of us but trees and teeth."] },
    { id: "highcairn", n: "Highcairn", at: [606, 108], say: ["Follow the moor east and the leaves turn to gold. The elves shoot first.", "There was a battle on this moor. It hasn't quite ended."] },
    { id: "cinderwatch", n: "Cinderwatch", at: [790, 436], say: ["The Ashlands start where the ground gets warm, up north. We only watch.", "A dragon. I don't care whether you believe me."] },
  ];
  function smalltown(L, T, rnd) {
    const ok = (x, y) => (x / 19) ** 2 + (y / 14) ** 2 < 1, hard = T.id === "cinderwatch" || T.id === "wolfwatch" || T.id === "highcairn";
    L.blob(0, 0, 23, 17, 0);
    if (hard) around(120, 21, 15.5, (x, y) => { if (!L.get(x, y) && !L.onRoad(x, y)) L.set(x, y, FENCE); });
    for (let y = -4; y < 5; y++) for (let x = -6; x < 7; x++) if ((x / 6) ** 2 + (y / 3.6) ** 2 < 1 && (L.get(x, y) || !L.onRoad(x, y))) L.set(x, y, 0, hard ? DIRT : COBBLE);
    const put = (kind, x, y, more) => { for (let k = 0; k < 60; k++) { const u = x + (k ? Math.round(Math.cos(k) * k * 0.12) : 0), v = y + (k ? Math.round(Math.sin(k) * k * 0.12) : 0); if (!L.get(u, v) && !L.onRoad(u, v)) { if (more && more.n) L.folk(u, v, more.look, more.n, more.t); else if (more) L.thing(kind, u, v, more); else L.prop(kind, u, v); return; } } };
    put("waystone", -3, -3, { id: T.id, name: T.n }); put("well", 3, -3, {}); for (const [t, x, y] of [["stall", 5, 3], ["lamp", -5, 3], ["lamp", 6, -3], ["bench", 0, -4], ["cart", 9, 4]]) put(t, x, y);
    L.house(-15, -8, 9, 5, rnd() < 0.5 ? "red" : "slate", false, "inn"); if (hard) { L.stand("tower", 13, -9); L.set(13, -9, PROP); }
    plots(L, -18, -13, 19, 14, ok, LOOKS.t, rnd, 0.06);
    put("folk", -2, 3, { look: 5, n: "Villager", t: [T.say[0]] }); put("folk", 4, 4, { look: 6, n: "Old woman", t: [T.say[1]] }); put("folk", -7, -3, { look: 2, n: "Innkeeper", t: ["The beds are dry and the soup is hot. That is all we promise."] }); if (hard) put("folk", 8, -1, { look: 4, n: "Guard", t: ["Stay inside the fence when it gets loud."] });
    if (!hard) for (const [x, y, w, h, c, g] of [[-34, -13, 12, 9, WHEAT, "e"], [24, -15, 12, 9, GREENS, "w"], [-33, 6, 11, 9, FURROW, "e"], [24, 6, 12, 10, WHEAT, "w"]]) plot(L, x, y, w, h, c, g);
  }
  // A field, unless a road or something else is in the way.
  function plot(L, x, y, w, h, crop, gate) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = L.get(x + i, y + j); if (L.onRoad(x + i, y + j) || (k && k !== TREE && k !== ROCK) || k < 0) return false; } field(L, x, y, w, h, crop, gate); return true; }

  // ---- what you come across ---- (L is moved to its middle; q: r how large, level, rnd)
  const crop = (rnd) => [WHEAT, GREENS, FURROW][Math.floor(rnd() * 3)], roof = (rnd) => LOOKS.t[Math.floor(rnd() * 4)];
  const chest = (L, q, x, y, more) => { for (let k = 0; k < 40; k++) { const u = x + Math.round((q.rnd() - 0.5) * k * 0.4), v = y + Math.round((q.rnd() - 0.5) * k * 0.4); if (L.get(u, v) === 0 && L.get(u, v + 1) === 0) { L.thing("chest", u, v, { id: `c-${q.key}`, loot: Object.assign({ runes: [], gear: [null], level: q.level, q: 1 }, more) }); return; } } };
  const pack = (L, q, types, r) => types.forEach((t, k) => { for (let n = 0; n < 60; n++) { const a = k * 2.4 + n + q.rnd(), d = (r || 3) * (0.5 + q.rnd() * 0.6 + n / 40), x = Math.round(Math.cos(a) * d * 1.2), y = Math.round(Math.sin(a) * d); if (L.get(x, y) === 0) { L.pack(t, [[x, y]], q.level); return; } } });
  const many = (q, t, lo, hi) => Array(lo + Math.floor(q.rnd() * (hi - lo + 1))).fill(t);
  const STAY = {
    hamlet: { r: [16, 11], name: "hamlet", do(L, q) { const r = q.rnd; L.house(-12, -7, 6, 4, roof(r)); L.house(-3, -9, 7, 4, roof(r)); L.house(7, -7, 6, 4, roof(r)); L.house(-13, 2, 6, 4, roof(r)); L.house(8, 1, 7, 5, "red", false, "barn"); L.thing("well", 0, -1); plot(L, -5, 3, 11, 7, crop(r), "n"); spread(L, "hay", [[5, 0], [6, 7]]); spread(L, "cart", [[-6, 0]]); L.folk(2, 0, 5 + Math.floor(r() * 2), "Farmer", [LINES[Math.floor(r() * LINES.length)]]); strew(L, q, r, ["barrel", "crate", "bench", "bloom"], 4); } },
    farm: { r: [15, 11], name: "farm", do(L, q) { const r = q.rnd; L.house(-3, -8, 7, 5, roof(r)); L.house(6, -9, 8, 5, "red", false, "barn"); plot(L, -15, -7, 11, 8, crop(r), "s"); plot(L, -14, 3, 12, 8, crop(r), "n"); plot(L, 2, 2, 12, 8, crop(r), "n"); spread(L, "hay", [[5, -2], [11, -2]]); spread(L, "scarecrow", [[-9, -3]]); if (r() < 0.6) L.folk(0, -1, 6, "Farmer", [LINES[Math.floor(r() * LINES.length)]]); else pack(L, q, ["bandit", "bandit"], 3); } },
    burnt: { r: [14, 10], name: "burnt farm", hard: 1, do(L, q) { ruin(L, -8, -7, 7, 5, q.rnd, DIRT); ruin(L, 3, -6, 6, 5, q.rnd, DIRT); plot(L, -10, 2, 10, 7, FURROW, "e"); spread(L, "fire", [[1, 1]]); lay(L, "bones", [[-2, 0], [5, 4]]); strew(L, q, q.rnd, ["cart", "crate", "stump", "skulls"], 6); pack(L, q, q.rnd() < 0.5 ? ["orc", "orc", "orc"] : ["bandit", "bandit", "bowman"], 4); chest(L, q, 6, -4); } },
    mill: { r: [12, 9], name: "windmill", do(L, q) { L.big("windmill", 0, -2, 3, 2); L.house(-9, -5, 6, 4, "straw"); plot(L, 3, 1, 9, 7, WHEAT, "w"); spread(L, "hay", [[-3, 3], [-5, 4], [3, -3]]); spread(L, "crate", [[2, -1], [-2, 0]]); L.folk(-3, 1, 6, "Miller", [LINES[Math.floor(q.rnd() * LINES.length)]]); } },
    pasture: { r: [13, 9], name: "pasture", do(L, q) { plot(L, -11, -6, 20, 12, GRASS, "s"); lay(L, "cow", [[-6, -2], [0, 1], [4, -3]]); lay(L, "sheep", [[-3, 3], [6, 2], [-8, 1]]); if (q.rnd() < 0.5) pack(L, q, many(q, "wolf", 2, 3), 8); } },
    orchard: { r: [12, 9], name: "orchard", do(L, q) { for (let y = -6; y <= 6; y += 3) for (let x = -9; x <= 9; x += 3) if (!L.onRoad(x, y)) L.set(x, y, TREE); spread(L, "crate", [[1, 1], [-4, -2]]); spread(L, "cart", [[5, 4]]); if (q.rnd() < 0.6) pack(L, q, many(q, "boar", 1, 3), 5); } },
    vineyard: { r: [14, 10], name: "vineyard", do(L, q) { L.house(-4, -9, 8, 5, "red", false, "barn"); for (const y of [-2, 2, 6]) for (let x = -11; x < 11; x++) if (Math.abs(x) > 1 && !L.onRoad(x, y)) { L.set(x, y, 0, GREENS); if (x % 3 === 0) L.set(x, y, 0, FURROW); } spread(L, "barrel", [[5, -5], [6, -5], [5, -4]]); spread(L, "cart", [[-6, -4]]); if (q.rnd() < 0.5) L.folk(1, -3, 5, "Vintner", ["Sun, stone and patience. And a dog for the boars."]); else pack(L, q, ["bandit", "bandit", "bowman"], 5); } },
    // people nobody wants to meet
    camp: { r: [12, 9], name: "bandit camp", hard: 1, do(L, q) { const big = q.rnd() < 0.45; around(34, 11, 8, (x, y) => { if (!L.onRoad(x, y) && Math.abs(x) > 1 && q.rnd() < (big ? 0.9 : 0.4)) L.set(x, y, FENCE); }); for (const [x, y] of [[-6, -4], [0, -5], [6, -3], [-7, 2]]) L.big("tentbig", x, y, 3, 2); L.prop("fire", 0, 1); spread(L, "crate", [[4, 2], [5, 2], [-3, 3]]); spread(L, "rack", [[3, -2]]); spread(L, "logs", [[-2, 1]]); if (big) L.prop("tower", 8, 3); pack(L, q, big ? ["bandit", "bandit", "bowman", "chief"] : ["bandit", "bandit", "bowman"].slice(0, 2 + Math.floor(q.rnd() * 2)), 3.4); chest(L, q, 0, -3, big ? { q: 2, race: "crow" } : {}); } },
    watch: { r: [9, 7], name: "ruined watchtower", hard: 1, do(L, q) { ruin(L, -4, -5, 8, 7, q.rnd); L.stand("tower", 5, 3); L.set(5, 3, PROP); strew(L, q, q.rnd, ["rock", "crate", "rack"], 5); pack(L, q, ["bandit", "bowman"], 4); chest(L, q, 0, -3); } },
    wreckage: { r: [9, 6], name: "ambushed wagons", hard: 1, do(L, q) { spread(L, "cart", [[-4, 0], [3, -2], [0, 3]]); spread(L, "crate", [[-2, 1], [5, 0], [-5, 2]]); spread(L, "barrel", [[1, -1]]); lay(L, "bones", [[-1, 2], [4, 2]]); pack(L, q, ["bandit", "bandit", "bowman"], 3.5); chest(L, q, 0, -2); } },
    // animals
    wolves: { r: [10, 8], name: "wolf den", hard: 1, do(L, q) { L.blob(-3, -5, 6, 3, ROCK); L.blob(5, -4, 4, 2.4, ROCK); L.hole(-2, -1); lay(L, "bones", [[1, 0], [-3, 2], [4, 3]]); strew(L, q, q.rnd, ["rock", "stump", "tree"], 7); pack(L, q, [...many(q, "wolf", 2, 4), ...(q.level > 5 && q.rnd() < 0.5 ? ["alpha"] : [])], 3.5); if (q.rnd() < 0.3) chest(L, q, 0, -1); } },
    boars: { r: [9, 7], name: "boar wallow", hard: 1, do(L, q) { L.rect(-4, -2, 8, 4, 0, MUD); strew(L, q, q.rnd, ["stump", "tree", "reeds", "rock"], 8); pack(L, q, many(q, "boar", 1, 3), 3); } },
    bears: { r: [10, 8], name: "bear cave", hard: 1, do(L, q) { L.blob(0, -6, 8, 3.4, ROCK); L.hole(0, -1); lay(L, "bones", [[2, 0], [-2, 1]]); strew(L, q, q.rnd, ["rock", "tree", "logs"], 7); pack(L, q, many(q, "bear", 1, 2), 3); if (q.rnd() < 0.5) chest(L, q, 0, -2); } },
    webs: { r: [10, 8], name: "webbed hollow", hard: 1, do(L, q) { for (let k = 0; k < 6; k++) lay(L, "web", [[Math.round((q.rnd() * 2 - 1) * 8), Math.round((q.rnd() * 2 - 1) * 5)]]); strew(L, q, q.rnd, ["cocoon", "cocoon", "tree", "stump"], 9); pack(L, q, [...many(q, "spider", 2, 3), "spitter"], 3.6); chest(L, q, 1, -3, { race: "spider" }); } },
    // the dead
    barrowlet: { r: [10, 7], name: "old barrow", hard: 1, do(L, q) { L.big("barrow", 0, -3, 5, 3); strew(L, q, q.rnd, ["menhir", "grave", "grave", "rock"], 7); lay(L, "bones", [[3, 2]]); pack(L, q, q.level > 9 ? ["ghoul", "guard", "ghoul"] : ["skeleton", "skeleton", ...(q.level > 4 ? ["guard"] : [])], 3.5); chest(L, q, 0, 0, { race: "moor" }); } },
    ruin: { r: [12, 9], name: "ruins", hard: 1, do(L, q) { ruin(L, -9, -6, 9, 7, q.rnd); ruin(L, 3, -5, 7, 6, q.rnd); ruin(L, -4, 3, 8, 5, q.rnd); strew(L, q, q.rnd, ["rock", "tree", "statue", "crate"], 7); pack(L, q, q.rnd() < 0.5 ? ["skeleton", "guard", "skeleton"] : ["bandit", "bandit", "bowman"], 4); chest(L, q, -5, -3); } },
    battlefield: { r: [13, 9], name: "old battlefield", hard: 1, do(L, q) { strew(L, q, q.rnd, ["skulls", "spike", "rack", "grave", "rock"], 13); lay(L, "bones", [[-6, 2], [-2, -3], [4, 1], [7, 4], [0, 5]]); lay(L, "banner", [[-4, -1], [6, -2]]); pack(L, q, ["guard", "guard", "ghoul", "guard"], 5); chest(L, q, 0, 0, { q: 2 }); } },
    oldtemple: { r: [12, 9], name: "forgotten temple", hard: 1, do(L, q) { L.rect(-7, -6, 15, 11, 0, COBBLE); for (const x of [-7, -3, 3, 7]) for (const y of [-6, 4]) if (q.rnd() < 0.8 && !L.onRoad(x, y)) L.prop("column", x, y); L.prop("altar", 0, -4); strew(L, q, q.rnd, ["rock", "tree", "statue"], 6); pack(L, q, q.level > 22 ? ["minotaur", "priest"] : ["guard", "guard", "ghoul"], 4); chest(L, q, 0, -2, { q: 2 }); } },
    // quiet places
    glade: { r: [9, 7], name: "hidden glade", do(L, q) { strew(L, q, q.rnd, ["bloom", "bloom", "menhir", "tree"], 9); lay(L, "mushrooms", [[-3, 1], [3, -2], [1, 3]]); if (q.rnd() < 0.6) chest(L, q, 0, -1); } },
    grove: { r: [10, 8], name: "old grove", do(L, q) { around(9, 7, 5, (x, y) => { if (!L.onRoad(x, y)) L.set(x, y, TREE); }); L.prop("menhir", 0, 0); lay(L, "mushrooms", [[2, 1], [-2, -1]]); if (q.rnd() < 0.5) pack(L, q, many(q, "boar", 1, 2), 3); } },
    pond: { r: [11, 8], name: "pond", do(L, q) { L.blob(0, 0, 6, 4, WATER); strew(L, q, q.rnd, ["reeds", "reeds", "bench", "bloom", "tree"], 11); } },
    tarn: { r: [12, 9], name: "tarn", hard: 1, do(L, q) { L.blob(-1, -1, 7, 4.6, WATER); strew(L, q, q.rnd, ["reeds", "rock", "rock", "tree"], 11); pack(L, q, many(q, "wolf", 1, 3), 7); if (q.rnd() < 0.4) chest(L, q, 7, 4); } },
    shrine: { r: [8, 6], name: "wayside shrine", do(L, q) { L.rect(-2, -3, 5, 4, 0, COBBLE); L.big("statue", 0, -2, 1, 1); spread(L, "candles", [[-1, -1], [2, -1]]); L.thing("well", 4, 0); strew(L, q, q.rnd, ["bloom", "bench", "tree"], 5); } },
    stones: { r: [11, 8], name: "standing stones", do(L, q) { around(9, 7, 5, (x, y) => { if (!L.onRoad(x, y)) { L.set(x, y, 0); L.prop("menhir", x, y); } }); L.prop("altar", 0, -1); if (q.rnd() < 0.6) { pack(L, q, q.level > 9 ? ["ghoul", "ghoul"] : ["skeleton", "skeleton"], 3); chest(L, q, 0, 1, { runes: "any" }); } } },
    hermit: { r: [8, 6], name: "hermit's hut", do(L, q) { L.big("hut", 0, -2, 3, 2); L.prop("cauldron", 3, 0); spread(L, "logs", [[-4, 0]]); plot(L, -7, 1, 5, 4, GREENS, "e"); L.folk(1, 1, 5, "Hermit", [SECRETS[Math.floor(q.rnd() * SECRETS.length)]]); } },
    cutters: { r: [11, 8], name: "logging camp", do(L, q) { L.house(-8, -6, 6, 4, "straw"); spread(L, "logs", [[0, -3], [2, -3], [4, -4], [-1, 2]]); strew(L, q, q.rnd, ["stump", "stump", "stump", "logs", "cart"], 13); if (q.rnd() < 0.5) L.folk(0, 0, 5, "Woodcutter", [LINES[Math.floor(q.rnd() * LINES.length)]]); else pack(L, q, many(q, "wolf", 2, 3), 4); } },
    hunter: { r: [10, 7], name: "hunter's lodge", do(L, q) { L.house(-3, -6, 7, 4, "straw"); spread(L, "furs", [[5, -2]]); spread(L, "rack", [[-5, -2]]); spread(L, "fire", [[0, 1]]); spread(L, "logs", [[-7, 0]]); L.folk(2, 1, 3, "Hunter", ["An old wolf leads the pack. Take that one first and the rest lose their nerve.", "Wolves circle. Don't chase them, let them come."]); } },
    charcoal: { r: [9, 7], name: "charcoal burners", do(L, q) { for (const [x, y] of [[-4, -2], [3, -3], [0, 3]]) L.big("hut", x, y, 3, 2); spread(L, "logs", [[-1, 0], [6, 0], [-7, 2]]); if (q.rnd() < 0.5) pack(L, q, ["bandit", "bandit"], 3); else L.folk(1, 0, 3, "Charcoal burner", ["Smoke by day, fire by night. Keeps the wolves off."]); } },
    fishers: { r: [12, 8], name: "fishing huts", do(L, q) { L.blob(4, 3, 8, 4, WATER); L.house(-10, -6, 6, 4, "straw"); L.house(-1, -7, 5, 4, "straw"); L.rect(2, 0, 2, 5, 0, WOOD); lay(L, "boat", [[8, 4]]); strew(L, q, q.rnd, ["reeds", "barrel", "crate", "reeds"], 8); if (q.rnd() < 0.65) L.folk(-3, -1, 5, "Fisher", [LINES[Math.floor(q.rnd() * LINES.length)]]); else pack(L, q, ["bandit", "bowman"], 5); } },
    wreck: { r: [12, 8], name: "stranded ship", hard: 1, do(L, q) { L.blob(0, 0, 10, 6, 0, SAND); L.big("ribs", -2, 0, 5, 2); lay(L, "boat", [[6, 3]]); spread(L, "crate", [[-6, 2], [3, -3], [4, -3]]); spread(L, "barrel", [[-5, -3], [2, 3]]); pack(L, q, ["skeleton", "bandit", "bandit"], 5); chest(L, q, 0, 3, { q: 2 }); } },
    crag: { r: [12, 9], name: "crags", hard: 1, do(L, q) { for (let k = 0; k < 4; k++) L.blob(Math.round(Math.cos(k * 1.6 + 1) * 8), Math.round(Math.sin(k * 1.6 + 1) * 6), 3.6, 2.4, ROCK); strew(L, q, q.rnd, ["rock", "rock", "tree"], 6); pack(L, q, q.rnd() < 0.5 ? many(q, "wolf", 2, 4) : ["bear"], 3); chest(L, q, 0, 0); } },
    quarrylet: { r: [12, 9], name: "abandoned quarry", hard: 1, do(L, q) { L.rect(-9, -7, 19, 4, ROCK); L.rect(-8, -3, 17, 9, 0, DIRT); L.hole(-4, -1); L.hole(5, -1); spread(L, "cart", [[-2, 0], [4, 2]]); strew(L, q, q.rnd, ["rock", "rock", "logs", "crate"], 7); pack(L, q, q.level > 14 && q.rnd() < 0.5 ? ["dwarf", "dwarf"] : ["bandit", "bandit", "bowman"], 4); chest(L, q, 0, -1); } },
  };
  const LINES = ["Wolves took two sheep this week. They get bolder near the woods.", "Stay on the road and you'll live. Leave it and you'll have stories.", "The harvest is good. The tolls are not. Bandits, every bridge.", "My grandfather traded with the dwarves. North of Karrowgate, he said, behind the cairns.", "If the leaves turn gold in summer, turn around. That wood has owners.", "Gear from the old peoples works best together, they say. Two pieces, four pieces. Don't ask me why.", "There are old barrows about. The dead keep good things, and they keep them well."];
  const SECRETS = ["South of the Oakhollow road the pines grow close. A keep stands in there, with crows on every wall.", "The orcs cut their halls into the red rock, south of the downs. Go in by the gate, there is no other way.", "A mere lies between the three cities. Walk its islands and you reach the king of the trolls.", "Under every hall there is a deeper one. Find the stairs.", "West of the northern river the moor turns pale. The Lich counts his subjects there.", "Beyond the bay the sand hides a city, and under the city a maze."];

  // ---- the new domains ---- (dwarves, outlaws, and the city of the elves)
  const DO = PLACES.DO;
  Object.assign(DO, {
    cairns(L, q, rnd) { for (const [x, y] of [[-6, -3], [-2, -4], [5, -3], [8, 2], [-7, 3]]) spread(L, "menhir", [[x, y]]); strew(L, q, rnd, ["rock", "rock", "menhir", "tree"], 9); lay(L, "bones", [[3, 3]]); },
    goats(L, q, rnd) { L.rect(-9, -4, 8, 2, ROCK); L.rect(3, 3, 8, 2, ROCK); lay(L, "sheep", [[-5, 1], [4, -2], [7, -4], [-2, 4]]); L.house(4, -8, 6, 4, "slate"); strew(L, q, rnd, ["rock", "tree", "hay"], 7); },
    oreworks(L, q, rnd) { L.hole(-7, -3); L.hole(5, -3); L.molten(-14, -10, 28, 20); L.rect(-3, 4, 7, 2, WATER); spread(L, "furnace", [[-1, -4], [3, -4]]); spread(L, "cart", [[-5, 1], [7, 2]]); spread(L, "anvil", [[1, 0]]); strew(L, q, rnd, ["rock", "crate", "logs", "cart"], 8); L.prop("tower", 10, -3); },
    chasm(L, q, rnd) { for (let y = -9; y < 10; y++) for (let x = -2; x < 3; x++) if (L.get(x, y) === 0 && !L.onRoad(x, y)) L.set(x, y, WATER); L.rect(-3, 0, 7, 3, 0, WOOD); spread(L, "lamp", [[-4, -1], [4, -1], [-4, 3], [4, 3]]); strew(L, q, rnd, ["rock", "crate", "statue"], 6); },
    greatgate(L, q, rnd) { for (let x = -15; x <= 15; x++) if (Math.abs(x) > 2) { L.set(x, -5, WALL); L.set(x, -6, WALL); } L.rect(-2, -7, 5, 4, 0, STAIRS); for (const s of [-1, 1]) { L.rect(s * 4 - 1, -8, 3, 5, WALL); L.prop("statue", s * 7, -2); L.prop("statue", s * 11, -2); L.prop("fire", s * 4, 1); } lay(L, "banner", [[-6, -4], [6, -4]]); strew(L, q, rnd, ["rock", "crate", "rack"], 5); },
    // The city under the peak: a great street between halls of stone, forges and a canal of fire.
    khardum(L, q, rnd) {
      L.rect(-24, -11, 49, 22, 0, COBBLE); L.molten(-26, -13, 53, 26);
      for (const [x, y, w, h, s] of [[-23, -11, 9, 5], [-12, -11, 8, 5, "smith"], [6, -11, 10, 5, "tower"], [18, -10, 6, 4], [-23, 1, 7, 4], [-14, 1, 8, 4, "inn"], [6, 1, 8, 4], [16, 1, 8, 4, "smith"], [-22, 7, 8, 4], [12, 7, 8, 4]]) L.house(x, y, w, h, "slate", false, s);
      for (let x = -24; x <= 24; x++) if (Math.abs(x) > 3 && Math.abs(x) % 9 > 1) L.set(x, -4, WATER); // the canal, with bridges
      for (const x of [-20, -10, 10, 20]) for (const y of [-2]) L.prop("pillar", x, y); for (const [x, y] of [[-4, -8], [3, -8]]) L.prop("furnace", x, y); L.big("statue", 0, -9, 1, 1); spread(L, "anvil", [[-2, -6], [2, -6]]); spread(L, "lamp", [[-5, -1], [5, -1], [-5, 6], [5, 6]]); spread(L, "crate", [[-15, 6], [22, 6], [8, 6]]); spread(L, "cart", [[-8, 7]]); lay(L, "banner", [[-3, -10], [3, -10]]);
    },
    forgehall(L, q, rnd) { L.rect(-11, -7, 23, 15, 0, COBBLE); L.molten(-14, -10, 29, 21); for (const x of [-9, -5, 5, 9]) for (const y of [-4, 4]) if (!L.onRoad(x, y)) { L.set(x, y, 0); L.prop("pillar", x, y); } L.rect(-10, -7, 6, 2, WATER); L.rect(5, -7, 6, 2, WATER); L.big("throne", 0, -7, 3, 1); L.prop("anvil", -3, -5); L.prop("anvil", 3, -5); lay(L, "banner", [[-3, -8], [3, -8]]); spread(L, "furnace", [[-11, 0]]); },
    hanging(L, q, rnd) { L.big("greattree", 0, -3, 3, 2); spread(L, "cage", [[-4, -2], [4, -3]]); lay(L, "bones", [[-3, 1], [2, 2], [5, 0]]); strew(L, q, rnd, ["stump", "tree", "skulls"], 7); },
    thieves(L, q, rnd) { for (const [x, y] of [[-9, -4], [-4, -6], [4, -6], [9, -3], [-9, 3]]) L.big("tentbig", x, y, 3, 2); spread(L, "stall", [[-3, 0]]); spread(L, "stall2", [[3, 0]]); spread(L, "fire", [[0, 3]]); spread(L, "crate", [[6, 2], [7, 2], [-6, 5]]); strew(L, q, rnd, ["barrel", "crate", "logs", "rack"], 7); },
    smugglers(L, q, rnd) { L.blob(2, 0, 7, 4.5, WATER); L.rect(-6, -1, 5, 2, 0, WOOD); lay(L, "boat", [[1, 1], [5, -1]]); spread(L, "barrel", [[-7, -2], [-7, 2], [-8, 2]]); strew(L, q, rnd, ["reeds", "crate", "tree", "reeds"], 9); },
    bailey(L, q, rnd) { L.rect(-12, -6, 25, 13, 0, DIRT); gate(L, 0, 7, 10, "banner"); L.prop("tower", -10, -4); L.prop("tower", 10, -4); for (const [x, y] of [[-5, -3], [5, -3]]) L.big("tentbig", x, y, 3, 2); L.prop("fire", 0, 1); spread(L, "rack", [[-8, 2], [8, 2]]); spread(L, "crate", [[4, 4], [5, 4]]); },
    crowkeep(L, q, rnd) {
      L.rect(-15, -9, 31, 19, 0, COBBLE); for (let x = -15; x <= 15; x++) for (const y of [-9, 9]) if (!L.onRoad(x, y) && rnd() < 0.92) L.set(x, y, WALL); for (let y = -9; y <= 9; y++) for (const x of [-15, 15]) if (!L.onRoad(x, y) && rnd() < 0.9) L.set(x, y, WALL);
      for (const [x, y] of [[-15, -9], [15, -9], [-15, 9], [15, 9]]) L.rect(x - 1, y - 1, 3, 3, WALL); L.rect(-2, -10, 5, 3, 0, COBBLE);
      L.house(-12, -6, 8, 5, "slate", false, "tower"); L.house(6, -6, 7, 5, "slate", false, "inn"); L.big("throne", 0, 5, 3, 1); spread(L, "fire", [[-5, 2], [5, 2]]); spread(L, "cage", [[-12, 4], [-10, 4]]); spread(L, "crate", [[10, 5], [11, 5], [11, 4]]); spread(L, "rack", [[8, 1]]); lay(L, "banner", [[-3, 5], [3, 5]]); lay(L, "bones", [[2, 0], [-7, 5]]);
    },
    silverbough(L, q, rnd) {
      for (let x = -22; x <= 22; x++) for (const y of [0, 1]) if (L.get(x, y) === 0) L.set(x, y, 0, COBBLE); for (let y = -10; y <= 10; y++) for (const x of [-1, 0]) if (L.get(x, y) === 0) L.set(x, y, 0, COBBLE);
      L.big("greattree", 0, -5, 3, 2); for (const [x, y] of [[-17, -5], [-9, -7], [9, -7], [17, -5], [-14, 6], [-6, 8], [7, 8], [15, 6]]) L.big("treehouse", x, y, 3, 2);
      for (const [x, y, w, h] of [[-13, -4, 6, 4], [7, -4, 6, 4], [-21, 3, 5, 4], [17, 8, 5, 3]]) if (!L.onRoad(x, y) && !L.onRoad(x + w, y + h) && !L.get(x, y)) L.house(x, y, w, h, "leaf");
      L.blob(4, 5, 3, 2, WATER); for (let x = -20; x <= 20; x += 5) spread(L, "lantern", [[x, -1], [x, 3]]); spread(L, "statue", [[-4, -2], [3, -2]]); strew(L, q, rnd, ["bloom", "bloom", "marble", "tree"], 16);
    },
  });
  // Where the stairs down are: [domain, place].
  const STAIRSDOWN = { moor: 4, fields: 5, spider: 5, swamp: 4, elf: 5, desert: 3, ash: 3, dwarf: 2, crow: 1 };

  Object.assign(PLACES, { WIDE, HIGH, LANDS, levelAt, ROADS, LOST, RIVERS, LAKES, CITIES, TOWNS, smalltown, STAY, STEPS, STAIRSDOWN });
})(typeof window === "undefined" ? globalThis : window);
