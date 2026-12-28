// The lie of the land: where every valley, pass, forest and stronghold is, and what stands in it.
// All of it is written by hand here; province.js turns it into tiles.
//
// A zone is a chain of places. at: the middle, r: how wide and high it is, d: how deep in the
// domain it lies (0 at the border, 1 at the ruler's seat), which decides who lives there and how
// strong they are. Between the places nothing is open: rock, forest or water, depending on the zone.
// LINKS are the ways between them, by number, with bends in between.
(function (root) {
  const Spell = root.Spell, W = Spell.World, { hash } = W;
  const { TREE, ROCK, FENCE, WATER, PROP, WALL, RUIN, RAIL } = W.KIND, { GRASS, DIRT, COBBLE, WOOD, CAVE, SAND, MUD, ASH, STAIRS, FURROW, WHEAT, GREENS } = W.GROUND;

  // ---- small helpers; all of them work around the middle of a place ----
  const around = (n, rx, ry, f, from) => { for (let k = 0; k < n; k++) { const a = (from || 0) + (k / n) * Math.PI * 2; f(Math.round(Math.cos(a) * rx), Math.round(Math.sin(a) * ry), k); } };
  const spread = (L, type, list) => { for (const [x, y] of list) if (L.get(x, y) === 0 && !L.onRoad(x, y)) L.prop(type, x, y); };
  const lay = (L, type, list) => { for (const [x, y] of list) L.deco(type, x, y); };
  // Things strewn over a place, away from the road.
  function strew(L, q, rnd, types, n) {
    for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) {
      const x = Math.round((rnd() * 2 - 1) * q.r[0]), y = Math.round((rnd() * 2 - 1) * q.r[1]);
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => L.get(x + a, y + b) !== 0 || L.onRoad(x + a, y + b))) continue;
      const t = types[Math.floor(rnd() * types.length)]; k++;
      if (t === "tree") L.set(x, y, TREE); else L.prop(t, x, y);
    }
  }
  function field(L, x, y, w, h, crop, gate) { // a fenced field; gate: the side its opening is on
    L.rect(x, y, w, h, 0, GRASS); L.rect(x + 1, y + 1, w - 2, h - 2, 0, crop);
    for (let i = 0; i < w; i++) { L.set(x + i, y, RAIL); L.set(x + i, y + h - 1, RAIL); }
    for (let j = 0; j < h; j++) { L.set(x, y + j, RAIL); L.set(x + w - 1, y + j, RAIL); }
    const m = Math.floor(w / 2), v = Math.floor(h / 2);
    for (const o of [0, 1]) L.set(...{ n: [x + m + o, y], s: [x + m + o, y + h - 1], w: [x, y + v + o], e: [x + w - 1, y + v + o] }[gate], 0);
  }
  // A wall of stakes across a passage that runs north to south, with a gate in the middle.
  function gate(L, x, y, half, type) {
    for (let i = -half; i <= half; i++) if (Math.abs(i) > 1 && L.get(x + i, y) === 0) L.set(x + i, y, type === "orcgate" ? FENCE : RUIN);
    for (const i of [-1, 0, 1]) L.set(x + i, y, 0);
    L.deco(type, x, y);
  }
  // The outline of a fallen building: walls with holes in them.
  function ruin(L, x, y, w, h, rnd, ground) {
    L.rect(x, y, w, h, 0, ground === undefined ? COBBLE : ground);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((!i || !j || i === w - 1 || j === h - 1) && rnd() < 0.68) L.set(x + i, y + j, RUIN);
    L.set(x + (w >> 1), y + h - 1, 0); L.set(x + (w >> 1) - 1, y + h - 1, 0);
  }

  // ---- the town of Lindenford ----
  // Drawn from its north-west corner. The wall follows the high ground above the river; four crooked
  // streets run from its gates to the market, and lanes tie the quarters together.
  const TOWN = { x: 166, y: 146, w: 49, h: 41 };
  const WALLS = [[7, 0], [39, 0], [48, 9], [48, 30], [39, 40], [20, 40], [9, 36], [0, 27], [0, 8]];
  const inTown = (x, y) => { let c = false; for (let i = 0, j = WALLS.length - 1; i < WALLS.length; j = i++) { const [a, b] = WALLS[i], [u, v] = WALLS[j]; if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };
  function town(L) {
    const { w, h } = TOWN;
    for (let y = -3; y < h + 3; y++) for (let x = -3; x < w + 3; x++) if ([[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => inTown(x + a, y + b))) L.set(x, y, 0, GRASS);
    WALLS.forEach(([a, b], i) => { const [u, v] = WALLS[(i + 1) % WALLS.length], n = Math.max(Math.abs(u - a), Math.abs(v - b)); let py = b; for (let k = 0; k <= n; k++) { const x = Math.round(a + ((u - a) * k) / n), y = Math.round(b + ((v - b) * k) / n); L.set(x, y, WALL); if (y !== py) L.set(x, py, WALL); py = y; } });
    for (const [x, y] of [...WALLS, [20, 0], [26, 0], [0, 16], [0, 22], [48, 14], [48, 20], [27, 40], [33, 40]]) L.rect(x - 1, y - 1, 3, 3, WALL); // towers
    for (const [pts, r, g] of [[[[12, 20], [11, 11], [22, 10.5]], 1, DIRT], [[[25, 11], [37, 10.5], [38.5, 18]], 1, DIRT], [[[12, 20], [12, 31], [28, 31.5]], 1, DIRT], [[[30, 31], [39, 31], [38.5, 18]], 1, DIRT], [[[23.5, -4], [23.5, 8], [25, 15]], 1.5, COBBLE], [[[26, 24], [29, 31], [30.5, 44]], 1.5, COBBLE], [[[-4, 19.5], [10, 20], [18, 20]], 1.5, COBBLE], [[[33, 19], [48, 17.5], [55, 17.5]], 1.5, COBBLE]]) L.way(pts, r, g);
    for (let y = 12; y < 27; y++) for (let x = 15; x < 36; x++) if (((x - 25) / 9.6) ** 2 + ((y - 19.5) / 6.8) ** 2 < 1) L.set(x, y, 0, COBBLE); // the market
    L.house(12, 3, 8, 6, "slate", false, "tower"); // the chapel
    L.house(27, 2, 9, 6, "red", false, "inn"); L.house(37, 4, 5, 4, "blue"); L.house(41, 10, 6, 5, "straw"); L.house(3, 12, 6, 5, "red", true); // the last one is yours
    L.house(13, 12, 5, 4, "straw"); L.house(41, 20, 6, 5, "red"); L.house(3, 22, 7, 5, "slate", false, "smith"); L.house(14, 26, 6, 4, "blue"); L.house(13, 33, 7, 4, "red"); L.house(22, 34, 6, 4, "straw"); L.house(33, 34, 6, 4, "slate"); L.house(32, 25, 5, 4, "straw"); L.house(41, 27, 5, 4, "blue"); L.house(5, 5, 5, 4, "straw");
    L.portals.push({ x: 6 + L.ox, y: 17.35 + L.oy, to: "home", tx: 6, ty: 6.6 });
    L.thing("elder", 10, 17); L.thing("well", 25, 20); L.set(25, 19, PROP); L.thing("waystone", 30, 17, { id: "town" });
    for (const [t, x, y] of [["stall", 19, 16], ["stall2", 23, 14], ["stall2", 20, 23], ["stall", 31, 23], ["stall", 27, 14], ["statue", 28, 21], ["lamp", 16, 18], ["lamp", 34, 17], ["lamp", 17, 22], ["lamp", 34, 21], ["lamp", 21, 5], ["lamp", 26, 9], ["lamp", 27, 29], ["lamp", 32, 32], ["lamp", 5, 21], ["lamp", 42, 19], ["bench", 22, 21], ["bench", 26, 23],
      ["anvil", 10, 25], ["barrel", 10, 27], ["crate", 2, 27], ["barrel", 36, 8], ["barrel", 35, 9], ["crate", 27, 9], ["cart", 43, 16], ["crate", 40, 29], ["hay", 45, 25], ["hay", 21, 29], ["barrel", 20, 36], ["logs", 3, 18], ["grave", 14, 2], ["grave", 17, 2], ["grave", 9, 3], ["scarecrow", 17, 30]]) if (!L.get(x, y)) L.prop(t, x, y);
    for (const [x, y, a, b] of [[14, 30, 7, 2], [32, 29, 6, 1], [4, 9, 6, 2]]) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (!L.get(x + i, y + j) && !L.onRoad(x + i, y + j)) L.set(x + i, y + j, 0, GREENS); // kitchen gardens
    for (const [x, y] of [[21, 2], [20, 11], [44, 8], [2, 10], [7, 29], [21, 26], [30, 12], [41, 34], [36, 37], [25, 38], [35, 12], [10, 32], [46, 18], [39, 24], [31, 10], [45, 31]]) if (!L.get(x, y) && !L.onRoad(x, y)) L.set(x, y, TREE);
    // the harbour, between the wall and the river
    L.house(50, 5, 5, 4, "straw", false, "barn"); L.house(50, 24, 5, 4, "slate", false, "barn");
    for (const [t, x, y] of [["crate", 50, 10], ["crate", 51, 10], ["barrel", 50, 12], ["crate", 50, 21], ["logs", 51, 30], ["lamp", 51, 14], ["lamp", 51, 21]]) if (!L.get(x, y)) L.prop(t, x, y);
    L.folk(22, 17, 1, "Baker", ["Bread from our own wheat. The fields south of the wall feed the whole valley.", "If you go out, go with a full flask. The well is free."]);
    L.folk(31, 9, 2, "Innkeeper", ["Travellers used to come through all four passes. Now I pour for the guards.", "Goldenwood is worth seeing, they say. Nobody says it twice."]);
    L.folk(9, 28, 3, "Smith", ["Orc steel comes out of the Red Canyon. They have a smelter in the rock, deep behind their gate.", "Their warlord sits at the very back. You go through the yard, the caves and the upper ward first."]);
    L.folk(21, 4, 4, "North guard", ["The north road enters Hushwood. Stay on the path, and turn back when the webs get thick."]);
    L.folk(33, 38, 4, "South guard", ["Farms first, then the Sunstair. The desert below it is no place for a beginner."]);
    L.folk(2, 21, 4, "West guard", ["West takes you up Greywind Pass to the Pale Moor. The road that bends south ends at the orcs.", "Orcs don't live in camps. They live in the mountain."]);
    L.folk(45, 19, 4, "East guard", ["Orcs burned the farm by the eastern pass. If you clear it, the road is ours again.", "Past Eastwatch it is all water and trolls. Mind the boards."]);
  }

  // ---- the valley around it ---- (these use tiles of the whole map)
  function valley(L, rnd) {
    // farmland west and south of the walls
    field(L, 142, 152, 11, 11, WHEAT, "s"); field(L, 154, 150, 10, 12, GREENS, "s"); field(L, 141, 171, 11, 10, FURROW, "n"); field(L, 153, 171, 11, 12, WHEAT, "n");
    field(L, 168, 191, 18, 9, WHEAT, "e"); field(L, 194, 191, 15, 9, GREENS, "w"); field(L, 170, 203, 14, 9, FURROW, "e"); field(L, 196, 211, 12, 7, WHEAT, "n");
    L.house(145, 145, 7, 4, "straw"); L.house(154, 184, 6, 4, "straw"); L.house(198, 203, 7, 4, "straw"); L.house(207, 203, 8, 5, "red", false, "barn"); L.house(155, 143, 7, 4, "red", false, "barn");
    L.big("windmill", 188, 206, 3, 2); L.big("windmill", 160, 192, 3, 2);
    spread(L, "scarecrow", [[147, 157], [158, 156], [177, 195], [201, 195], [176, 207]]); spread(L, "hay", [[162, 148], [206, 209], [216, 209], [163, 186], [195, 208]]); spread(L, "cart", [[194, 201], [152, 167], [217, 201]]);
    // across the river: a pasture, an orchard and a mill pond
    field(L, 229, 146, 17, 13, GRASS, "s"); field(L, 230, 172, 14, 11, GRASS, "n");
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) L.set(232 + i * 2, 174 + j * 2, TREE);
    lay(L, "cow", [[233, 150], [239, 153], [242, 149]]); lay(L, "sheep", [[235, 155], [231, 153], [243, 154]]);
    L.house(231, 140, 6, 4, "straw"); L.house(239, 139, 8, 5, "red", false, "barn");
    for (const x of [216, 217, 218, 219]) for (const y of [157, 158, 176, 177]) L.set(x, y, 0, WOOD); // landings
    lay(L, "boat", [[222, 159], [223, 178]]); spread(L, "crate", [[216, 156], [216, 178]]); spread(L, "barrel", [[215, 175]]);
    L.folk(150, 165, 5, "Farmer", ["We plant right up to the rock. There is no other flat land for a day's walk.", "The old mine lies behind my fields. We don't dig there any more. Something digs back."]);
    L.folk(192, 189, 6, "Miller", ["Four mountains around us and one river through. The river goes to the trolls, poor thing."]);
    L.folk(236, 162, 5, "Herder", ["I count my cows twice a day since the orcs came down the pass."]);
    // the farm the orcs took
    ruin(L, 250, 152, 8, 6, rnd, DIRT); ruin(L, 246, 171, 7, 5, rnd, DIRT); field(L, 256, 170, 10, 8, FURROW, "n");
    spread(L, "fire", [[252, 161]]); spread(L, "totem", [[247, 161], [257, 161]]); spread(L, "cage", [[259, 157]]); spread(L, "crate", [[255, 160], [254, 160]]); lay(L, "bones", [[250, 163], [255, 163]]); lay(L, "banner", [[249, 158]]);
    L.pack("orc", [[251, 163], [254, 154], [249, 173], [258, 163]], 4); L.pack("brute", [[253, 158]], 7); L.pack("orc", [[241, 166]], 3);
    L.thing("chest", 254, 153, { id: "camp", loot: { runes: [[3, 1]], gear: ["axe"], level: 6 } });
    L.places.push(["The burnt farm", 245, 150, 267, 180]);
    // the old graveyard, on its hill in the northern wood
    L.blob(174, 127, 13, 8, 0); L.way([[190, 133], [182, 131], [174, 129]], 1.2, DIRT);
    for (const [x, y, w, h] of [[164, 121, 8, 1], [177, 121, 7, 1], [164, 121, 1, 5], [184, 121, 1, 6], [164, 132, 6, 1], [178, 133, 5, 1]]) L.rect(x, y, w, h, RUIN);
    spread(L, "grave", [[167, 124], [170, 124], [173, 123], [178, 124], [181, 124], [168, 128], [171, 130], [181, 129], [177, 130]]); L.big("crypt", 174, 121, 3, 2);
    L.pack("skeleton", [[168, 126], [172, 126], [179, 126], [180, 131]], 2); L.pack("guard", [[175, 125]], 5);
    L.thing("chest", 176, 123, { id: "graveyard", loot: { runes: [[1, 2]], gear: ["helm"], level: 3 } });
    L.places.push(["The old graveyard", 162, 119, 187, 135]);
    // a glade nobody has a path to
    L.blob(232, 125, 7, 5, 0); L.way([[232, 128], [227, 133], [228, 142]], 0.9, null);
    L.thing("chest", 233, 122, { id: "glade", loot: { runes: [[0, 2]], gear: ["ring"], level: 2 } }); lay(L, "mushrooms", [[230, 124], [235, 126], [229, 126]]); spread(L, "menhir", [[236, 123], [228, 123]]);
    L.places.push(["Hidden glade", 225, 119, 239, 131]);
    // the old mine in the western cliff
    L.blob(150, 200, 9, 5, 0, DIRT); L.rect(143, 189, 14, 7, ROCK); L.rect(148, 196, 4, 2, 0, DIRT); L.way([[150, 199], [160, 199], [166, 189]], 1.2, DIRT);
    L.portals.push({ x: 150 + 0, y: 196.4, to: "cave", tx: 8.5, ty: 37.2 }); L.mouth = { x: 150, y: 197 };
    spread(L, "cart", [[154, 198]]); spread(L, "logs", [[145, 199], [146, 202]]); spread(L, "lamp", [[153, 197]]); spread(L, "crate", [[146, 198]]);
    L.pack("skeleton", [[146, 201], [155, 202]], 3); L.places.push(["The old mine", 141, 190, 160, 206]);
    // a shrine, a lone stone, and the dead on the road
    L.big("statue", 152, 138, 1, 1); around(6, 4, 3, (x, y) => L.set(152 + x, 138 + y, RUIN)); L.set(152, 141, 0); L.thing("chest", 150, 137, { id: "shrine", loot: { runes: [[1, 11]], gear: [null], level: 3 } });
    L.pack("skeleton", [[156, 140]], 2); L.pack("skeleton", [[199, 124], [215, 134], [212, 222], [240, 134], [186, 141]], 1); L.pack("skeleton", [[224, 205], [225, 206]], 3);
    spread(L, "menhir", [[210, 128], [180, 138], [247, 190]]); spread(L, "reeds", [[226, 193], [229, 209], [252, 198], [243, 208], [224, 199]]); spread(L, "logs", [[201, 118], [196, 130]]); spread(L, "bench", [[194, 187]]);
    for (const [x, y, t] of [[193, 143, "North: Hushwood. Level 13 and up. Do not leave the path."], [163, 163, "West: Greywind Pass and the Pale Moor, level 6 and up. South-west: the Red Canyon, level 9 and up."], [225, 163, "East: Eastwatch and Trollmire. Level 19 and up."], [193, 188, "South: farms, then the Sunstair and the Sunken Sands. Level 28 and up."]]) L.thing("sign", x, y, { text: [t] });
  }
  // Roads of the valley, before anything is built: [points, width].
  const ROADS = [
    [[196.5, 188], [191, 200], [193, 214], [205, 224], [210, 236], [214, 246]], [[189.5, 143], [190.5, 130], [194, 116], [189, 102], [188, 88]],
    [[163, 165.5], [150, 166], [139, 158], [128, 150], [112, 144]], [[158, 166.5], [152.8, 170], [152.5, 184], [146, 186], [138, 200], [126, 208], [120, 214]],
    [[219, 163.5], [232, 165], [250, 165], [268, 166], [288, 164]],
  ];
  const RIVER = [[224, 6], [226, 24], [220, 48], [222, 70], [214, 96], [219, 118], [224, 140], [222, 160], [223, 182], [234, 196], [250, 203], [270, 202], [290, 196], [304, 178]];

  // ---- the domains ----
  // who: from which depth on which creatures live there; fill: what lies between the places.
  const DOMAINS = {
    moor: { fill: ROCK, path: DIRT, wild: "ghoul", who: [[0, ["skeleton", "skeleton"]], [0.25, ["ghoul", "ghoul", "skeleton"]], [0.5, ["ghoul", "guard", "ghoul"]], [0.8, ["ghoul", "guard", "ghoul", "guard", "ghoul"]]],
      rooms: [
        { n: "Greywind Heath", at: [106, 142], r: [17, 13], d: 0, do: "heath" }, { n: "The shepherd's ruin", at: [84, 164], r: [14, 9], d: 0.15, do: "cottage" }, { n: "The singing stones", at: [92, 116], r: [14, 11], d: 0.3, do: "stones" },
        { n: "Hollow mere", at: [56, 146], r: [16, 12], d: 0.45, do: "mere" }, { n: "The barrow downs", at: [62, 112], r: [17, 12], d: 0.65, do: "barrows" }, { n: "The road of the dead", at: [32, 128], r: [11, 13], d: 0.85, do: "deadroad" }, { n: "The Lich's barrow", at: [32, 96], r: [14, 10], d: 1, do: "tomb" },
      ], links: [[0, 1], [0, 2, [104, 126]], [1, 3, [70, 160]], [2, 4], [3, 4], [3, 5], [5, 6]] },
    fields: { fill: ROCK, path: DIRT, wild: "orc", who: [[0, ["orc", "orc"]], [0.2, ["orc", "orcguard", "orc"]], [0.45, ["orcguard", "orcguard", "shaman"]], [0.8, ["orcguard", "shaman", "orcguard", "brute", "orcguard"]]],
      rooms: [
        { n: "The border hills", at: [116, 216], r: [13, 9], d: 0, do: "border" }, { n: "The broken watch", at: [96, 232], r: [13, 9], d: 0.15, do: "watch" }, { n: "The dust road", at: [134, 250], r: [11, 11], d: 0.2, do: "dust" }, { n: "The slave quarry", at: [104, 268], r: [15, 10], d: 0.35, do: "quarry" },
        { n: "The lower yard", at: [66, 260], r: [15, 9], d: 0.5, do: "yard", shut: true }, { n: "The smelter caves", at: [42, 286], r: [13, 8], d: 0.65, do: "smelter", shut: true }, { n: "The barracks caves", at: [34, 262], r: [9, 10], d: 0.75, do: "barracks", shut: true }, { n: "The upper ward", at: [48, 236], r: [16, 7], d: 0.88, do: "ward", shut: true }, { n: "The Warlord's hall", at: [46, 210], r: [17, 9], d: 1, do: "hall" },
      ], links: [[0, 1], [0, 2, [126, 232]], [1, 3, [98, 250]], [2, 3], [3, 4, [88, 282], [68, 282], [68, 272]], [4, 5, [58, 276]], [4, 6], [5, 6, [30, 278]], [6, 7, [32, 246]], [7, 8, [46, 224]]] },
    spider: { fill: TREE, path: DIRT, wild: "spider", who: [[0, ["spider"]], [0.2, ["spider", "spider"]], [0.45, ["spider", "spitter", "spider"]], [0.8, ["spider", "spitter", "spider", "spitter", "spider"]]],
      rooms: [
        { n: "The forest's edge", at: [188, 86], r: [14, 8], d: 0, do: "edge" }, { n: "The woodcutters' camp", at: [158, 82], r: [12, 8], d: 0.15, do: "cutters" }, { n: "The old ford", at: [220, 74], r: [13, 8], d: 0.25, do: "ford" }, { n: "The webbed dell", at: [146, 54], r: [13, 10], d: 0.5, do: "webs" }, { n: "The drowned clearing", at: [246, 48], r: [12, 10], d: 0.45, do: "drowned" },
        { n: "The cocoon grove", at: [184, 56], r: [13, 9], d: 0.65, do: "cocoons" }, { n: "The silk ravine", at: [204, 28], r: [13, 8], d: 0.85, do: "webs" }, { n: "The Queen's nest", at: [164, 24], r: [16, 9], d: 1, do: "nest" },
      ], links: [[0, 1, [172, 90]], [0, 2, [204, 84]], [1, 3, [146, 72]], [2, 4, [236, 62]], [3, 5, [166, 46]], [2, 5, [204, 62]], [5, 6, [200, 44]], [4, 6, [232, 28]], [6, 7, [184, 20]]] },
    swamp: { fill: WATER, path: DIRT, wild: "troll", who: [[0, ["troll"]], [0.2, ["troll", "hag"]], [0.5, ["troll", "troll", "hag"]], [0.8, ["troll", "hag", "troll", "troll"]]],
      rooms: [
        { n: "Eastwatch landing", at: [288, 164], r: [12, 9], d: 0, do: "landing" }, { n: "The reed flats", at: [314, 146], r: [13, 8], d: 0.2, do: "reeds" }, { n: "The sunken village", at: [318, 188], r: [15, 10], d: 0.35, do: "village" }, { n: "The hag's pools", at: [344, 134], r: [12, 8], d: 0.55, do: "pools" }, { n: "Bone island", at: [350, 172], r: [12, 9], d: 0.6, do: "bones" }, { n: "The dam", at: [374, 150], r: [9, 9], d: 0.8, do: "dam" }, { n: "The Troll king's hall", at: [374, 192], r: [14, 12], d: 1, do: "trollhall" },
      ], links: [[0, 1], [0, 2, [300, 180]], [1, 3], [2, 4, [336, 184]], [3, 5], [4, 5], [5, 6, [380, 170]]] },
    elf: { fill: TREE, path: COBBLE, wild: "elf", who: [[0, ["elf"]], [0.2, ["elf", "archer"]], [0.45, ["elf", "archer", "elf"]], [0.7, ["elf", "archer", "elf", "archer"]]],
      rooms: [
        { n: "The silver glade", at: [286, 52], r: [13, 9], d: 0, do: "glade" }, { n: "The lantern road", at: [312, 28], r: [13, 8], d: 0.25, do: "lanterns" }, { n: "The southern steps", at: [306, 92], r: [13, 9], d: 0.2, do: "steps" }, { n: "Elmwatch", at: [346, 24], r: [14, 9], d: 0.5, do: "watchers" }, { n: "The terraces", at: [344, 98], r: [15, 9], d: 0.5, do: "terraces" }, { n: "The moon gardens", at: [376, 62], r: [10, 14], d: 0.75, do: "gardens" }, { n: "The Golden court", at: [336, 62], r: [15, 9], d: 1, do: "court" },
      ], links: [[0, 1, [296, 38]], [0, 2, [290, 74]], [1, 3], [2, 4], [3, 5, [366, 38]], [4, 5, [366, 86]], [5, 6]] },
    desert: { fill: ROCK, path: null, wild: "minotaur", who: [[0, ["minotaur"]], [0.2, ["minotaur", "priest"]], [0.5, ["minotaur", "priest", "minotaur"]], [0.8, ["minotaur", "priest", "minotaur", "priest"]]],
      rooms: [
        { n: "The foot of the Sunstair", at: [214, 252], r: [14, 8], d: 0, do: "stairfoot" }, { n: "The dune sea", at: [250, 262], r: [22, 11], d: 0.2, do: "dunes" }, { n: "The oasis", at: [204, 284], r: [16, 11], d: 0.3, do: "oasis" }, { n: "The buried city", at: [268, 290], r: [20, 11], d: 0.5, do: "city" }, { n: "The valley of idols", at: [310, 262], r: [15, 10], d: 0.7, do: "idols" }, { n: "The temple court", at: [326, 288], r: [12, 9], d: 0.85, do: "forecourt", shut: true }, { n: "Asterion's labyrinth", at: [363, 280], r: [18, 20], d: 1, do: "labyrinth" },
      ], links: [[0, 1], [0, 2, [206, 268]], [1, 3], [2, 3, [236, 288]], [1, 4, [286, 256]], [3, 5], [4, 5], [5, 6]] },
    ash: { fill: ROCK, path: null, wild: "imp", who: [[0, ["imp"]], [0.2, ["imp", "imp"]], [0.4, ["demon", "imp"]], [0.6, ["demon", "imp", "demon"]], [0.9, ["demon", "demon"]]],
      rooms: [
        { n: "The cinder gap", at: [68, 70], r: [13, 8], d: 0, do: "cinder" }, { n: "The burnt wood", at: [102, 64], r: [14, 10], d: 0.2, do: "burntwood" }, { n: "The ember flats", at: [112, 32], r: [13, 12], d: 0.4, do: "embers" }, { n: "The demon pits", at: [80, 22], r: [14, 9], d: 0.6, do: "pits" }, { n: "The obsidian stair", at: [54, 42], r: [10, 8], d: 0.8, do: "obsidian" }, { n: "The Dragon's lair", at: [27, 30], r: [16, 14], d: 1, do: "lair" },
      ], links: [[0, 1], [1, 2, [114, 48]], [2, 3, [98, 22]], [3, 4, [62, 28]], [4, 5]] },
  };
  // Passes between the domains: [zone, place, zone, place, bends].
  const PASSES = [["moor", 4, "ash", 0, [64, 92]], ["swamp", 3, "elf", 2, [334, 118], [318, 106]], ["spider", 4, "elf", 0, [266, 52]], ["fields", 2, "desert", 2, [150, 268], [176, 280]]];

  // ---- what stands in each place ---- (L is moved to its middle; q is the place)
  const DO = {
    heath(L, q, rnd) { strew(L, q, rnd, ["menhir", "tree", "tree", "rock"], 12); lay(L, "bones", [[6, 5]]); },
    cottage(L, q, rnd) { ruin(L, -7, -5, 7, 5, rnd, DIRT); ruin(L, 3, -4, 6, 5, rnd, DIRT); field(L, -4, 3, 9, 5, FURROW, "n"); strew(L, q, rnd, ["tree", "rock", "hay"], 6); },
    stones(L, q, rnd) { around(11, 8, 6, (x, y) => { L.set(x, y, 0); L.prop("menhir", x, y); }); L.prop("altar", 0, -1); strew(L, q, rnd, ["rock", "tree"], 6); },
    mere(L, q, rnd) { L.blob(-4, 1, 7, 4.5, WATER); L.blob(8, -5, 3.5, 2.5, WATER); strew(L, q, rnd, ["reeds", "tree", "reeds", "rock"], 14); lay(L, "boat", [[-1, 2]]); },
    barrows(L, q, rnd) { for (const [x, y] of [[-10, -6], [-3, -7], [6, -6], [-11, 3], [9, 3], [2, 6]]) if (!L.onRoad(x, y)) L.big("barrow", x, y, 5, 3); strew(L, q, rnd, ["grave", "menhir"], 8); lay(L, "bones", [[-2, 0], [5, 1]]); },
    deadroad(L, q, rnd) { for (let y = -10; y <= 10; y += 4) for (const x of [-4, 4]) if (L.get(x, y) === 0) L.prop("menhir", x, y); strew(L, q, rnd, ["grave", "grave", "candles"], 9); lay(L, "bones", [[-1, 4], [2, -3], [-2, -7]]); },
    // chambers cut into the rock, one behind the other
    tomb(L, q, rnd) {
      L.rect(-13, -9, 27, 19, WALL, COBBLE); L.rect(-12, -8, 25, 7, 0, COBBLE); L.rect(-12, 1, 11, 8, 0, COBBLE); L.rect(1, 1, 12, 8, 0, COBBLE); L.rect(-1, 5, 2, 2, 0, COBBLE); L.rect(-9, -1, 3, 2, 0, STAIRS); L.rect(8, -1, 3, 2, 0, STAIRS); L.rect(-3, -1, 1, 1, WALL);
      L.rect(-1, 8, 3, 8, 0, COBBLE); L.rect(-1, 7, 2, 3, 0, COBBLE);
      for (const [x, y] of [[-10, 3], [-7, 3], [-10, 6], [4, 3], [7, 3], [10, 3], [10, 6]]) L.prop("coffin", x, y);
      for (const [x, y] of [[-10, -7], [-5, -7], [5, -7], [10, -7], [-4, -4], [4, -4]]) L.prop("candles", x, y); L.prop("altar", 0, -6);
    },
    border(L, q, rnd) { ruin(L, -8, -5, 7, 5, rnd, DIRT); strew(L, q, rnd, ["rock", "rock", "skulls", "tree"], 9); lay(L, "banner", [[5, -4]]); lay(L, "bones", [[3, 3]]); },
    watch(L, q, rnd) { ruin(L, -4, -6, 8, 6, rnd); L.prop("tower", 7, -3); strew(L, q, rnd, ["rock", "skulls", "crate"], 7); lay(L, "banner", [[-7, 1]]); },
    dust(L, q, rnd) { strew(L, q, rnd, ["rock", "rock", "cart", "skulls", "spike"], 9); lay(L, "bones", [[-4, 4], [5, -5]]); },
    quarry(L, q, rnd) { for (const [x, y, a, b] of [[-9, -5, 4, 2.4], [8, 4, 3.4, 2.2]]) L.blob(x, y, a, b, ROCK); for (const [x, y] of [[-3, -6], [1, -7], [5, -6]]) L.prop("cage", x, y); strew(L, q, rnd, ["cart", "rock", "rock", "crate", "logs"], 10); L.prop("tower", 11, -5); L.hole(-8, -8); },
    // The stronghold: a gate between cliffs, a yard, two caves, an upper ward and the hall behind it.
    yard(L, q, rnd) {
      gate(L, 2, 12, 5, "orcgate"); for (const s of [-1, 1]) L.stand("tower", 2 + s * 5, 14);
      L.prop("fire", -4, 1); L.prop("fire", 7, 0); for (const [x, y] of [[-9, -4], [-2, -6], [6, -6]]) L.hole(x, y - 2); lay(L, "banner", [[-6, -6], [2, -6]]);
      spread(L, "rack", [[-1, -4], [9, -3], [-10, 2]]); spread(L, "totem", [[-1, 7], [6, 7]]); spread(L, "cage", [[11, 2], [11, 4]]); spread(L, "skulls", [[-8, 5], [4, 5]]); spread(L, "crate", [[10, -4], [-12, 0]]);
    },
    smelter(L, q, rnd) { L.rect(-10, -4, 5, 2, WATER); L.rect(5, 3, 6, 2, WATER); L.molten(-12, -6, 26, 14); spread(L, "furnace", [[-2, -5], [3, -5]]); spread(L, "anvil", [[-2, -1], [4, -1]]); spread(L, "cart", [[8, -3], [-5, 4]]); spread(L, "rack", [[0, 4]]); strew(L, q, rnd, ["rock", "crate"], 5); },
    barracks(L, q, rnd) { for (const y of [-7, -3, 1, 5]) for (const x of [-6, 5]) spread(L, "furs", [[x, y]]); spread(L, "fire", [[1, 1]]); spread(L, "rack", [[-3, -8], [3, -8]]); lay(L, "bones", [[-2, 4], [2, -4]]); },
    ward(L, q, rnd) { for (const [x, y] of [[-11, -4], [10, -4]]) L.prop("tower", x, y); L.prop("fire", -5, 1); L.prop("fire", 6, 1); spread(L, "totem", [[-6, -4], [3, -4]]); lay(L, "banner", [[-8, -5], [6, -5]]); spread(L, "skulls", [[-9, 3], [1, 4], [11, 2]]); spread(L, "rack", [[8, -4], [12, -1]]); gate(L, -2, -9, 5, "orcgate"); },
    hall(L, q, rnd) { L.rect(-9, -5, 19, 11, 0, COBBLE); for (const x of [-8, -4, 5, 9]) for (const y of [-3, 3]) { L.set(x, y, 0); L.prop("pillar", x, y); } L.big("throne", 0, -6, 3, 1); L.prop("fire", -6, 0); L.prop("fire", 7, 0); lay(L, "banner", [[-5, -6], [5, -6], [-10, -5], [10, -5]]); spread(L, "skulls", [[-2, -5], [3, -5], [-12, 0], [13, 1]]); lay(L, "bones", [[-3, 4], [4, 2]]); },
    edge(L, q, rnd) { strew(L, q, rnd, ["tree", "stump", "mushroomy", "rock"], 11); lay(L, "web", [[8, -4]]); },
    cutters(L, q, rnd) { L.house(-8, -6, 6, 4, "straw"); L.house(3, -6, 6, 4, "straw"); spread(L, "logs", [[-1, -3], [-9, 1], [8, 1]]); strew(L, q, rnd, ["stump", "stump", "logs", "cart"], 9); lay(L, "web", [[-5, -1], [6, 4]]); spread(L, "cocoon", [[4, 0]]); },
    ford(L, q, rnd) { strew(L, q, rnd, ["rock", "reeds", "tree", "stump"], 9); lay(L, "web", [[-7, -3]]); },
    webs(L, q, rnd) { strew(L, q, rnd, ["cocoon", "tree", "cocoon", "stump"], 12); for (let k = 0; k < 7; k++) lay(L, "web", [[Math.round((rnd() * 2 - 1) * 9), Math.round((rnd() * 2 - 1) * 6)]]); },
    drowned(L, q, rnd) { L.blob(-3, 3, 6, 3.4, WATER); L.blob(6, -4, 3.4, 2.6, WATER); strew(L, q, rnd, ["reeds", "stump", "cocoon", "tree"], 10); lay(L, "web", [[4, 4], [-6, -4]]); },
    cocoons(L, q, rnd) { strew(L, q, rnd, ["cocoon", "cocoon", "tree"], 14); lay(L, "web", [[-6, -3], [5, 3], [7, -4], [-3, 5]]); lay(L, "bones", [[1, 2]]); },
    nest(L, q, rnd) { L.ring(0, 0, 21, 14, 14, 8, ROCK, true); around(12, 13, 7, (x, y) => { if (L.get(x, y) === 0 && !L.onRoad(x, y)) L.prop("cocoon", x, y); }); L.big("eggs", -4, -5, 3, 2); L.big("eggs", 4, -6, 3, 2); L.big("eggs", -9, 1, 3, 2); for (const p of [[-3, 0], [3, 2], [0, -3], [7, -1], [-6, 4], [8, 4], [-8, -2], [11, 1], [-11, 4], [2, 6], [-3, -6]]) lay(L, "web", [p]); lay(L, "bones", [[2, 5], [-2, 3]]); },
    landing(L, q, rnd) { ruin(L, -7, -6, 7, 5, rnd); L.prop("tower", 4, -4); spread(L, "lamp", [[-3, 1], [8, -1]]); strew(L, q, rnd, ["reeds", "crate", "barrel", "tree"], 9); lay(L, "boat", [[2, 8]]); },
    reeds(L, q, rnd) { strew(L, q, rnd, ["reeds", "reeds", "tree", "stump"], 16); lay(L, "bones", [[3, 2]]); },
    village(L, q, rnd) { for (const [x, y] of [[-10, -4], [-3, -6], [6, -5], [9, 3], [-7, 5]]) if (!L.onRoad(x, y)) L.big("stilts", x, y, 3, 2); strew(L, q, rnd, ["reeds", "barrel", "tree", "crate"], 10); lay(L, "boat", [[0, 8], [-13, 1]]); },
    pools(L, q, rnd) { for (const [x, y] of [[-6, -3], [5, 3], [6, -4]]) L.blob(x, y, 2.6, 1.8, WATER); L.big("hut", 0, -5, 3, 2); L.prop("cauldron", 0, 0); strew(L, q, rnd, ["mushroomy", "tree", "skulls", "reeds"], 10); },
    bones(L, q, rnd) { L.big("ribs", -4, -4, 5, 2); L.big("ribs", 5, 3, 5, 2); strew(L, q, rnd, ["skulls", "tree", "rock"], 9); lay(L, "bones", [[0, 0], [-6, 3], [3, -5], [8, -1]]); },
    dam(L, q, rnd) { spread(L, "logs", [[-6, -5], [-3, -6], [0, -6], [3, -6], [6, -5], [-7, 0], [7, 1]]); L.big("hut", -4, 3, 3, 2); strew(L, q, rnd, ["reeds", "stump", "skulls"], 7); },
    trollhall(L, q, rnd) { for (const [x, y] of [[-11, -8], [11, -8], [-11, 8], [11, 8], [0, -11]]) L.blob(x, y, 4, 2.6, ROCK); L.big("hut", -7, -5, 3, 2); L.big("hut", 7, -5, 3, 2); L.big("throne", 0, -7, 3, 1); L.prop("fire", 0, 0); L.prop("cauldron", -5, 3); spread(L, "totem", [[-4, -6], [4, -6], [8, 3]]); spread(L, "skulls", [[-8, 1], [5, 6], [9, 0]]); lay(L, "bones", [[3, 2], [-3, 5], [-2, -3]]); },
    glade(L, q, rnd) { strew(L, q, rnd, ["tree", "statue", "bloom", "bloom"], 10); },
    lanterns(L, q, rnd) { for (let x = -11; x <= 11; x += 5) for (const y of [-3, 3]) spread(L, "lantern", [[x, y]]); L.big("treehouse", -5, -5, 3, 2); strew(L, q, rnd, ["tree", "bloom"], 7); },
    steps(L, q, rnd) { L.rect(-6, -3, 13, 2, ROCK); L.rect(-1, -3, 3, 2, 0, STAIRS); spread(L, "lantern", [[-3, 0], [4, 0]]); strew(L, q, rnd, ["tree", "bloom", "statue"], 9); },
    watchers(L, q, rnd) { for (const [x, y] of [[-9, -4], [0, -6], [8, -4]]) L.big("treehouse", x, y, 3, 2); spread(L, "lantern", [[-5, 0], [4, 0], [0, 5]]); spread(L, "rack", [[6, 3], [-8, 3]]); strew(L, q, rnd, ["bloom", "tree"], 6); },
    terraces(L, q, rnd) { for (const [y, x0, gap] of [[-4, -12, 5], [2, -12, -7]]) for (let x = x0; x <= 12; x++) L.set(x, y, Math.abs(x - gap) < 2 ? 0 : RUIN, Math.abs(x - gap) < 2 ? STAIRS : null); L.big("treehouse", -6, -6, 3, 2); strew(L, q, rnd, ["bloom", "bloom", "tree", "lantern"], 12); },
    gardens(L, q, rnd) { L.blob(-3, -6, 4, 3, WATER); L.blob(4, 6, 3.5, 3, WATER); for (const y of [-10, -2, 3, 10]) spread(L, "statue", [[y % 4 ? 5 : -5, y]]); strew(L, q, rnd, ["bloom", "bloom", "tree", "lantern"], 14); },
    // an island in a lake, with one way in
    court(L, q, rnd) {
      L.ring(0, 0, 26, 17, 16, 10, WATER); L.rect(-9, -6, 19, 12, 0, COBBLE); L.way([[42, 0], [24, 0], [10, 0]], 1.6, COBBLE, COBBLE);
      for (const x of [-9, -3, 4, 10]) for (const y of [-6, 6]) { L.set(x, y, 0); L.prop("marble", x, y); }
      L.big("treehouse", -12, -3, 3, 2); L.big("greattree", 0, -6, 5, 3); spread(L, "lantern", [[13, -2], [13, 2], [-6, 0]]); spread(L, "bloom", [[-7, 4], [7, 4], [-5, -4], [6, -4]]);
    },
    stairfoot(L, q, rnd) { L.rect(-6, -10, 6, 7, 0, STAIRS); for (const s of [-8, 1]) spread(L, "column", [[s, -4], [s, -1]]); strew(L, q, rnd, ["tree", "rock", "tree"], 8); lay(L, "bones", [[7, 3]]); },
    dunes(L, q, rnd) { for (const [x, y, a, b] of [[-14, -5, 3.4, 1.8], [6, -6, 4.4, 1.7], [13, 5, 3.6, 1.8], [-2, 7, 3.2, 1.5]]) L.blob(x, y, a, b, ROCK); strew(L, q, rnd, ["rock", "tree", "column", "rock"], 14); L.big("ribs", -8, 3, 5, 2); lay(L, "bones", [[4, -4], [12, 3]]); },
    oasis(L, q, rnd) { L.blob(0, 0, 7, 4.6, 0, GRASS); L.blob(0, 0, 5.4, 3.2, WATER); around(12, 8, 6, (x, y) => { if (L.get(x, y) === 0 && !L.onRoad(x, y)) L.set(x, y, TREE); }); spread(L, "crate", [[10, 3]]); spread(L, "cart", [[-10, 4]]); strew(L, q, rnd, ["reeds", "rock"], 6); },
    city(L, q, rnd) { for (const [x, y, w, h] of [[-16, -8, 8, 6], [-6, -9, 7, 6], [4, -8, 8, 6], [-15, 3, 7, 5], [-5, 3, 8, 6], [7, 3, 8, 5]]) ruin(L, x, y, w, h, rnd); spread(L, "column", [[-2, 0], [3, 0], [14, -1], [-10, 0]]); strew(L, q, rnd, ["rock", "tree", "column"], 6); lay(L, "bones", [[0, 1]]); },
    idols(L, q, rnd) { for (const [x, y] of [[-9, -5], [0, -7], [9, -5]]) L.prop("idol", x, y); for (const x of [-10, -4, 4, 10]) spread(L, "column", [[x, 4]]); strew(L, q, rnd, ["rock", "skulls"], 6); },
    forecourt(L, q, rnd) { L.rect(-9, -6, 19, 13, 0, COBBLE); for (const x of [-7, -2, 3, 8]) for (const y of [-5, 5]) { L.set(x, y, 0); L.prop("column", x, y); } L.prop("idol", 5, -2); spread(L, "fire", [[-4, -2]]); },
    // a real maze: cells of four tiles, a wall of one between them, the ruler in the middle
    labyrinth(L, q, rnd) {
      const nx = 7, ny = 8, S = 5, X = -18, Y = -20, open = new Set(), was = new Set(["0,4"]), line = [[0, 4]], key = (x, y, u, v) => (x < u || y < v ? `${x},${y},${u},${v}` : `${u},${v},${x},${y}`);
      while (line.length) { const [x, y] = line[line.length - 1], next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([u, v]) => u >= 0 && v >= 0 && u < nx && v < ny && !was.has(u + "," + v)); if (!next.length) { line.pop(); continue; } const [u, v] = next[Math.floor(rnd() * next.length)]; open.add(key(x, y, u, v)); was.add(u + "," + v); line.push([u, v]); }
      L.rect(X, Y, nx * S + 1, ny * S + 1, WALL, COBBLE);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        L.rect(X + x * S + 1, Y + y * S + 1, 4, 4, 0, COBBLE);
        if (x + 1 < nx && (open.has(key(x, y, x + 1, y)) || rnd() < 0.18)) L.rect(X + x * S + 5, Y + y * S + 1, 1, 4, 0, COBBLE);
        if (y + 1 < ny && (open.has(key(x, y, x, y + 1)) || rnd() < 0.18)) L.rect(X + x * S + 1, Y + y * S + 5, 4, 1, 0, COBBLE);
      }
      L.rect(X + 2 * S + 1, Y + 3 * S + 1, 14, 9, 0, COBBLE); // the throne room
      L.rect(X - 6, Y + 4 * S + 1, 8, 4, 0, COBBLE); // the way in
      for (const [x, y] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) L.prop("column", x, y); L.prop("idol", 0, -4); L.prop("fire", -3, -3); L.prop("fire", 4, -3);
      for (const [x, y] of [[1, 1], [5, 1], [1, 6], [5, 6], [3, 0], [0, 6]]) L.deco("bones", X + x * S + 3, Y + y * S + 3);
      q.maze = [[1, 1], [5, 1], [3, 1], [1, 6], [5, 6], [6, 4], [0, 2], [3, 7]].map(([x, y]) => [X + x * S + 2, Y + y * S + 2]);
    },
    cinder(L, q, rnd) { strew(L, q, rnd, ["spike", "tree", "rock"], 10); lay(L, "bones", [[-5, 3]]); },
    burntwood(L, q, rnd) { strew(L, q, rnd, ["tree", "tree", "tree", "stump", "rock"], 24); L.blob(8, -5, 3, 2, WATER); },
    embers(L, q, rnd) { for (const [x, y] of [[-7, -6], [6, 5], [7, -7], [-6, 6]]) L.blob(x, y, 3, 2.2, WATER); strew(L, q, rnd, ["spike", "rock"], 9); },
    pits(L, q, rnd) { L.blob(-7, 3, 4, 2.6, WATER); L.blob(7, -4, 4, 2.6, WATER); spread(L, "cage", [[0, -6], [3, -6]]); strew(L, q, rnd, ["spike", "skulls", "spike"], 10); lay(L, "bones", [[3, 3], [-2, -3]]); },
    obsidian(L, q, rnd) { strew(L, q, rnd, ["spike", "spike", "skulls"], 8); },
    lair(L, q, rnd) { L.ring(0, 0, 17, 14, 12, 10, WATER); L.way([[20, 6], [13, 4], [6, 2]], 1.8, ASH, ASH); L.big("ribs", -5, -5, 5, 2); L.big("ribs", 6, -5, 5, 2); L.big("hoard", 0, -7, 5, 2); strew(L, q, rnd, ["spike", "skulls"], 6); lay(L, "bones", [[-3, 3], [4, 4], [2, -2], [-7, 1]]); },
  };

  Object.assign(W, { PLACES: { TOWN, town, valley, ROADS, RIVER, DOMAINS, PASSES, DO } });
})(typeof window === "undefined" ? globalThis : window);
