// Gear: what can be worn, the modifiers it can carry and how they are rolled. No drawing, no devices.
// A modifier is a row in MODS; its number adds up over everything you wear. effects() turns those sums
// into `kit` (multipliers every fighter has) and `perks` (what only gear can do), which js/sim.js reads.
(function (root) {
  const Spell = root.Spell;
  const STAT = { str: "strength", vit: "vitality", agi: "agility", mag: "magic" };
  const SLOTS = { head: "Head", neck: "Amulet", body: "Body", hands: "Hands", weapon: "Weapon", feet: "Feet", ring: "Ring", ring2: "Ring" };
  // attack: what a weapon does to health and to posture, measured against the plain sword of its level.
  // def: what a piece of armour is good for. need: points of your own it asks for, per item level.
  const GEAR = {
    sword: { name: "Sword", slot: "weapon", look: 0, main: ["str", "vit"], attack: [1, 1], need: { str: 0.9 }, kit: {} },
    dagger: { name: "Curved blade", slot: "weapon", look: 2, main: ["agi", "str"], attack: [0.85, 0.8], by: "agi", need: { agi: 1 }, kit: { swing: 0.85 }, note: "Blows 15% quicker. Grows with agility" },
    axe: { name: "Axe", slot: "weapon", look: 4, main: ["str"], attack: [1.3, 1.15], need: { str: 1.3 }, kit: { swing: 1.12 }, note: "Blows 12% slower" },
    mace: { name: "Mace", slot: "weapon", look: 7, main: ["str", "vit"], attack: [1.05, 1.5], need: { str: 1, vit: 0.4 }, kit: { swing: 1.08 }, note: "Blows 8% slower, breaks posture" },
    pole: { name: "Quarterstaff", slot: "weapon", look: 3, main: ["agi", "vit"], attack: [0.9, 1], by: "agi", need: { agi: 0.8, vit: 0.6 }, kit: { counter: 1.35 }, frames: 3, note: "Grows with agility. More time to parry, counters 35% stronger" },
    staff: { name: "Staff", slot: "weapon", look: 1, main: ["mag"], attack: [0.7, 0.8], need: { mag: 1.2 }, kit: { rune: 0.88 }, magic: true, note: "Runes cast 12% faster" },
    helm: { name: "Iron helm", slot: "head", main: ["vit", "str"], def: "armour", need: { str: 0.6 }, kit: {} },
    hood: { name: "Hood", slot: "head", main: ["agi", "mag"], def: "evasion", need: { agi: 0.6 }, kit: {} },
    circlet: { name: "Circlet", slot: "head", main: ["mag"], def: "shield", need: { mag: 0.6 }, kit: {} },
    mail: { name: "Mail shirt", slot: "body", main: ["vit", "str"], def: "armour", need: { str: 0.9 }, kit: { move: 0.97 }, note: "Walk 3% slower" },
    jerkin: { name: "Leather jerkin", slot: "body", main: ["agi", "vit"], def: "evasion", need: { agi: 0.9 }, kit: {} },
    robe: { name: "Robe", slot: "body", main: ["mag"], def: "shield", need: { mag: 0.9 }, kit: { rune: 0.95 }, note: "Runes cast 5% faster" },
    gauntlets: { name: "Gauntlets", slot: "hands", main: ["str", "vit"], def: "armour", need: { str: 0.5 }, kit: {} },
    gloves: { name: "Gloves", slot: "hands", main: ["agi", "mag"], def: "evasion", need: { agi: 0.5 }, kit: {} },
    wraps: { name: "Silk wraps", slot: "hands", main: ["mag", "vit"], def: "shield", need: { mag: 0.5 }, kit: {} },
    greaves: { name: "Greaves", slot: "feet", main: ["str", "vit"], def: "armour", need: { str: 0.6 }, kit: {} },
    boots: { name: "Boots", slot: "feet", main: ["agi", "vit"], def: "evasion", need: { agi: 0.6 }, kit: {} },
    slippers: { name: "Soft shoes", slot: "feet", main: ["mag", "agi"], def: "shield", need: { mag: 0.6 }, kit: {} },
    amulet: { name: "Amulet", slot: "neck", main: ["mag", "vit"], kit: {} },
    ring: { name: "Ring", slot: "ring", main: ["str", "vit", "agi", "mag"], kit: {} },
  };
  const QUALITY = ["Plain", "Good", "Fine", "Noble", "Mythic"], COUNT = [1, 2, 3, 5, 5]; // modifiers per quality

  // id: [text, slots, value at level 1, value at level 40, name in front, name behind]. "#" is the value.
  // slots: w weapon, h head, n neck, b body, g hands, f feet, r ring.
  const EL = ["", "water", "fire", "grass", "electric"];
  const MODS = {
    // sword
    blade: ["+#% sword damage", "wgr", 4, 10, "Sharp", "of the blade"],
    heavy: ["+#% damage with heavy blows", "wgn", 6, 16, "Crushing", "of the hammer"],
    haste: ["blows #% faster", "wgr", 2, 7, "Swift", "of haste"],
    force: ["+#% posture damage", "wgf", 6, 20, "Battering", "of the ram"],
    open: ["+#% damage to enemies with broken posture", "wgr", 8, 28, "Merciless", "of the executioner"],
    crit: ["#% chance of a critical hit", "wgrn", 2, 7, "Keen", "of the hawk"],
    critdmg: ["critical hits do +#% damage", "wrn", 10, 28, "Savage", "of slaughter"],
    rage: ["up to +#% sword damage as you lose health", "whn", 8, 30, "Furious", "of the berserker"],
    // elements on the sword
    hit1: ["+# water damage with blows", "wgr", 0.6, 4, "Tidal", "of the river"],
    hit2: ["+# fire damage with blows", "wgr", 0.6, 4, "Burning", "of embers"],
    hit3: ["+# grass damage with blows", "wgr", 0.6, 4, "Thorned", "of the briar"],
    hit4: ["+# electric damage with blows", "wgr", 0.6, 4, "Crackling", "of sparks"],
    // spells
    spell: ["+#% spell damage", "whnr", 4, 11, "Arcane", "of sorcery"],
    rune: ["runes cast #% faster", "whbg", 3, 9, "Quickened", "of the scribe"],
    sp1: ["+#% water spell damage", "whnr", 6, 22, "Drowning", "of tides"],
    sp2: ["+#% fire spell damage", "whnr", 6, 22, "Scorching", "of the pyre"],
    sp3: ["+#% grass spell damage", "whnr", 6, 22, "Verdant", "of the grove"],
    sp4: ["+#% electric spell damage", "whnr", 6, 22, "Stormy", "of thunder"],
    // the ground
    last: ["your ground effects last #% longer", "nrbf", 10, 40, "Lingering", "of patience"],
    wide: ["your ground effects are #% wider", "nrhf", 5, 18, "Spreading", "of reach"],
    burn: ["your burning ground does +#% damage", "wnr", 15, 60, "Smouldering", "of the furnace"],
    lay1: ["#% chance that a heavy blow leaves a puddle", "wg", 15, 40, "Soaking", "of rain"],
    lay2: ["#% chance that a heavy blow sets the ground on fire", "wg", 15, 40, "Blazing", "of cinders"],
    lay3: ["#% chance that a heavy blow leaves vines", "wg", 15, 40, "Rooting", "of the wood"],
    lay4: ["#% chance that a heavy blow charges the ground", "wg", 12, 30, "Charged", "of the storm"],
    trail2: ["dashing leaves fire for # seconds", "f", 1.5, 4, "Flaming", "of the comet"],
    trail3: ["dashing leaves vines for # seconds", "f", 2, 5, "Wild", "of the trail"],
    trail4: ["dashing leaves static for # seconds", "f", 1, 3, "Galvanic", "of lightning"],
    // defence
    hp: ["+# health", "hnbgfr", 6, 32, "Stout", "of life"],
    hpp: ["+#% health", "bnh", 2, 7, "Mighty", "of the bear"],
    regen: ["# health back per second", "hnbr", 0.1, 0.8, "Mending", "of the spring"],
    armour: ["#% less damage from blows", "hbgf", 2, 7, "Plated", "of the wall"],
    block: ["# damage off every hit", "hbgf", 0.5, 4, "Solid", "of stone"],
    base: ["this piece defends #% better", "hbgf", 8, 30, "Tempered", "of the smith"],
    shield: ["+#% energy shield", "hbgfn", 5, 18, "Glowing", "of the aegis"],
    recharge: ["energy shield returns #% sooner", "hbgfn", 8, 24, "Humming", "of renewal"],
    evade: ["#% chance to evade a hit", "hbfr", 1.5, 6, "Elusive", "of mist"],
    res1: ["#% less water damage", "hbfnr", 6, 22, "Dry", "of the shore"],
    res2: ["#% less fire damage", "hbfnr", 6, 22, "Cooling", "of ash"],
    res3: ["#% less grass damage", "hbfnr", 6, 22, "Pruned", "of the scythe"],
    res4: ["#% less electric damage", "hbfnr", 6, 22, "Grounded", "of the rod"],
    poise: ["#% less posture lost", "hbf", 5, 16, "Steady", "of balance"],
    calm: ["posture recovers #% faster", "hnb", 15, 60, "Calm", "of rest"],
    steady: ["#% shorter stuns", "hbf", 5, 16, "Stubborn", "of resolve"],
    thorns: ["# damage back to whoever hits you", "bhg", 1.5, 14, "Spiked", "of spite"],
    // timing and movement
    parry: ["parries and counters work # frames longer", "wgn", 1, 2, "Watchful", "of the guard"],
    counter: ["+#% counter damage", "wgn", 8, 30, "Vengeful", "of reprisal"],
    riposte: ["a parry or counter heals # health", "wgn", 3, 25, "Defiant", "of answer"],
    move: ["+#% walking speed", "f", 3, 10, "Fleet", "of the deer"],
    dash: ["dashes #% longer", "fr", 4, 14, "Bounding", "of the leap"],
    vines: ["vines slow you #% less", "f", 25, 80, "Sure-footed", "of the path"],
    // life from fighting
    leech: ["#% of sword damage comes back as health", "wgr", 1, 3, "Thirsting", "of the leech"],
    mend: ["#% of spell damage comes back as health", "whnr", 1, 3, "Draining", "of the siphon"],
    feast: ["# health for every kill", "wnr", 2, 20, "Hungry", "of the feast"],
    flask: ["flasks heal #% more", "bnf", 6, 20, "Brewer's", "of the cellar"],
    // finding and growing
    find: ["+#% chance of better items", "hgnfr", 6, 20, "Lucky", "of fortune"],
    xp: ["+#% experience", "hnr", 2, 7, "Wise", "of learning"],
  };
  const ONLY = { armour: ["armour"], block: ["armour"], evade: ["evasion", undefined], shield: ["shield", undefined], recharge: ["shield", undefined] }; // these come on their own kind of armour, or on jewellery
  const LETTER = { weapon: "w", head: "h", neck: "n", body: "b", hands: "g", feet: "f", ring: "r" };
  const FINE = new Set(["hit1", "hit2", "hit3", "hit4", "trail2", "trail3", "trail4", "regen", "block", "thorns", "evade", "leech", "mend"]); // keep one decimal

  // Held by the rulers of the zones, always the same.
  const UNIQUES = {
    moor: { name: "The Lich's Shroud", base: "robe", level: 12, m: { spell: 12, sp4: 20, mend: 3, shield: 20, last: 40 } },
    fields: { name: "Warlord's Verdict", base: "axe", level: 15, m: { heavy: 25, open: 30, hit2: 2.5, lay2: 50, haste: -4 } },
    spider: { name: "Queen's Fang", base: "dagger", level: 18, m: { haste: 6, hit3: 3.5, lay3: 50, leech: 2.5, crit: 6 } },
    swamp: { name: "Roots of the Troll King", base: "greaves", level: 24, m: { regen: 1, hp: 40, vines: 100, trail3: 5, steady: 15 } },
    elf: { name: "Crown of Goldenwood", base: "hood", level: 28, m: { evade: 8, crit: 8, rune: 12, sp4: 20, res3: 25 } },
    desert: { name: "Asterion's Hide", base: "mail", level: 33, m: { armour: 12, block: 5, thorns: 20, hpp: 10, poise: 20 } },
    ash: { name: "Heart of the Ash Dragon", base: "ring", level: 40, m: { sp2: 35, hit2: 6, burn: 100, res2: 40, feast: 25 } },
  };
  const WILD = [["Grim", "Raven", "Storm", "Blood", "Dusk", "Iron", "Bone", "Ember", "Wolf", "Frost", "Doom", "Gale"], { weapon: ["Bite", "Song", "Edge", "Reaver"], head: ["Brow", "Gaze", "Crown"], neck: ["Charm", "Eye", "Knot"], body: ["Shell", "Ward", "Hide"], hands: ["Grip", "Grasp", "Fist"], feet: ["Stride", "Tread", "March"], ring: ["Loop", "Coil", "Turn"] }];

  const total = (it) => Object.values(it.s).reduce((a, b) => a + b, 0);
  const value = (id, level, k) => { const [, , lo, hi] = MODS[id], v = (lo + ((hi - lo) * Math.min(40, level)) / 40) * k; return FINE.has(id) ? Math.max(0.1, Math.round(v * 10) / 10) : Math.max(1, Math.round(v)); };
  function makeGear(base, level, q, rnd) {
    const B = GEAR[base], s = {}, m = {};
    const n = Math.max(1, Math.round((0.7 + level * 0.15) * (1 + q * 0.12)));
    const first = B.main[Math.floor(rnd() * B.main.length)];
    for (let k = 0; k < n; k++) { const id = rnd() < 0.75 ? first : B.main[Math.floor(rnd() * B.main.length)]; s[id] = (s[id] || 0) + 1; }
    const pool = Object.keys(MODS).filter((id) => MODS[id][1].includes(LETTER[B.slot]) && (!ONLY[id] || ONLY[id].includes(B.def)));
    for (let k = 0; k < COUNT[q] && pool.length; k++) { const id = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; m[id] = value(id, level, 0.7 + rnd() * 0.3 + q * 0.03); }
    const it = { base, level, q, s, m };
    if (q === 3) { const [a, b] = [WILD[0], WILD[1][B.slot]]; it.name = `${a[Math.floor(rnd() * a.length)]} ${b[Math.floor(rnd() * b.length)].toLowerCase()}`; }
    return it;
  }
  function makeUnique(id) { const U = UNIQUES[id], B = GEAR[U.base]; return { base: U.base, level: U.level, q: 4, name: U.name, s: { [B.main[0]]: Math.round((0.7 + U.level * 0.15) * 1.5) }, m: Object.assign({}, U.m) }; }
  // ---- what level and quality do to the item itself ----
  const SHARE = { head: 0.22, body: 0.42, hands: 0.16, feet: 0.2 }, BETTER = [1, 1.05, 1.1, 1.18, 1.25];
  // Attack on health and posture, where 1 is a fighter of the duel. A sword of level 40 cuts four times as deep as one of level 1.
  function attackOf(it) { const l = Math.max(1, it.level) - 1, q = BETTER[it.q], [cut, crack] = GEAR[it.base].attack; return { cut: (0.6 + 0.045 * l) * q * cut, crack: (0.8 + 0.02 * l) * q * crack }; }
  // Armour and evasion are ratings that count for less against stronger enemies (see worthOf in sim.js); a shield is plain health.
  function defenceOf(it) {
    const B = GEAR[it.base], l = Math.max(1, it.level), k = BETTER[it.q] * SHARE[B.slot] * (1 + ((it.m && it.m.base) || 0) / 100);
    return B.def ? Math.max(1, Math.round(k * (B.def === "shield" ? 0.35 * (60 + 13 * l) : 0.6 * (20 + 10 * l)))) : 0;
  }
  // The level and the points of your own that an item asks for.
  function needsOf(it) {
    const B = GEAR[it.base], l = Math.max(1, it.level - 2), out = { level: l };
    const need = B.need || { [Object.keys(it.s).sort((a, b) => it.s[b] - it.s[a])[0] || B.main[0]]: 0.6 };
    for (const k in need) { const n = Math.round(need[k] * (l - 1)); if (n > 2) out[k] = n; }
    return out;
  }
  const lacks = (H, it) => { const n = needsOf(it); return Object.keys(n).filter((k) => (k === "level" ? H.level : H.stats[k]) < n[k]); };
  const usable = (H, it) => !lacks(H, it).length;
  // What you wear and can use; the rest hangs there and does nothing.
  const worn = (H) => Object.fromEntries(Object.entries(H.gear).filter(([, it]) => it && usable(H, it)));

  // "Burning axe of the leech": the first two modifiers give the name.
  function gearName(it) {
    if (it.name) return it.name;
    const [a, b] = Object.keys(it.m || {}), n = GEAR[it.base].name;
    return !a ? `${QUALITY[it.q]} ${n.toLowerCase()}` : `${MODS[a][4]} ${n.toLowerCase()}${b ? " " + MODS[b][5] : ""}`;
  }
  const line = (id, v) => { const t = MODS[id][0], x = (v < 0 && t.startsWith("+") ? t.slice(1) : t).replace("#", v); return x[0].toUpperCase() + x.slice(1); };
  const statLines = (it) => Object.entries(it.s).map(([k, v]) => `+${v} ${STAT[k]}`);
  const modLines = (it) => Object.entries(it.m || {}).filter(([id]) => MODS[id]).map(([id, v]) => line(id, v));

  // Everything worn, added up. Each kind has a ceiling, so no single thing can run away.
  const TOP = { haste: 28, crit: 45, evade: 32, armour: 45, res1: 75, res2: 75, res3: 75, res4: 75, poise: 60, steady: 60, rune: 40, parry: 6, leech: 8, mend: 8, vines: 100, regen: 3, recharge: 60, move: 20, wide: 60, lay1: 100, lay2: 100, lay3: 100, lay4: 80 };
  function sums(gear) {
    const n = {};
    for (const it of Object.values(gear)) if (it && it.m) for (const id in it.m) if (MODS[id]) n[id] = (n[id] || 0) + it.m[id];
    for (const id in n) n[id] = Math.round(Math.min(TOP[id] === undefined ? 1e9 : TOP[id], n[id]) * 10) / 10;
    return n;
  }
  const FIST = { base: "sword", level: 1, q: 0 };
  function effects(gear, k, stats) { // k is the kit so far; returns the perks
    const n = sums(gear), v = (id) => n[id] || 0, p = (id) => v(id) / 100, row = (id) => [0, 1, 2, 3, 4].map((e) => (e ? v(id + e) : 0)), pct = (id) => row(id).map((x) => x / 100);
    for (const it of Object.values(gear)) if (it) { const B = GEAR[it.base]; for (const key in B.kit) k[key] *= B.kit[key]; k.parry += B.frames || 0; }
    const have = { armour: 0, evasion: 0, shield: 0 };
    for (const it of Object.values(gear)) if (it && GEAR[it.base].def) have[GEAR[it.base].def] += defenceOf(it);
    if (stats) { // an adventurer; monsters have no gear
      const w = gear.weapon || FIST, hit = attackOf(w), by = GEAR[w.base].by;
      if (by) { const as = (1 + stats[by] * 0.01) / (1 + stats.str * 0.01); k.blade *= as; k.counter *= as; k.force *= (1 + stats[by] * 0.007) / (1 + stats.str * 0.007); }
      k.blade *= hit.cut; k.counter *= hit.cut; k.force *= hit.crack;
      if (GEAR[w.base].magic) k.spell *= 1.05 + 0.003 * w.level;
      k.shield = Math.round(have.shield * (1 + stats.mag * 0.004) * (1 + p("shield")));
    }
    k.hp = Math.round((k.hp + v("hp")) * (1 + p("hpp")));
    k.blade *= 1 + p("blade"); k.spell *= 1 + p("spell"); k.force *= 1 + p("force"); k.counter *= 1 + p("counter");
    k.swing = Math.max(0.6, k.swing * (1 - p("haste"))); k.rune = Math.max(0.42, k.rune * (1 - p("rune")));
    k.move *= 1 + p("move"); k.dash *= 1 + p("dash"); k.frail *= 1 - p("poise"); k.parry += v("parry"); k.rage += p("rage");
    return {
      heavy: p("heavy"), open: p("open"), crit: p("crit"), critdmg: 0.5 + p("critdmg"), hit: row("hit"), sp: pct("sp"), res: pct("res"), last: p("last"), wide: p("wide"), burn: p("burn"),
      lay: pct("lay"), trail: row("trail"), regen: v("regen"), armour: p("armour"), block: v("block"), evade: p("evade"), plate: have.armour, veil: have.evasion, recharge: p("recharge"), calm: p("calm"), steady: p("steady"), thorns: v("thorns"),
      riposte: v("riposte"), vines: p("vines"), leech: p("leech"), mend: p("mend"), feast: v("feast"), flask: p("flask"), find: p("find"), xp: p("xp"),
    };
  }

  Spell.Items = { STAT, SLOTS, GEAR, QUALITY, MODS, UNIQUES, EL, total, makeGear, makeUnique, gearName, line, attackOf, defenceOf, needsOf, lacks, usable, worn, statLines, modLines, sums, effects };
})(typeof window === "undefined" ? globalThis : window);
