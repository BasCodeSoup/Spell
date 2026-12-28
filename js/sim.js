// The fight rules. No drawing, no input devices, no clock and no Math.random in here,
// and only + - * / and sqrt, so the same inputs always give the same fight on every
// machine. That is what online play will need later.
//
// Units: one unit is the width of a fighter. Time is counted in frames, 60 per second.
(function (root) {
  const Spell = (root.Spell = root.Spell || {});

  const FPS = 60;
  const ARENA_R = 12;
  const BODY_R = 0.5;
  const BUFFER = 8; // a press this many frames early still counts

  // The numbers the Tune panel can change.
  const DEFAULTS = {
    move: 5.6, // walking speed, units per second
    dash: 2.6, // dash length, units
    lag: 1, // after-lag multiplier
    escape: 0.6, // share of the after-lag that must pass before a dash can cut it short
    stun: 1, // ministun multiplier
    hitstop: 1, // freeze on impact multiplier
    knock: 1, // knockback multiplier
    postureHit: 1, // posture damage multiplier
    regen: 10, // posture regained per second
    parry: 10, // frames a parry stays open
    floor: 1, // how long marks on the floor stay, multiplier
    damage: 1, // sword damage to health multiplier
    rune: 52, // frames to cast one rune
    spell: 1, // spell damage multiplier
    fall: 35, // health lost by falling off
  };

  // Every arena is a circle of the same size.
  //   drop    no wall around it: whoever is knocked over the edge falls
  //   solids  pillars and low walls, [x0, x1, y, half thickness]; they stop fighters, swords and spells
  //   pits    holes, [x, y, radius]
  //   vents   fire bursts out of these now and then, [x, y, radius, frames ahead of the others]
  const ARENAS = [
    { name: "Meadow", note: "A round wall and nothing in the way.", drop: false, solids: [], pits: [], vents: [] },
    { name: "Cliff", note: "No wall. Get knocked over the edge and you fall.", drop: true, solids: [], pits: [], vents: [] },
    { name: "Ruins", note: "Pillars and broken walls to hide behind, or be thrown against.", drop: false, solids: [[-3.4, 0.6, -4.6, 0.55], [-0.6, 3.4, 4.6, 0.55], [-6.6, -6.6, 5, 0.9], [6.6, 6.6, -5, 0.9]], pits: [], vents: [] },
    { name: "Embers", note: "Fire bursts from the grates. They glow before they blow.", drop: false, solids: [], pits: [], vents: [[0, 0, 1.5, 0], [-6, -5, 1.4, 100], [6, 5, 1.4, 100], [6, -5, 1.4, 200], [-6, 5, 1.4, 200]] },
    { name: "Tower", note: "Everything at once: no wall, a hole in the middle, pillars and fire.", drop: true, solids: [[-4.6, -4.6, -5, 0.8], [4.6, 4.6, 5, 0.8]], pits: [[0, 0, 2]], vents: [[4.6, -5, 1.3, 0], [-4.6, 5, 1.3, 150]] },
  ];
  const OPEN = { drop: false, solids: [], pits: [], vents: [] };
  const place = (s) => (s.world ? OPEN : ARENAS[s.arena]);
  // The adventure (js/world.js) runs on these same rules, with s.world set: a grid of tiles in
  // place of the arena, and more fighters. players[0] is the adventurer, everyone else a monster.
  // `off` fighters are dead or far away and take no part.
  const foes = (s, i, j) => i !== j && !s.players[j].off && (!s.world || (i === 0) !== (j === 0));
  const NOBODY = { x: 0, y: 0 };
  function foeOf(s, i) { // the one that spells and touch aiming are meant for
    if (!s.world) return s.players[1 - i];
    if (i) return s.players[0];
    const p = s.players[0], t = s.players[p.target];
    if (p.target > 0 && t && !t.off) return t;
    NOBODY.x = p.x + p.fx * 5; NOBODY.y = p.y + p.fy * 5;
    return NOBODY;
  }
  // Tiles: 0 is open, 1 stops everything, 2 stops feet but not spells and swords.
  const tile = (s, x, y) => { const W = s.world, i = Math.floor(x), j = Math.floor(y); return i < 0 || j < 0 || i >= W.w || j >= W.h ? 1 : W.solid[j * W.w + i]; };
  const FALL_FRAMES = 45;
  const FALL_SAFE = 75; // nothing touches you for this long after climbing back
  const VENT_EVERY = 300, VENT_WARN = 75, VENT_ON = 55;
  // How far a vent is: 0 quiet, up to 1 while it glows, 2 while it burns.
  function ventState(s, v) {
    const t = (s.frame + v[3]) % VENT_EVERY, on = VENT_EVERY - VENT_ON, warn = on - VENT_WARN;
    return t >= on ? 2 : t >= warn ? (t - warn + 1) / VENT_WARN : 0;
  }

  // su = start-up, ac = active, rec = after-lag, all in frames.
  // len and wid are the hitbox in units, measured from the front of the body.
  // kb = knockback speed at full posture, kbLow = extra when posture is empty.
  const MOVES = {
    lightStab: { shape: "stab", len: 2.5, wid: 1, su: 10, ac: 3, rec: 27, dmg: 1, pos: 16, stun: 24, kb: 4, kbLow: 4, step: 3, stop: 4 },
    lightSwing: { shape: "swing", len: 1, wid: 3, su: 9, ac: 3, rec: 24, dmg: 1, pos: 18, stun: 24, kb: 3.5, kbLow: 4, step: 3.5, stop: 4 },
    heavyStab: { shape: "stab", len: 2.5, wid: 1, su: 25, ac: 3, rec: 48, dmg: 3, pos: 34, stun: 42, kb: 14, kbLow: 26, step: 5, stop: 9, heavy: true },
    heavySwing: { shape: "swing", len: 1, wid: 3, su: 24, ac: 4, rec: 45, dmg: 2.5, pos: 40, stun: 42, kb: 14, kbLow: 24, step: 4.5, stop: 9, heavy: true },
    // Side swings reach out and carry you to their own side (off < 0 is left of your aim),
    // and knock the other that way too. from = how far back beside you the hitbox starts.
    lightLeft: { shape: "side", len: 1.1, wid: 2.6, off: -1, from: -0.5, su: 11, ac: 3, rec: 26, dmg: 1, pos: 16, stun: 24, kb: 4.5, kbLow: 4, step: 1, slide: 6, stop: 4 },
    lightRight: { shape: "side", len: 1.1, wid: 2.6, off: 1, from: -0.5, su: 11, ac: 3, rec: 26, dmg: 1, pos: 16, stun: 24, kb: 4.5, kbLow: 4, step: 1, slide: 6, stop: 4 },
    heavyLeft: { shape: "side", len: 1.1, wid: 2.6, off: -1, from: -0.5, su: 25, ac: 4, rec: 47, dmg: 2.5, pos: 37, stun: 42, kb: 15, kbLow: 25, step: 1, slide: 8, stop: 9, heavy: true },
    heavyRight: { shape: "side", len: 1.1, wid: 2.6, off: 1, from: -0.5, su: 25, ac: 4, rec: 47, dmg: 2.5, pos: 37, stun: 42, kb: 15, kbLow: 25, step: 1, slide: 8, stop: 9, heavy: true },
    // Counters never strike by themselves. For the first su frames a blow that lands is
    // parried and answered; after that there is only the hop back and the after-lag.
    lightCounter: { shape: "counter", su: 7, ac: 0, rec: 30, dmg: 4, pos: 25, stun: 36, kb: 9, kbLow: 8, hop: 1.1, stop: 10 },
    heavyCounter: { shape: "counter", su: 5, ac: 0, rec: 46, dmg: 7, pos: 45, stun: 46, kb: 16, kbLow: 24, hop: 1.5, stop: 13, heavy: true },
    lunge: { shape: "stab", len: 2.5, wid: 1, su: 7, ac: 5, rec: 34, dmg: 1.5, pos: 18, stun: 24, kb: 5, kbLow: 4, step: 10, stop: 5 },
    spin: { shape: "spin", len: 1.25, wid: 0, su: 18, ac: 5, rec: 52, dmg: 2.5, pos: 36, stun: 46, kb: 15, kbLow: 22, step: 6, stop: 9, heavy: true },
  };

  // What makes a fighter different, all of it plain numbers. Every player carries an own copy
  // in `kit`, so weapons and armour can change it later without touching anything else.
  const PLAIN = {
    hp: 100, // full health
    move: 1, // walking speed, multiplier
    dash: 1, // dash length, multiplier
    swing: 1, // time a blow takes, wind-up and after-lag; less is faster
    blade: 1, // sword damage to health, multiplier
    force: 1, // posture damage dealt with the sword, multiplier
    frail: 1, // posture damage taken, multiplier
    spell: 1, // spell damage, multiplier
    rune: 1, // time a rune takes; less is faster
    parry: 0, // extra frames in which a parry or a counter works
    counter: 1, // strength of a counter, multiplier
    rage: 0, // how much harder the sword hits when nearly dead, as a share
    ward: 1, // health lost to blows and spells, multiplier
  };
  const HEROES = [
    { name: "Knight", note: "Slow and sturdy. Swords break posture fast, spells are weak.", kit: { hp: 130, move: 0.86, frail: 0.7, force: 1.3, spell: 0.75 } },
    { name: "Sorcerer", note: "Builds spells fast. Fragile, and gentle with a sword.", kit: { hp: 80, rune: 0.7, frail: 1.3, force: 0.75 } },
    { name: "Trickster", note: "Runs, dashes far and strikes quickly, but each blow is light.", kit: { move: 1.15, dash: 1.3, swing: 0.85, hp: 95, frail: 1.3, force: 0.7 } },
    { name: "Monk", note: "More time to parry, and counters that hurt. Plain blows are soft.", kit: { parry: 5, counter: 1.7, force: 0.85, blade: 0.8 } },
    { name: "Berserker", note: "Hits harder the closer to death. Slower with runes, weaker spells.", kit: { hp: 110, rage: 1, rune: 1.12, spell: 0.9 } },
  ];

  // A move the way this fighter does it. Remembered, because it is asked for all the time.
  const moved = {};
  function moveOf(p) {
    const m = MOVES[p.move], k = p.kit;
    if (!m || (k.swing === 1 && k.parry === 0)) return m;
    const key = p.move + "|" + k.swing + "|" + k.parry;
    if (!moved[key]) moved[key] = Object.assign({}, m, { su: m.shape === "counter" ? m.su + k.parry : Math.round(m.su * k.swing), rec: Math.round(m.rec * k.swing) });
    return moved[key];
  }
  // Gear in the adventure adds p.perks (see js/items.js); fighters of a duel never have them.
  const school = (p, el) => (p.perks ? 1 + p.perks.sp[el] : 1);
  const rage = (p) => 1 + p.kit.rage * (1 - Math.max(0, p.hp) / p.kit.hp);
  // In the adventure p.slots holds the runes you own: slots[which rune][option] = { power, time, last } or nothing.
  const slotOf = (p, k, v) => (p.slots ? p.slots[k][v - 1] : null);
  const runeTime = (s, p) => { const r = slotOf(p, p.runes.length % 4, p.rune); return Math.round(s.cfg.rune * p.kit.rune * (r ? r.time : 1)); };
  // p.parts are the runes of the spell in the making, as they lay in their slots.
  const slotted = (p, runes, what) => (p.slots && p.parts ? runes.reduce((n, v, k) => n * ((p.parts[k] || {})[what] || 1), 1) : 1);
  const gathered = (p, what) => (p.slots && p.parts ? p.parts.slice(0, 4).reduce((n, r) => n + ((r || {})[what] || 0), 0) : 0);
  const parryTime = (s, p) => s.cfg.parry + p.kit.parry;

  // The four runes of a spell, in the order they are cast.
  const RUNES = [
    { name: "Origin", options: ["Caster", "Behind", "Clone", "Middle"] },
    { name: "Shape", options: ["Ball", "Cross", "Star", "Line"] },
    { name: "Path", options: ["Straight", "Sine", "Spiral", "Zigzag"] },
    { name: "Element", options: ["Water", "Fire", "Grass", "Electric"] },
  ];
  // The shape decides how a spell hits:
  //   ball   one slow orb that bursts on whatever it reaches, or at the end of its way
  //   cross  hits once in full, or splits into four bolts after a while
  //   star   five fast shards in a fan
  //   line   a wide, slow wave that is not stopped by a hit but carries you along
  // segs are the bones of the outline [x0, y0, x1, y1], x along the flight, y across it; rad is
  // their thickness. share = part of the spell's damage in one hit, drops and dropR = the marks
  // it leaves, gap = the least distance between them, range = how far it flies.
  const SHAPES = {
    1: { rad: 0.8, segs: [[0, 0, 0, 0]], speed: 6.8, share: 1, drops: [0], dropR: 0.55, gap: 1.1, range: 99 },
    2: { rad: 0.25, segs: [[-0.6, 0, 0.6, 0], [0, -0.6, 0, 0.6]], speed: 9.5, share: 1, drops: [0], dropR: 0.7, gap: 0.8, range: 99 },
    3: { rad: 0.26, segs: [[-0.15, 0, 0.15, 0]], speed: 13, share: 0.35, drops: [0], dropR: 0.42, gap: 1.5, range: 12 },
    4: { rad: 0.3, segs: [[0, -1.9, 0, 1.9]], speed: 5.4, share: 0.8, drops: [-1.45, 0, 1.45], dropR: 0.6, gap: 1.7, range: 99 },
    // Only in the adventure (see js/runes.js): lance, mine, swarm and wheel.
    11: { rad: 0.24, segs: [[-0.9, 0, 0.9, 0]], speed: 17, share: 1, drops: [0], dropR: 0.4, gap: 1.6, range: 13 },
    12: { rad: 0.5, segs: [[0, 0, 0, 0]], speed: 7.5, share: 1, drops: [], dropR: 0.5, gap: 99, range: 99 },
    13: { rad: 0.22, segs: [[0, 0, 0, 0]], speed: 11, share: 0.2, drops: [0], dropR: 0.35, gap: 3.2, range: 11 },
    14: { rad: 1, segs: [[0, 0, 0, 0]], speed: 3.6, share: 0.34, drops: [0], dropR: 0.7, gap: 1.2, range: 10 },
    5: { rad: 0.26, segs: [[-0.35, 0, 0.35, 0]], speed: 11, share: 0.4, drops: [0], dropR: 0.5, gap: 0.9, range: 5.5 }, // what a cross splits into
  };
  const BURST_R = 2.3;
  const SPLIT_AT = 4.5, SPLIT_SPIRAL = 18; // on a spiral it makes its rounds first
  const CARRY = 50; // the most frames a line can push you
  const PATH_SPEED = { 1: 1.35, 2: 0.9, 3: 1, 4: 2.1, 11: 0.95, 12: 1.1, 13: 1, 14: 1.2 };
  const MINE_AT = 4, MINE_NEAR = 1.6, MINE_WAITS = 480; // a mine: how far it flies, how near it lets you come, how long it lies there
  const TURN_AT = 7, ORBIT_R = 2.5, ORBIT_FOR = 270, BOUNCES = 5;
  const SINE_WIDE = 2.4, SINE_LONG = 12;
  const ZIG_WIDE = 1.9, ZIG_LEG = 3, ZIG_STOP = 11; // sharp dashes, with a stop at each corner
  // How hard each shape hits on each path, and how long its marks stay: [damage, floor], for
  // straight, sine, spiral and zigzag. A spell that covers more ground and so hits more often
  // hurts less. Set by casting each one at moving targets, see tests/balance.mjs.
  const BALANCE = {
    1: [[0.9, 1.1], [1.4, 1.15], [1.5, 0.75], [0.7, 0.7]],
    2: [[0.65, 1], [1.65, 0.75], [1.65, 0.4], [1.3, 0.8]],
    3: [[0.7, 0.85], [0.95, 0.8], [1.5, 0.4], [0.65, 0.8]],
    4: [[0.65, 0.5], [0.85, 0.4], [1.1, 0.35], [0.45, 0.3]],
  };
  // The same for the runes of the adventure: a row for each shape, with the paths
  // straight, sine, spiral, zigzag, seeking, returning, orbit and ricochet. Set with tests/runes.mjs,
  // against one enemy and against a group, so that a rune that reaches more hits less hard.
  const REACH = {
    1: [null, null, null, null, [0.85, 0.65], [0.8, 0.7], [0.9, 0.55], [0.8, 0.75]],
    2: [null, null, null, null, [1.1, 0.95], [0.9, 0.7], [1.1, 0.5], [0.85, 0.25]],
    3: [null, null, null, null, [1, 1.1], [1.25, 0.65], [0.75, 0.25], [0.7, 0.75]],
    4: [null, null, null, null, [0.75, 0.4], [0.45, 0.2], [0.45, 0.2], [0.95, 0.5]],
    11: [[1.05, 1.1], [1.8, 1.1], [1.3, 0.7], [1.25, 1.1], [1.05, 1.1], [0.55, 1.1], [0.3, 0.2], [1.05, 1.1]],
    12: [[0.8, 0.75], [1.45, 1.1], [1.1, 1.1], [0.8, 0.8], [0.8, 0.7], [0.8, 0.75], [0.85, 0.95], [0.8, 0.75]],
    13: [[1.6, 0.9], [1.8, 1.1], [1.8, 0.35], [1.8, 0.4], [1.1, 1.1], [1.15, 0.3], [1, 0.25], [1, 0.2]],
    14: [[0.9, 1.1], [1.8, 1.1], [0.8, 0.25], [1.4, 1], [0.85, 0.4], [0.65, 0.35], [0.7, 0.2], [0.95, 1.1]],
  };
  const ORIGIN = { 11: 0.6, 12: 0.6, 13: 0.75, 14: 0.35 }; // how strong each of the spells of twin, echo, nova and totem is
  // gap = distance between marks left on the floor, last = how long they stay, in frames.
  const ELEMENTS = {
    1: { dmg: 20, pos: 20, stun: 26, kb: 24, gap: 0.8, last: 900 },
    2: { dmg: 24, pos: 20, stun: 26, kb: 11, gap: 0.8, last: 420 },
    3: { dmg: 20, pos: 20, stun: 26, kb: 9, gap: 0.8, last: 840 },
    4: { dmg: 18, pos: 20, stun: 52, kb: 6, gap: 2.4, last: 540, dropR: 0.95 },
    // Only in the adventure: frost, blood, stone and storm. On the ground and against resistance they are the element in KIN.
    11: { dmg: 17, pos: 20, stun: 22, kb: 6 }, 12: { dmg: 18, pos: 14, stun: 24, kb: 8 }, 13: { dmg: 16, pos: 44, stun: 32, kb: 32 }, 14: { dmg: 15, pos: 18, stun: 34, kb: 5 },
  };
  // Marks on the floor carry the element that left them, or what it turned into.
  const WATER = 1, FIRE = 2, GRASS = 3, STATIC = 4, LIVE_WATER = 5, STEAM = 6, BARRIER = 7;
  const TURNED = { [LIVE_WATER]: 480, [STEAM]: 540, [BARRIER]: 720 }; // how long each lasts
  const GRASS_FIRE = 840; // burning vines last twice as long as a plain fire trail
  const STEAM_R = 1.35;
  const REACT_EVERY = 4; // electricity crosses a puddle one mark per this many frames
  const BURN_EVERY = 12; // and fire crosses vines slower
  const FIRE_DPS = 6;
  const KIN = { 1: 1, 2: 2, 3: 3, 4: 4, 11: 1, 12: 2, 13: 3, 14: 4 };
  const FROST = 11, BLOOD = 12, STONE = 13, STORM = 14, CHILL_FOR = 150, CHILL_SLOW = 0.45;
  const VINE_SLOW = 0.45;
  const SHOCK_STUN = 16;
  const SHOCK_EVERY = 110;
  const SHOCK_GRACE = 40; // time to walk off static after any stun
  const CAST_FRAMES = 24; // the short cast when the finished spell is triggered
  const CAST_LAG = 14;
  const CASTING_SPEED = 0.35; // walking speed while a rune or spell is being cast
  const SPELL_LIFE = 340;
  const SPIRAL_OUT = 0.42; // how fast a spiral opens; its arms are 2.6 apart
  const SPIRAL_REACH = 4.6; // a spiral ends this far from where it began

  // Lights stun a little less each time in one combo, so nobody can be locked down for ever.
  const COMBO_STUN = [1, 0.92, 0.58, 0.33];
  const LIGHT_CANCEL = 5; // frames after a light lands before the next attack may start
  const MAX_LIGHTS = 2; // lights in one string; after that only a heavy, or the full after-lag
  const WALL_SPEED = 9; // knockback faster than this into the wall stuns; light hits stay under it
  const WALL_STUN = 60; // one second
  const HOP_FRAMES = 8;
  const HOLD_FRAMES = 12; // one-button attack: held this long it becomes a heavy, let go sooner it stays a light
  const COMBO_HEAD_START = 9; // a heavy out of a landed light skips this much wind-up
  const DASH_FRAMES = 11;
  const DASH_SAFE = 8; // frames of the dash that cannot be hit
  const DASH_COOLDOWN = 16;
  const WINDED = 0.5; // walking speed after a dash, until walking would have got you just as far
  const LAG_DASH_LOCK = 10; // no attacks for this long after a dash out of after-lag
  const PARRY_LAG = 18; // after-lag of a parry that caught nothing
  const PARRY_STUN = 32;
  const REGEN_DELAY = 120; // two seconds without being hit
  const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  const TILE_R = 0.42; // a little slimmer than the body, so gaps of one tile can be walked
  const DECAY = 0.92; // knockback speed kept each frame
  const COUNTDOWN = 60;
  const MERCY = 22; // adventure: untouchable for this long after a stun
  const DRINK_AT = 42; // adventure: a flask heals this far into the drink; a hit before that saves the flask

  function player(x, fx, hero) {
    const kit = Object.assign({}, PLAIN, hero >= 0 ? HEROES[hero].kit : null);
    return {
      hero, kit,
      x, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, fx, fy: 0,
      hp: kit.hp, posture: 100 /* 100 is steady, 0 is broken; the bar on screen shows 100 minus this */, sinceHit: 999,
      state: "free", t: 0, move: null, resolved: false, landed: -1, attackId: 0, side: 1,
      dx: 0, dy: 0, ox: 0, oy: 0, lagDash: false, dashCd: 0, lead: 0 /* how far dashing has put you ahead of walking */, sinceDash: 99, noAttack: 0,
      stun: 0, walled: false, combo: 0, buf: null, bufAge: 0, chain: 0, hold: 0, wait: 0,
      safe: 0, struck: 0, taken: 0, shrug: 0, // the last spell that hit, how much of it, and the last one parried
      runes: [], rune: 0, bufRune: 0, clone: null, shockCd: 0, done: [], // done = who this blow has already met
    };
  }

  // heroes: a number from HEROES for each player; without it both are plain fighters.
  function create(opts) {
    opts = opts || {};
    const who = opts.heroes || [-1, -1];
    return {
      frame: 0, freeze: 0, phase: "ready", timer: COUNTDOWN, winner: -1,
      practice: !!opts.practice, arena: opts.arena || 0,
      cfg: Object.assign({}, DEFAULTS, opts.cfg),
      players: [player(-5, 1, who[0]), player(5, -1, who[1])],
      spells: [], marks: [], nextId: 1,
      events: [],
    };
  }

  const NO_INPUT = { mx: 0, my: 0, ax: 0, ay: 0, light: false, heavy: false, dodge: false, rune: 0, cast: false, drink: false, hold: false /* the one attack button is down */ };

  const recovery = (s, m) => Math.round(m.rec * s.cfg.lag);

  // The frame of the current attack from which a dash can cut the after-lag short.
  function escapeFrame(s, p) {
    const m = moveOf(p);
    return m.su + m.ac + Math.round(recovery(s, m) * s.cfg.escape);
  }

  // Which part of an attack a player is in: "start", "active", "lag" or null.
  function stage(p) {
    if (p.state !== "attack") return null;
    const m = moveOf(p);
    return p.t < m.su ? "start" : p.t < m.su + m.ac ? "active" : "lag";
  }

  function setState(p, name) {
    p.state = name;
    p.t = 0;
  }

  function startAttack(s, p, i, inp, heavy, fromDash) {
    let name;
    if (fromDash) name = heavy ? "spin" : "lunge";
    else {
      // The walking direction, seen from where you aim, picks the move.
      const fwd = inp.mx * p.fx + inp.my * p.fy, side = inp.my * p.fx - inp.mx * p.fy;
      const still = fwd * fwd + side * side < 0.09, across = Math.abs(side) > Math.abs(fwd);
      name = (heavy ? "heavy" : "light") + (still ? "Swing" : across ? (side < 0 ? "Left" : "Right") : fwd > 0 ? "Stab" : "Counter");
    }
    setState(p, "attack");
    p.move = name;
    p.ox = p.x; // a counter still catches a blow aimed at where its hop began
    p.oy = p.y;
    p.chain = 1;
    p.resolved = false;
    p.landed = -1;
    p.done = [];
    p.attackId++;
    p.side = -p.side;
    p.buf = null;
    p.wait = 0;
    p.safe = 0;
    s.events.push({ type: "attack", who: i, move: name, t: 0, hold: p.hold > 0 });
  }

  function startDash(s, p, i, inp, fromLag) {
    const l = Math.sqrt(inp.mx * inp.mx + inp.my * inp.my);
    setState(p, "dash");
    p.dx = inp.mx / l;
    p.dy = inp.my / l;
    p.ox = p.x;
    p.oy = p.y;
    p.lagDash = fromLag;
    p.buf = null;
    s.events.push({ type: "dash", who: i });
  }

  const undecided = (p) => p.hold > 0 && stage(p) === "start" && !moveOf(p).heavy && moveOf(p).shape !== "counter";

  // Touch has one attack button. A press starts the light at once, so nothing waits for the
  // finger to lift; while it stays down the blow doesn't land, and after HOLD_FRAMES the same
  // wind-up carries on as the heavy. Both take exactly as long as with two buttons.
  // Backwards it is always the light counter: its parry window opens at the press.
  function holding(s, p, i, down) {
    if (!down) {
      if (undecided(p)) s.events.push({ type: "loose", who: i, move: p.move, t: p.t });
      p.hold = 0;
    } else if (++p.hold === HOLD_FRAMES) {
      if (undecided(p)) {
        p.move = p.move === "lunge" ? "spin" : p.move.replace("light", "heavy");
        p.t += p.wait + (p.chain > 1 ? COMBO_HEAD_START : 0);
        s.events.push({ type: "attack", who: i, move: p.move, t: p.t });
      } else if (!(p.state === "attack" && p.t <= p.hold)) { p.buf = "heavy"; p.bufAge = 0; }
    }
  }

  function think(s, p, i, inp) {
    const moving = inp.mx * inp.mx + inp.my * inp.my > 0.04;
    const wantAttack = p.buf === "light" || p.buf === "heavy";
    const m = p.move && moveOf(p);

    if (p.state === "fall") {
      if (p.t === FALL_FRAMES) climb(s, p, i);
      return;
    }
    if (p.state === "attack") {
      const st = stage(p);
      if (st === "lag" && p.t >= escapeFrame(s, p) && p.buf === "dodge" && moving && p.dashCd <= 0) return startDash(s, p, i, inp, true);
      if (!m.heavy && p.landed >= 0 && p.t >= p.landed + LIGHT_CANCEL && (p.buf === "heavy" || (p.buf === "light" && p.chain < MAX_LIGHTS))) {
        aim(p, inp, 1);
        const heavy = p.buf === "heavy", chain = p.chain;
        startAttack(s, p, i, inp, heavy, false);
        p.chain = chain + 1;
        if (heavy && moveOf(p).shape !== "counter") p.t = s.events[s.events.length - 1].t = COMBO_HEAD_START;
        return;
      }
      if (p.t >= m.su + m.ac + recovery(s, m)) setState(p, "free");
    } else if (p.state === "dash") {
      if (p.perks && p.t % 3 === 1) for (let e = 2; e < 5; e++) if (p.perks.trail[e]) lay(s, p, i, e, p.x, p.y, 0.6 * (1 + p.perks.wide), p.perks.trail[e]);
      if (wantAttack && !p.lagDash && p.t >= 3) {
        aim(p, inp, 1);
        return startAttack(s, p, i, inp, p.buf === "heavy", true);
      }
      if (p.t >= DASH_FRAMES) {
        setState(p, "free");
        p.dashCd = DASH_COOLDOWN;
        p.sinceDash = p.lagDash ? 99 : 0;
        p.noAttack = p.lagDash ? LAG_DASH_LOCK : 0;
      }
    } else if (p.state === "parry") {
      if (p.t >= parryTime(s, p) + PARRY_LAG) setState(p, "free");
    } else if (p.state === "stun") {
      if (p.t >= p.stun) {
        setState(p, "free");
        p.combo = 0;
        p.walled = false;
        if (s.world && !i) p.safe = MERCY; // a crowd must not juggle you
      }
    } else if (p.state === "drink") {
      if (p.t === DRINK_AT) { p.hp = Math.min(p.kit.hp, p.hp + p.kit.hp * p.flaskHeal); p.flasks--; s.events.push({ type: "drink", who: i }); }
      if (p.t >= DRINK_AT + 14) setState(p, "free");
    } else if (p.state === "rune") {
      if (p.t >= runeTime(s, p)) {
        if (p.runes.length === 4) p.runes = []; // a fifth rune starts a new spell
        const part = slotOf(p, p.runes.length, p.rune), what = part ? part.id : p.rune; // the adventure: whatever rune lies in that slot
        if (p.slots) p.parts = (p.parts || []).slice(0, p.runes.length).concat(part);
        p.runes.push(what);
        if (p.runes.length === 1) p.clone = what === 3 ? { x: p.x, y: p.y } : null;
        s.events.push({ type: "rune", who: i, slot: p.runes.length - 1, value: what });
        setState(p, "free");
      }
    } else if (p.state === "cast") {
      if (p.t === CAST_FRAMES) release(s, p, i);
      if (p.t >= CAST_FRAMES + CAST_LAG) setState(p, "free");
    }

    // Attacking or dodging drops the rune being cast, never the finished ones.
    if (p.state === "free" || p.state === "rune") {
      aim(p, inp, 1);
      if (p.state === "free" && p.buf === "drink") {
        p.buf = null;
        if (p.flasks > 0 && p.hp < p.kit.hp) { setState(p, "drink"); s.events.push({ type: "drinkStart", who: i }); }
      } else if (p.state === "free" && p.buf === "rune" && p.slots && !slotOf(p, p.runes.length % 4, p.bufRune)) {
        s.events.push({ type: "locked", who: i, slot: p.runes.length % 4, value: p.bufRune });
        p.buf = null;
      } else if (p.state === "free" && p.buf === "rune") {
        setState(p, "rune");
        p.rune = p.bufRune;
        p.buf = null;
        s.events.push({ type: "runeStart", who: i });
      } else if (p.buf === "cast" && p.runes.length === 4) {
        setState(p, "cast");
        p.buf = null;
        s.events.push({ type: "cast", who: i });
      } else if (p.buf === "dodge") {
        if (!moving) {
          setState(p, "parry");
          p.ox = p.x;
          p.oy = p.y;
          p.buf = null;
          s.events.push({ type: "parryStart", who: i });
        } else if (p.dashCd <= 0) startDash(s, p, i, inp, false);
      } else if (wantAttack && p.noAttack <= 0) {
        startAttack(s, p, i, inp, p.buf === "heavy", p.sinceDash < 6);
      }
    } else if (p.state === "cast" && p.t < CAST_FRAMES) aim(p, inp, 1);
    else if (stage(p) === "start" && p.t < moveOf(p).su * 0.6) {
      aim(p, inp, 0.25); // a little tracking early in the wind-up
    }
  }

  function aim(p, inp, k) {
    let x = p.fx + (inp.ax - p.fx) * k;
    let y = p.fy + (inp.ay - p.fy) * k;
    if (inp.ax === 0 && inp.ay === 0) return;
    const l = Math.sqrt(x * x + y * y);
    if (l < 0.001) return;
    p.fx = x / l;
    p.fy = y / l;
  }

  function travel(s, p, i, inp) {
    let tx = 0, ty = 0, grip = 0.38;
    const walk = s.cfg.move * p.kit.move;
    if (p.state === "free" || p.state === "rune" || p.state === "cast" || p.state === "drink") {
      const v = s.cfg.move * p.kit.move * (p.state === "free" ? 1 : CASTING_SPEED) * (standsIn(s, p, GRASS) ? VINE_SLOW + (p.perks ? (1 - VINE_SLOW) * p.perks.vines : 0) : 1) * (p.state === "free" && p.lead > 0 ? WINDED : 1) * (p.chill > 0 ? CHILL_SLOW : 1);
      tx = inp.mx * v;
      ty = inp.my * v;
    } else if (p.state === "attack") {
      const m = moveOf(p), st = stage(p);
      if (m.shape === "counter") {
        if (p.t <= HOP_FRAMES) {
          tx = (-p.fx * m.hop * FPS) / HOP_FRAMES;
          ty = (-p.fy * m.hop * FPS) / HOP_FRAMES;
        }
        grip = 0.8;
      } else if (st === "start") {
        tx = inp.mx * s.cfg.move * p.kit.move * 0.3;
        ty = inp.my * s.cfg.move * p.kit.move * 0.3;
      }
      if (m.shape !== "counter" && p.t >= m.su - 3 && st !== "lag" && !undecided(p)) { // the step forward waits until it is clear which blow it is
        const slide = m.off ? m.off * m.slide : 0;
        tx = p.fx * m.step - p.fy * slide;
        ty = p.fy * m.step + p.fx * slide;
        grip = 0.6;
      }
    } else if (p.state === "dash") {
      // A dash gets you ahead of walking once. Until you have paid that back, by walking slower for a
      // moment, another dash is shorter, so dashing in a row never travels faster than walking.
      if (p.t <= 1) p.owed = p.lead;
      const v = Math.max(walk * 0.8, ((s.cfg.dash * p.kit.dash - p.owed) * FPS) / DASH_FRAMES);
      tx = p.dx * v; ty = p.dy * v;
      grip = 1;
    }
    p.vx += (tx - p.vx) * grip;
    p.vy += (ty - p.vy) * grip;
    if (p.lead > 0 || p.state === "dash") p.lead = Math.max(0, p.lead + (Math.sqrt(p.vx * p.vx + p.vy * p.vy) - walk) / FPS);
    if (s.world) { // in small steps, so nobody is thrown clean through a wall
      const v = Math.abs(p.vx + p.kx) + Math.abs(p.vy + p.ky), n = Math.ceil(v / FPS / 0.3) || 1;
      for (let k = 0; k < n; k++) { p.x += (p.vx + p.kx) / FPS / n; p.y += (p.vy + p.ky) / FPS / n; tiles(s, p, i); }
    } else {
      p.x += (p.vx + p.kx) / FPS;
      p.y += (p.vy + p.ky) / FPS;
    }
    p.kx *= DECAY;
    p.ky *= DECAY;
    if (p.kx * p.kx + p.ky * p.ky < 0.04) p.kx = p.ky = 0;
  }

  // The ground under a fighter: walls, pillars, the edge and holes.
  function wall(s, p, i) {
    if (p.state === "fall") return;
    if (s.world) return tiles(s, p, i);
    const A = place(s);
    for (const w of A.solids) {
      const cx = Math.max(w[0], Math.min(w[1], p.x)), min = w[3] + BODY_R;
      let nx = p.x - cx, ny = p.y - w[2], d = Math.sqrt(nx * nx + ny * ny);
      if (d >= min) continue;
      if (d < 0.001) { nx = 0; ny = 1; } else { nx /= d; ny /= d; }
      p.x = cx + nx * min; p.y = w[2] + ny * min;
      slam(s, p, i, -nx, -ny, cx + nx * w[3], w[2] + ny * w[3]);
    }
    // Nobody walks or dashes off by themselves; it takes a knock.
    const loose = p.state === "stun";
    for (const [x, y, r] of A.pits) {
      const dx = p.x - x, dy = p.y - y, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (loose && d < r) return drop(s, p, i, x, y);
      if (!loose && d < r + 0.25) { p.x = x + (dx / d) * (r + 0.25); p.y = y + (dy / d) * (r + 0.25); }
    }
    const d = Math.sqrt(p.x * p.x + p.y * p.y), max = ARENA_R - (A.drop ? 0.25 : BODY_R);
    if (d <= max) return;
    const nx = p.x / d, ny = p.y / d;
    if (A.drop && loose) { if (d > ARENA_R) drop(s, p, i, p.x + nx, p.y + ny); return; }
    p.x = nx * max;
    p.y = ny * max;
    if (!A.drop) slam(s, p, i, nx, ny, nx * ARENA_R, ny * ARENA_R);
  }

  // The same for a world of tiles, each one unit square.
  function tiles(s, p, i) {
    const x0 = Math.floor(p.x), y0 = Math.floor(p.y);
    for (const [a, b] of AROUND) { // straight neighbours first, so nobody catches on a corner between two
      const u = x0 + a, v = y0 + b;
      if (!tile(s, u, v)) continue;
      const cx = Math.max(u, Math.min(u + 1, p.x)), cy = Math.max(v, Math.min(v + 1, p.y));
      let nx = p.x - cx, ny = p.y - cy;
      const d = Math.sqrt(nx * nx + ny * ny);
      if (d >= TILE_R) continue;
      if (d < 0.001) { nx = a ? -a : 0; ny = a ? 0 : -b || 1; } else { nx /= d; ny /= d; }
      p.x = cx + nx * TILE_R; p.y = cy + ny * TILE_R;
      slam(s, p, i, -nx, -ny, cx, cy);
    }
  }

  // Thrown against stone: nx, ny points into it, x, y is where it was hit.
  function slam(s, p, i, nx, ny, x, y) {
    const into = p.kx * nx + p.ky * ny;
    if (into <= 0) return;
    const hard = into > WALL_SPEED;
    const k = into * (hard ? 1.45 : 1);
    p.kx -= nx * k;
    p.ky -= ny * k;
    if (!hard) return;
    // Once per combo: a follow-up hit is the reward, a second wall stun is not.
    const stunned = p.state === "stun" && !p.walled;
    if (stunned) {
      p.stun = Math.max(p.stun, p.t + Math.round(WALL_STUN * s.cfg.stun));
      p.walled = true;
      s.freeze = Math.max(s.freeze, Math.round(6 * s.cfg.hitstop));
    }
    s.events.push({ type: "wall", who: i, stunned, x, y, nx, ny, power: into });
  }

  function drop(s, p, i, x, y) {
    setState(p, "fall");
    p.ox = x; p.oy = y; // where the fall leads, for the picture
    p.buf = null; p.walled = false; p.combo = 0;
    p.kx *= 0.3; p.ky *= 0.3; p.vx = p.vy = 0;
    s.events.push({ type: "fall", who: i, x: p.x, y: p.y });
  }

  // A fall costs health, and you come back on solid ground away from the other.
  function climb(s, p, i) {
    p.hp = Math.max(s.practice ? 1 : 0, p.hp - s.cfg.fall);
    p.sinceHit = 0;
    if (p.hp <= 0) return;
    const foe = s.players[1 - i], d = Math.sqrt(foe.x * foe.x + foe.y * foe.y);
    p.x = d > 0.5 ? (-foe.x / d) * 6 : i ? 6 : -6;
    p.y = d > 0.5 ? (-foe.y / d) * 6 : 0;
    p.kx = p.ky = p.vx = p.vy = 0;
    p.posture = 100;
    p.safe = FALL_SAFE;
    setState(p, "free");
    s.events.push({ type: "climb", who: i, x: p.x, y: p.y });
  }

  const inSolid = (s, x, y, r) => (s.world ? tile(s, x, y) === 1 : false) || place(s).solids.some((w) => {
    const dx = x - Math.max(w[0], Math.min(w[1], x)), dy = y - w[2];
    return dx * dx + dy * dy < (w[3] + r) * (w[3] + r);
  });
  const overPit = (s, x, y) => place(s).pits.some((q) => (x - q[0]) * (x - q[0]) + (y - q[1]) * (y - q[1]) < q[2] * q[2]);

  // Fire from below: it throws and hurts once, burns while it lasts, and works on the floor like any fire.
  function vents(s) {
    place(s).vents.forEach((v, k) => {
      if (ventState(s, v) !== 2) return;
      const first = (s.frame + v[3]) % VENT_EVERY === VENT_EVERY - VENT_ON;
      if (first) s.events.push({ type: "vent", x: v[0], y: v[1], r: v[2] });
      for (const m of s.marks) if (m.el !== FIRE && (m.x - v[0]) * (m.x - v[0]) + (m.y - v[1]) * (m.y - v[1]) < v[2] * v[2]) affect(s, m, FIRE, -1 - k);
      s.players.forEach((p) => {
        const dx = p.x - v[0], dy = p.y - v[1], d = Math.sqrt(dx * dx + dy * dy);
        if (passes(p) || d > v[2] + 0.2) return;
        if (!first) { p.hp = Math.max(s.practice ? 1 : 0, p.hp - (FIRE_DPS * s.cfg.spell) / FPS); return; }
        hurt(s, p, 6 * s.cfg.spell, 12, 24);
        p.kx = d > 0.05 ? (dx / d) * 13 : 13; p.ky = d > 0.05 ? (dy / d) * 13 : 0;
      });
    });
  }

  // Sine from plain arithmetic, so it is the same number in every browser.
  const PI = 3.141592653589793;
  function sin(a) {
    a -= Math.floor((a + PI) / (2 * PI)) * 2 * PI;
    if (a > PI / 2) a = PI - a;
    else if (a < -PI / 2) a = -PI - a;
    const q = a * a;
    return a * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - q / 72))));
  }

  // ---- spells ----

  // Where player i's spell appears and which way it goes, if released now.
  function spellStart(s, i) {
    const p = s.players[i], foe = foeOf(s, i), kind = p.runes[0];
    if (kind === 1 || kind > 10) return { x: p.x, y: p.y, dx: p.fx, dy: p.fy };
    let x = 0, y = 0;
    if (kind === 2) { x = foe.x * 2 - p.x; y = foe.y * 2 - p.y; }
    if (kind === 3 && p.clone) { x = p.clone.x; y = p.clone.y; }
    if (kind === 4 && s.world) { x = (p.x + foe.x) / 2; y = (p.y + foe.y) / 2; } // no arena, so between the two of you
    if (s.world && kind !== 3) { // never beyond a wall: as far as the way there is open
      const from = kind === 2 ? foe : p, n = Math.ceil(Math.sqrt((x - from.x) * (x - from.x) + (y - from.y) * (y - from.y)) / 0.3) || 1;
      const ex = (x - from.x) / n, ey = (y - from.y) / n;
      let k = 0;
      while (k < n && !inSolid(s, from.x + ex * (k + 1), from.y + ey * (k + 1), 0)) k++;
      x = from.x + ex * k; y = from.y + ey * k;
    }
    const d = Math.sqrt(x * x + y * y), max = s.world ? 1e9 : ARENA_R - 0.8;
    if (d > max) { x *= max / d; y *= max / d; }
    for (const w of place(s).solids) if (inSolid(s, x, y, 0.3) && Math.abs(y - w[2]) < w[3] + 0.3) y = w[2] + (y < w[2] ? -1 : 1) * (w[3] + 0.4);
    // From anywhere but the caster, the spell sets off towards the opponent.
    let dx = foe.x - x, dy = foe.y - y;
    const l = Math.sqrt(dx * dx + dy * dy);
    if (l < 0.01) { dx = p.fx; dy = p.fy; } else { dx /= l; dy /= l; }
    return { x, y, dx, dy };
  }

  // The things that fly when a spell is released.
  function volley(shape, path, el, who, cast, o) {
    const one = (turnBy) => {
      const c = sin(turnBy + PI / 2), n = sin(turnBy), dx = o.dx * c - o.dy * n, dy = o.dy * c + o.dx * n;
      return { id: 0, cast, who, shape, el, path, ox: o.x, oy: o.y, dx, dy, x: o.x, y: o.y, hx: dx, hy: dy, sx: 0, sy: 0, along: 0, dist: 0, turn: 0, t: 0, wait: 0, mark: 1.2, pushed: 0, hit: false, met: [], split: 0, pow: 1, last: 1 };
    };
    const round = path === 3 || path === 13;
    if (shape === 13) return [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const q = one(round ? (k * PI) / 4 : (((k * 5) % 8) / 7 - 0.5) * 0.55); q.hold = k * 6; return q; });
    if (shape !== 3) return [one(0)];
    // On a spiral the shards leave in all directions, otherwise in a fan.
    return [-2, -1, 0, 1, 2].map((k) => one(round ? (k * 2 * PI) / 5 : k * 0.27));
  }
  // The four bolts of a cross, along its arms.
  const quarters = (q) => [[q.hx, q.hy], [-q.hy, q.hx], [q.hy, -q.hx], [-q.hx, -q.hy]].map(([dx, dy]) => {
    const [b] = volley(5, 1, q.el, q.who, q.cast, { x: q.x, y: q.y, dx, dy });
    b.split = q.path; // remembers the path it came from, for its damage
    b.pow = q.pow; b.last = q.last;
    if (q.extra) Object.assign(b, q.extra, { extra: q.extra });
    return b;
  });

  // Swinging paths may lean out over the edge and come back; what counts is the line they follow.
  function ended(s, q) {
    if (q.path > 11) return q.over || q.t > 700;
    if (q.t >= SPELL_LIFE || (q.path !== 3 && q.dist > SHAPES[q.shape].range)) return true;
    if (q.path === 3) return SPIRAL_OUT * q.turn > SPIRAL_REACH;
    if (s.world) return q.along > ARENA_R;
    const x = q.ox + q.dx * q.along, y = q.oy + q.dy * q.along;
    return x * x + y * y > ARENA_R * ARENA_R;
  }

  const even = (shape, path) => (shape < 10 && path < 10 ? BALANCE[shape][path - 1] : REACH[shape][path < 10 ? path - 1 : path - 7]);
  const power = (shape, path) => even(shape, path)[0];
  const stay = (q) => (q.shape === 5 ? even(2, q.split) : even(q.shape, q.path))[1];
  const strength = (q) => (q.shape === 5 ? power(2, q.split) : power(q.shape, q.path));
  // The most a whole spell can do to one fighter; the shards of a star add up to it.
  const spellDamage = (s, runes, p) => (p ? p.kit.spell : 1) * ELEMENTS[runes[3]].dmg * power(runes[1], runes[2]) * (runes[1] === 4 ? SHAPES[4].share : 1) * s.cfg.spell * (p ? slotted(p, runes, "power") * school(p, KIN[runes[3]]) * (ORIGIN[runes[0]] || 1) : 1);

  function release(s, p, i) {
    const o = spellStart(s, i), [origin, shape, path, rune] = p.runes, el = KIN[rune], cast = s.nextId++;
    const spell = { shape, path, el, who: i, pow: slotted(p, p.runes, "power"), last: slotted(p, p.runes, "last"), round: origin === 1 || origin > 10 };
    if (p.slots) spell.extra = { skin: rune, fast: slotted(p, p.runes, "fast"), wide: slotted(p, p.runes, "wide"), crush: slotted(p, p.runes, "crush"), sip: gathered(p, "sip"), bare: rune === BLOOD || rune === STONE };
    if (origin > 10) from(s, p, spell, origin, o);
    else shoot(s, spell, o, 1, cast);
    if (p.slots && s.rnd && s.rnd() < gathered(p, "again")) later(s, { t: 22, spell, o, part: 1, n: 1 });
    s.events.push({ type: "release", who: i, el, skin: p.slots ? rune : undefined, origin, shape, x: o.x, y: o.y });
    p.runes = [];
    p.clone = null;
  }
  function shoot(s, spell, o, part, cast) {
    for (const q of volley(spell.shape, spell.path, spell.el, spell.who, cast || s.nextId++, o)) { q.id = s.nextId++; q.pow = spell.pow * part; q.last = spell.last * (part < 1 ? 0.55 : 1); /* many spells, short marks */ if (spell.extra) Object.assign(q, spell.extra, { extra: spell.extra }); if (spell.path === 13) q.round = spell.round; s.spells.push(q); }
  }
  const later = (s, what) => { (s.later = s.later || []).push(what); };
  // The origins of the adventure, which cast a spell more than once.
  function from(s, p, spell, origin, o) {
    const part = ORIGIN[origin];
    if (origin === 11) { // from both sides, to where you aim
      const f = foeOf(s, spell.who), d = f && f !== p && !f.off ? Math.max(2.5, Math.min(9, Math.hypot(f.x - p.x, f.y - p.y))) : 6;
      for (const k of [-1, 1]) {
        let x = o.x - o.dy * 1.8 * k, y = o.y + o.dx * 1.8 * k;
        if (inSolid(s, x, y, 0.2)) { x = o.x; y = o.y; }
        const dx = o.x + o.dx * d - x, dy = o.y + o.dy * d - y, l = Math.hypot(dx, dy) || 1;
        shoot(s, spell, { x, y, dx: dx / l, dy: dy / l }, part);
      }
    } else if (origin === 12) { shoot(s, spell, o, part); later(s, { t: 50, spell, o, part, n: 1 }); }
    else if (origin === 13) { // one shard or spark for each direction, of the others a whole spell
      const thin = spell.shape === 3 || spell.shape === 13, n = thin ? 10 : 6, cast = s.nextId++;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * PI, c = Math.cos(a), z = Math.sin(a), at = s.spells.length;
        shoot(s, spell, { x: o.x, y: o.y, dx: o.dx * c - o.dy * z, dy: o.dy * c + o.dx * z }, thin ? part * 2.4 : part, cast);
        if (thin) { const q = s.spells[at + (spell.shape === 3 ? 2 : 0)]; q.hold = 0; q.dx = q.hx = o.dx * c - o.dy * z; q.dy = q.hy = o.dy * c + o.dx * z; s.spells.length = at; s.spells.push(q); }
      }
    } else later(s, { t: 12, spell, o, part, n: 4, every: 55, totem: true, x: o.x + o.dx * 0.9, y: o.y + o.dy * 0.9 });
  }
  // Echoes and totems: spells that are still to come.
  function due(s) {
    for (const w of s.later) if (--w.t <= 0) {
      let o = w.o;
      if (w.totem) {
        const f = nearest(s, w.spell.who, w.x, w.y, 10);
        if (!f) { w.t = 10; w.idle = (w.idle || 0) + 10; if (w.idle > 480) w.n = 0; continue; }
        const dx = f.x - w.x, dy = f.y - w.y, l = Math.hypot(dx, dy) || 1; o = { x: w.x, y: w.y, dx: dx / l, dy: dy / l };
      }
      shoot(s, w.spell, o, w.part); w.n--; w.t = w.every || 0;
      s.events.push({ type: "release", who: w.spell.who, el: w.spell.el, skin: w.spell.extra ? w.spell.extra.skin : w.spell.el, origin: 1, shape: w.spell.shape, x: o.x, y: o.y });
    }
    s.later = s.later.filter((w) => w.n > 0);
  }
  function nearest(s, who, x, y, reach, not) {
    let best = reach * reach, at = null;
    s.players.forEach((f, j) => { if (!foes(s, who, j) || gone(f) || f.hp <= 0 || (not && not.includes(j))) return; const d = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y); if (d < best) { best = d; at = f; } });
    return at;
  }
  const again = (s, q) => { q.cast = s.nextId++; q.met = []; }; // it may hit the same enemy once more

  // The paths of the adventure: seeking, returning, orbit and ricochet.
  function roam(s, q) {
    const v = (SHAPES[q.shape].speed * PATH_SPEED[q.path] * (q.fast || 1)) / FPS, o = s.players[q.who];
    let x = q.x, y = q.y;
    q.t++;
    if (q.path === 13) {
      if (q.t === 1) { q.turn = Math.atan2(q.dy, q.dx); q.from = q.turn; }
      const mx = q.round ? o.x : q.ox, my = q.round ? o.y : q.oy, r = Math.min(ORBIT_R, 0.8 + q.t * 0.08);
      q.turn += Math.max(v, 0.09) / ORBIT_R;
      x = mx + Math.cos(q.turn) * r; y = my + Math.sin(q.turn) * r;
      if (q.turn - q.from > 2 * PI) { q.from = q.turn; again(s, q); }
      if (q.t > ORBIT_FOR) q.over = true;
      q.hx = -Math.sin(q.turn); q.hy = Math.cos(q.turn);
      q.sx = x - q.x; q.sy = y - q.y; q.x = x; q.y = y; q.dist += v;
      return;
    }
    const steer = (tx, ty, k) => { const l = Math.hypot(tx - q.x, ty - q.y) || 1, hx = q.hx + ((tx - q.x) / l) * k, hy = q.hy + ((ty - q.y) / l) * k, m = Math.hypot(hx, hy) || 1; q.hx = hx / m; q.hy = hy / m; };
    if (q.path === 11) { const f = nearest(s, q.who, q.x, q.y, 9, q.met); if (f) steer(f.x, f.y, 0.09); }
    if (q.path === 12) {
      if (!q.back && (q.dist > TURN_AT || inSolid(s, q.x + q.hx * v, q.y + q.hy * v, 0.2))) { q.back = true; again(s, q); }
      if (q.back) { steer(o.x, o.y, q.turn = Math.min(1, q.turn + 0.03)); if ((o.x - q.x) ** 2 + (o.y - q.y) ** 2 < 0.5 || q.dist > 26) q.over = true; }
    }
    if (q.path === 14) {
      if (inSolid(s, q.x + q.hx * v, q.y, 0.2)) { q.hx = -q.hx; bounce(s, q); }
      if (inSolid(s, q.x, q.y + q.hy * v, 0.2)) { q.hy = -q.hy; bounce(s, q); }
      if (q.dist > 24) q.over = true;
    }
    q.sx = q.hx * v; q.sy = q.hy * v; q.x += q.sx; q.y += q.sy; q.dist += v; q.along = q.dist;
  }
  function bounce(s, q, last) {
    if ((q.turn += 1) > BOUNCES) { q.over = true; return; }
    again(s, q);
    if (last === undefined) return;
    q.met.push(last);
    const f = nearest(s, q.who, q.x, q.y, 7, q.met), dx = f ? f.x - q.x : -q.hx, dy = f ? f.y - q.y : -q.hy, l = Math.hypot(dx, dy) || 1;
    q.hx = dx / l; q.hy = dy / l;
  }

  function fly(q) {
    const v = (SHAPES[q.shape].speed * PATH_SPEED[q.path] * (q.fast || 1)) / FPS;
    let across = 0;
    q.t++;
    if (q.wait > 0) { q.wait--; q.sx = q.sy = 0; return; }
    if (q.path === 3) { // opens outwards around the place it came from
      q.turn += v / Math.max(SPIRAL_OUT * q.turn, 0.9);
      const r = SPIRAL_OUT * q.turn;
      q.along = r * sin(q.turn + PI / 2);
      across = r * sin(q.turn);
    } else if (q.path === 2) { // a wide sweep to one side and back, at an even pace
      const w = (2 * PI) / SINE_LONG, slope = SINE_WIDE * w * sin(q.along * w + PI / 2);
      q.along += v / Math.sqrt(1 + slope * slope);
      across = SINE_WIDE * sin(q.along * w);
    } else if (q.path === 4) {
      const corner = ZIG_LEG * (q.turn + 0.5);
      q.along += (v * ZIG_LEG) / Math.sqrt(ZIG_LEG * ZIG_LEG + 4 * ZIG_WIDE * ZIG_WIDE);
      if (q.along >= corner) { q.along = corner; q.turn++; q.wait = ZIG_STOP; }
      const k = q.along / (2 * ZIG_LEG) + 0.25, f = k - Math.floor(k); // triangle wave
      across = ZIG_WIDE * (f < 0.5 ? 4 * f - 1 : 3 - 4 * f);
    } else q.along += v;
    const x = q.ox + q.dx * q.along - q.dy * across, y = q.oy + q.dy * q.along + q.dx * across;
    q.sx = x - q.x; q.sy = y - q.y;
    const l = Math.sqrt(q.sx * q.sx + q.sy * q.sy);
    if (l > 0.0001) { q.hx = q.sx / l; q.hy = q.sy / l; }
    q.x = x;
    q.y = y;
    q.dist += l;
  }

  function spellTouches(q, p, size) {
    const S = SHAPES[q.shape], dx = p.x - q.x, dy = p.y - q.y;
    const px = dx * q.hx + dy * q.hy, py = -dx * q.hy + dy * q.hx, reach = S.rad + (size === undefined ? BODY_R : size);
    for (const [x0, y0, x1, y1] of S.segs) {
      const ex = x1 - x0, ey = y1 - y0, len = ex * ex + ey * ey;
      const k = len ? Math.max(0, Math.min(1, ((px - x0) * ex + (py - y0) * ey) / len)) : 0;
      const cx = px - x0 - ex * k, cy = py - y0 - ey * k;
      if (cx * cx + cy * cy <= reach * reach) return true;
    }
    return false;
  }

  function leaveMark(s, q, x, y, r) {
    if (q.bare) return;
    if ((!s.world && x * x + y * y > (ARENA_R - 0.2) * (ARENA_R - 0.2)) || inSolid(s, x, y, 0.1) || overPit(s, x, y)) return;
    const o = s.players[q.who], X = o.perks;
    if (X) r *= (1 + X.wide) * (q.wide || 1);
    s.marks.push({ id: s.nextId++, src: q.cast, el: q.el, x, y, r, t: Math.round(ELEMENTS[q.el].last * s.cfg.floor * stay(q) * q.last * (X ? 1 + X.last : 1)) });
    if (s.world) s.marks[s.marks.length - 1].hot = o.kit.spell * (1 + (X ? X.burn : 0)); // stronger casters leave hotter fires
    if (s.marks.length > 320) s.marks.shift();
  }

  function turn(s, m, el, src, t) {
    m.el = el;
    m.from = m.src; // both spells that made it can pass
    m.src = src;
    m.t = t || Math.round(TURNED[el] * s.cfg.floor);
    if (el === STEAM) m.r = STEAM_R;
    if (!s.events.some((e) => e.type === "react" && e.el === el)) s.events.push({ type: "react", el, x: m.x, y: m.y });
  }

  // What element `by` does to a mark. src is the spell behind it, t its time left.
  function affect(s, m, by, src, t) {
    if (by === FIRE && (m.el === WATER || m.el === LIVE_WATER)) turn(s, m, STEAM, src);
    else if (by === FIRE && m.el === GRASS) turn(s, m, FIRE, src, Math.round(GRASS_FIRE * s.cfg.floor));
    else if (by === WATER && m.el === FIRE) turn(s, m, STEAM, src);
    else if (by === WATER && m.el === STATIC) turn(s, m, LIVE_WATER, src);
    else if (by === STATIC && m.el === WATER) turn(s, m, LIVE_WATER, src);
    else if (by === LIVE_WATER && m.el === WATER) turn(s, m, LIVE_WATER, src, t);
    else if (by === STATIC && m.el === GRASS) turn(s, m, BARRIER, src);
    else return false;
    return true;
  }

  // Marks that touch react with each other, which is how a reaction spreads.
  function react(s) {
    if (s.frame % REACT_EVERY) return;
    const burn = s.frame % BURN_EVERY === 0, now = s.marks.map((m) => m.el), M = s.marks;
    for (let i = 0; i < M.length; i++) {
      const a = M[i], by = now[i];
      if (by === STEAM || by === BARRIER || by === GRASS) continue;
      for (let j = 0; j < M.length; j++) {
        const m = M[j];
        // Both must still be what they were at the start, so a reaction moves one mark at a time.
        if (i === j || a.gone || m.gone || a.el !== by || m.el !== now[j] || by === m.el) continue;
        if (by === FIRE && m.el === GRASS && !burn) continue;
        const dx = a.x - m.x, dy = a.y - m.y, r = (a.r + m.r) * 0.75;
        if (dx * dx + dy * dy > r * r) continue;
        const el = m.el;
        if (!affect(s, m, by, a.src, a.t)) continue;
        // Fire is put out by water, and static is spent on what it hardens.
        if ((by === FIRE && el !== GRASS) || (by === STATIC && el === GRASS)) a.gone = true;
      }
    }
    s.marks = M.filter((m) => !m.gone);
  }

  const barrierSize = (m) => m.r * 0.8;

  function breakBarriers(s, test) {
    let hit = null;
    for (const m of s.marks) if (m.el === BARRIER && test(m)) { m.gone = true; hit = m; }
    if (!hit) return false;
    s.marks = s.marks.filter((m) => !m.gone);
    s.events.push({ type: "crack", x: hit.x, y: hit.y });
    return true;
  }

  // Barriers are solid for both players.
  function barriers(s, p, i) {
    if (p.state === "fall") return;
    for (const m of s.marks) {
      if (m.el !== BARRIER) continue;
      let nx = p.x - m.x, ny = p.y - m.y, d = Math.sqrt(nx * nx + ny * ny);
      const min = barrierSize(m) + BODY_R;
      if (d >= min) continue;
      if (d < 0.001) { nx = 1; ny = 0; } else { nx /= d; ny /= d; }
      p.x = m.x + nx * min;
      p.y = m.y + ny * min;
      const into = -(p.kx * nx + p.ky * ny);
      if (into > 0) {
        p.kx += nx * into;
        p.ky += ny * into;
        if (into > 8) {
          if (p.state === "stun") p.stun = Math.max(p.stun, p.t + 18);
          s.events.push({ type: "wall", who: i, x: m.x, y: m.y, power: into });
        }
      }
    }
  }

  // Is a barrier or a wall standing between two fighters?
  function shielded(s, a, b) {
    const ex = b.x - a.x, ey = b.y - a.y, l = ex * ex + ey * ey || 1;
    if (s.world || place(s).solids.length) {
      const n = Math.ceil(Math.sqrt(l) / 0.3);
      for (let k = 1; k < n; k++) if (inSolid(s, a.x + (ex * k) / n, a.y + (ey * k) / n, -0.1)) return true;
    }
    return s.marks.some((m) => {
      if (m.el !== BARRIER) return false;
      const k = Math.max(0, Math.min(1, ((m.x - a.x) * ex + (m.y - a.y) * ey) / l));
      const dx = a.x + ex * k - m.x, dy = a.y + ey * k - m.y, r = barrierSize(m) * 0.8;
      return dx * dx + dy * dy < r * r;
    });
  }

  function inMark(s, p, els) {
    for (const m of s.marks) {
      if (!els.includes(m.el) || (m.mine !== undefined && s.players[m.mine] === p)) continue;
      const dx = p.x - m.x, dy = p.y - m.y, r = m.r + 0.2;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }
  const hidden = (s, p) => inMark(s, p, [STEAM]);

  // A spell reaches a fighter. Returns true when it was parried.
  function strike(s, q, p, nx, ny, to) {
    if (p.shrug === q.cast) return true;
    if (p.dodged === q.cast) return false;
    if (p.struck !== q.cast && evades(s, p, to, s.players[q.who])) { p.dodged = q.cast; return false; }
    if (guards(s, p)) { // a counter blocks a spell too, but there is nobody near to answer
      p.shrug = q.cast; // all of it, also the shards still on their way
      setState(p, "free");
      s.freeze = Math.max(s.freeze, Math.round(6 * s.cfg.hitstop));
      s.events.push({ type: "parry", who: to, x: q.x, y: q.y });
      return true;
    }
    const E = ELEMENTS[q.skin || q.el], S = SHAPES[q.shape], had = p.hp;
    if (p.struck !== q.cast) { p.struck = q.cast; p.taken = 0; }
    const share = Math.min(S.share, 1 - p.taken), small = S.share < 0.6;
    if (share <= 0.001) return false;
    p.taken += share;
    const l = Math.sqrt(nx * nx + ny * ny);
    if (l < 0.01) { nx = q.hx; ny = q.hy; } else { nx /= l; ny /= l; }
    hurt(s, p, E.dmg * strength(q) * share * s.cfg.spell * s.players[q.who].kit.spell * q.pow * school(s.players[q.who], q.el), E.pos * share * (q.crush || 1), small ? E.stun * 0.6 : q.shape === 4 ? 26 : E.stun, q.el, s.players[q.who]); // being carried is long enough by itself
    if (q.skin) twist(s, q, p, to, had - p.hp);
    const kb = E.kb * (small ? 0.4 : q.shape === 4 ? 0.2 : 1);
    p.kx = nx * kb; p.ky = ny * kb;
    s.freeze = Math.max(s.freeze, Math.round((small ? 3 : 9) * s.cfg.hitstop));
    s.events.push({ type: "spellHit", who: q.who, target: to, el: q.el, skin: q.skin, shape: q.shape, small, x: p.x, y: p.y, nx, ny, power: kb });
    if (!bursts(q)) for (const [ox, oy] of small ? [[0, 0]] : [[0, 0], [0.9, 0], [-0.45, 0.8], [-0.45, -0.8]]) leaveMark(s, q, p.x + ox, p.y + oy, small ? 0.6 : 0.8);
    return false;
  }

  // What frost, blood and storm do besides the damage, and runes that heal.
  function twist(s, q, p, to, dealt) {
    const o = s.players[q.who], back = q.sip + (q.skin === BLOOD ? 0.25 : 0);
    if (back > 0 && dealt > 0) o.hp = Math.min(o.kit.hp, o.hp + dealt * back);
    if (q.skin === FROST) p.chill = CHILL_FOR;
    if (q.skin === STORM) {
      const met = [to];
      for (let k = 0; k < 2; k++) {
        const f = nearest(s, q.who, p.x, p.y, 4.5, met);
        if (!f) break;
        met.push(s.players.indexOf(f));
        hurt(s, f, dealt * 0.45, 8, 14, q.el, o);
        s.events.push({ type: "arc", x: p.x, y: p.y, tx: f.x, ty: f.y, skin: q.skin });
      }
    }
  }
  const bursts = (q) => q.shape === 1 || q.shape === 12;

  function burst(s, q) {
    const d = Math.sqrt(q.x * q.x + q.y * q.y), max = s.world ? 1e9 : ARENA_R - 0.4;
    if (d > max) { q.x *= max / d; q.y *= max / d; }
    const near = (m, r) => (m.x - q.x) * (m.x - q.x) + (m.y - q.y) * (m.y - q.y) < r * r;
    const covered = s.players.map((p, j) => foes(s, q.who, j) && shielded(s, q, p));
    for (const m of s.marks) if (m.src !== q.cast && m.el !== q.el && near(m, BURST_R + m.r * 0.5)) affect(s, m, q.el, q.cast);
    breakBarriers(s, (m) => m.src !== q.cast && m.from !== q.cast && near(m, BURST_R));
    s.events.push({ type: "burst", who: q.who, el: q.el, skin: q.skin, x: q.x, y: q.y, r: BURST_R });
    s.players.forEach((p, j) => {
      if (foes(s, q.who, j) && s.phase === "fight" && !covered[j] && !passes(p) && near(p, BURST_R + BODY_R)) strike(s, q, p, p.x - q.x + q.hx * 0.6, p.y - q.y + q.hy * 0.6, j);
    });
    leaveMark(s, q, q.x, q.y, 0.9);
    for (let i = 0; i < 6; i++) leaveMark(s, q, q.x + 1.35 * sin((i * PI) / 3 + PI / 2), q.y + 1.35 * sin((i * PI) / 3), 0.8);
  }

  function moveSpells(s) {
    const born = [];
    if (s.later && s.later.length) due(s);
    for (const q of s.spells) {
      if (q.hold > 0) { q.hold--; q.sx = q.sy = 0; continue; }
      const S = SHAPES[q.shape], E = ELEMENTS[q.el], thru = q.path === 13;
      if (q.shape === 12 && q.rest) { q.rest--; q.sx = q.sy = 0; if (!q.rest || nearest(s, q.who, q.x, q.y, MINE_NEAR)) { q.done = true; burst(s, q); } continue; }
      if (q.path > 10) roam(s, q); else fly(q);
      if (q.shape === 12 && q.path !== 13 && (q.dist >= MINE_AT || inSolid(s, q.x, q.y, 0.25))) { if (inSolid(s, q.x, q.y, 0.25)) { q.x -= q.sx; q.y -= q.sy; } q.rest = MINE_WAITS; continue; }
      if (q.dist >= q.mark) {
        q.mark += Math.max(E.gap, S.gap);
        for (const o of S.drops) leaveMark(s, q, q.x - q.hy * o, q.y + q.hx * o, E.dropR ? E.dropR * (S.dropR < 0.5 ? 0.6 : 1) : S.dropR);
      }
      for (const m of s.marks) if (m.src !== q.cast && m.el !== q.el && spellTouches(q, m, m.r * 0.7)) affect(s, m, q.el, q.cast);
      // A barrier stops a spell and breaks, except the ones this spell has just made.
      const wall = s.marks.find((m) => m.el === BARRIER && m.src !== q.cast && m.from !== q.cast && spellTouches(q, m, barrierSize(m)));
      const out = !s.world && q.x * q.x + q.y * q.y > ARENA_R * ARENA_R, met = [];
      if (s.phase === "fight" && !out) s.players.forEach((p, j) => { if (foes(s, q.who, j) && !passes(p) && spellTouches(q, p)) met.push(j); });
      if (wall) {
        q.done = true;
        if (!bursts(q)) breakBarriers(s, (m) => (m.x - wall.x) * (m.x - wall.x) + (m.y - wall.y) * (m.y - wall.y) < 1.7);
      } else if (ended(s, q) || (!thru && inSolid(s, q.x, q.y, 0.2))) q.done = true;
      else if (met.length && bursts(q)) q.done = true;
      else if (met.length && q.shape === 4) { // the wave hits each fighter once, and carries whoever it has hit
        for (const j of met) {
          const p = s.players[j];
          if (q.met.includes(j)) { if (q.pushed < CARRY) carry(s, q, p, j); }
          else if (strike(s, q, p, q.hx, q.hy, j)) q.done = true;
          else { q.hit = true; q.met.push(j); }
        }
      } else if (met.length && q.shape === 11) { // the lance goes through them all
        for (const j of met) if (!q.met.includes(j)) { q.met.push(j); if (strike(s, q, s.players[j], q.hx, q.hy, j)) q.done = true; }
      } else if (met.length && q.shape === 14) { // the wheel rolls over them
        q.rolled = q.rolled || {};
        for (const j of met) if (q.t - (q.rolled[j] || -99) >= 26) { q.rolled[j] = q.t; if (strike(s, q, s.players[j], q.hx, q.hy, j)) q.done = true; }
      } else if (met.length) {
        const j = met[0], p = s.players[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (q.met.includes(j)) continue;
        strike(s, q, p, dx / d + q.hx, dy / d + q.hy, j);
        if (q.path === 14 && q.turn < BOUNCES) bounce(s, q, j);
        else if (q.path === 12 && !q.back) { q.back = true; again(s, q); q.met.push(j); }
        else q.done = true;
      } else if (q.shape === 2 && q.path !== 12 && q.path !== 13 && q.dist >= (q.path === 3 ? SPLIT_SPIRAL : SPLIT_AT)) {
        q.done = true;
        for (const b of quarters(q)) { b.id = s.nextId++; born.push(b); }
        s.events.push({ type: "split", who: q.who, el: q.el, skin: q.skin, x: q.x, y: q.y });
      }
      if (q.done && bursts(q)) burst(s, q);
    }
    s.spells = s.spells.filter((q) => !q.done).concat(born);
    for (const m of s.marks) m.t--;
    s.marks = s.marks.filter((m) => m.t > 0);
    react(s);
  }

  // The wave carries whoever it hit, and presses them hard into the wall.
  function carry(s, q, p, j) {
    q.pushed++;
    p.x += q.sx; p.y += q.sy;
    const d = Math.sqrt(p.x * p.x + p.y * p.y);
    if (!s.world && d > ARENA_R - BODY_R && p.state === "stun" && !p.walled && (p.x * q.hx + p.y * q.hy) / d > 0.5) { p.kx = q.hx * 20; p.ky = q.hy * 20; }
    wall(s, p, j);
  }

  // The safe part of a dash also skips over the floor.
  const standsIn = (s, p, ...els) => !passes(p) && inMark(s, p, els);

  // The hottest fire you stand in, less what you resist.
  function heat(s, p, i) {
    let h = 0;
    for (const m of s.marks) if (m.el === FIRE && m.mine !== i && (p.x - m.x) * (p.x - m.x) + (p.y - m.y) * (p.y - m.y) < (m.r + 0.2) * (m.r + 0.2)) h = Math.max(h, m.hot || 1);
    return h * (p.perks ? 1 - p.perks.res[FIRE] : 1);
  }

  // Marks on the floor do not care whose spell left them.
  function floor(s, p, i) {
    p.shockCd--;
    if (p.state === "stun" && p.shockCd < SHOCK_GRACE) p.shockCd = SHOCK_GRACE;
    if (standsIn(s, p, FIRE)) p.hp = Math.max(s.practice ? 1 : 0, p.hp - shield(s, p, (FIRE_DPS * s.cfg.spell * (s.world ? heat(s, p, i) : 1)) / FPS));
    if (p.shockCd <= 0 && p.state !== "stun" && standsIn(s, p, STATIC, LIVE_WATER)) {
      p.shockCd = SHOCK_EVERY;
      setState(p, "stun");
      p.stun = Math.round(SHOCK_STUN * s.cfg.stun * (p.perks ? (1 - p.perks.steady) * (1 - p.perks.res[STATIC]) : 1));
      p.buf = null;
      p.vx = p.vy = 0;
      s.events.push({ type: "shock", who: i, x: p.x, y: p.y });
    }
  }

  // What a rating of armour or evasion is worth against an enemy of some level, from 0 to 1.
  const worthOf = (rating, level) => rating / (rating + 20 + 10 * level);
  const evasion = (Y, level) => Math.min(0.6, Y.evade + 0.75 * worthOf(Y.veil, level));
  const armour = (Y, level) => Math.min(0.75, Y.armour + worthOf(Y.plate, level));
  const levelOf = (a, b) => (a && a.level) || b.level || 1;
  // A little luck from gear: the hit does nothing at all.
  function evades(s, p, i, a) {
    if (!p.perks || !(p.perks.evade || p.perks.veil) || s.rnd() >= evasion(p.perks, levelOf(a, p))) return false;
    s.events.push({ type: "evade", who: i, x: p.x, y: p.y });
    return true;
  }
  // What gear changes about damage. el is 0 for a sword; returns what is left of it.
  function geared(s, a, b, dmg, el) {
    const X = a && a.perks, Y = b.perks;
    if (X && X.crit && s.rnd() < X.crit) { dmg *= 1 + X.critdmg; s.events.push({ type: "crit", x: b.x, y: b.y }); }
    if (Y) {
      dmg *= el ? (1 - Y.res[el]) * (1 - worthOf(Y.plate, levelOf(a, b)) / 2) : 1 - armour(Y, levelOf(a, b)); // against spells armour is worth half
      if (Y.block) dmg = Math.max(dmg * 0.3, dmg - Y.block);
      if (Y.thorns && !el && a) a.hp = Math.max(0, a.hp - Y.thorns);
    }
    const back = X ? (el ? X.mend : X.leech) : 0;
    if (back) a.hp = Math.min(a.kit.hp, a.hp + Math.min(b.hp, dmg) * back);
    return dmg;
  }
  // Marks that gear leaves behind; they don't touch their owner.
  function lay(s, p, i, el, x, y, r, seconds) {
    if (inSolid(s, x, y, 0.1)) return;
    s.marks.push({ id: s.nextId++, src: -s.nextId, el, x, y, r, t: Math.round(seconds * FPS * (1 + p.perks.last)), mine: i, hot: p.kit.spell * (1 + p.perks.burn) });
    if (s.marks.length > 320) s.marks.shift();
  }

  // The energy shield takes the harm first; returns what gets through.
  function shield(s, p, dmg) {
    if (!(p.shield > 0)) return dmg;
    const held = Math.min(p.shield, dmg);
    p.shield -= held;
    if (held > 1 || p.shield <= 0) s.events.push({ type: "shield", x: p.x, y: p.y, gone: p.shield <= 0 });
    return dmg - held;
  }
  function hurt(s, b, dmg, pos, stun, el, a) {
    if (b.perks || (a && a.perks)) dmg = geared(s, a, b, dmg, el || 0);
    if (b.perks) stun *= 1 - b.perks.steady;
    b.posture = Math.max(0, b.posture - pos * b.kit.frail);
    b.hp = Math.max(s.practice ? 1 : 0, b.hp - shield(s, b, dmg * b.kit.ward));
    b.sinceHit = 0;
    b.stun = Math.max(6, Math.round(stun * s.cfg.stun));
    setState(b, "stun");
    b.buf = null;
    b.vx = b.vy = 0;
  }

  const gone = (p) => p.off || p.state === "fall" || p.safe > 0; // nothing reaches them at all
  const passes = (p) => (p.state === "dash" && p.t < DASH_SAFE) || gone(p);

  function push(a, b) {
    if (passes(a) || passes(b)) return;
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d >= BODY_R * 2) return;
    if (d < 0.001) { dx = 1; dy = 0; d = 1; a.x -= 0.001; }
    const o = (BODY_R * 2 - d) / 2;
    a.x -= (dx / d) * o; a.y -= (dy / d) * o;
    b.x += (dx / d) * o; b.y += (dy / d) * o;
  }

  // The hitbox of a move: x0 to x1 along the aim, y0 to y1 across it, right is positive.
  function box(m) {
    const off = m.off || 0;
    return { x0: BODY_R + (m.from || 0), x1: BODY_R + m.len, y0: off - m.wid / 2, y1: off + m.wid / 2 };
  }

  // A blow that lands now is parried, by standing still or by a counter.
  const guards = (s, p) => (p.state === "parry" && p.t < parryTime(s, p)) || (stage(p) === "start" && moveOf(p).shape === "counter");

  // Does the hitbox of a's current move touch b's body?
  function touches(a, b) {
    const m = moveOf(a), dx = b.x - a.x, dy = b.y - a.y;
    if (m.shape === "counter") return false;
    if (m.shape === "spin") {
      const r = BODY_R + m.len + BODY_R;
      return dx * dx + dy * dy <= r * r;
    }
    const along = dx * a.fx + dy * a.fy;
    const across = -dx * a.fy + dy * a.fx;
    const h = box(m);
    const cx = Math.max(h.x0, Math.min(h.x1, along));
    const cy = Math.max(h.y0, Math.min(h.y1, across));
    const ex = along - cx, ey = across - cy;
    return ex * ex + ey * ey <= BODY_R * BODY_R;
  }

  function hit(s, a, b, ai, bi) {
    const m = moveOf(a), c = s.cfg, X = a.perks;
    if (evades(s, b, bi, a)) return;
    a.landed = a.t;
    const pos = m.pos * c.postureHit * a.kit.force * rage(a), low = 1 - Math.max(0, b.posture - pos * b.kit.frail) / 100;
    const scale = COMBO_STUN[Math.min(b.combo, COMBO_STUN.length - 1)];
    // Only a heavy that starts a combo gets the longer stun, so nobody is juggled on the wall.
    const opener = b.combo === 0;
    b.combo++;
    const open = (s.world && b.posture <= 0 ? 1.5 + (X ? X.open : 0) : 1) * (X && m.heavy ? 1 + X.heavy : 1); // adventure: broken posture lets the sword bite deeper
    const extra = X ? X.hit.reduce((n, v, e) => n + v * (m.heavy ? 2 : 1) * (1 - (b.perks ? b.perks.res[e] : 0)), 0) : 0; // elements on the blade
    hurt(s, b, m.dmg * c.damage * a.kit.blade * rage(a) * open + extra, pos, m.heavy ? m.stun + (opener ? 20 * low : 0) : m.stun * scale, 0, a);
    if (X && m.heavy) for (let e = 1; e < 5; e++) if (X.lay[e] && s.rnd() < X.lay[e]) for (const [ox, oy] of [[0, 0], [0.8, 0.3], [-0.6, 0.6]]) lay(s, a, ai, e, b.x + ox, b.y + oy, 0.8 * (1 + X.wide), e === 4 ? 3 : 5);

    let nx = a.fx, ny = a.fy;
    if (m.shape !== "stab") {
      // Swings push away from the attacker, blended with the aim.
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const w = m.shape === "spin" ? 0 : 0.6;
      const out = m.off ? m.off * 1.1 : 0;
      nx = nx * w + dx / d - a.fy * out; ny = ny * w + dy / d + a.fx * out;
      const l = Math.sqrt(nx * nx + ny * ny) || 1;
      nx /= l; ny /= l;
    }
    const v = (m.kb + m.kbLow * low) * c.knock;
    b.kx = nx * v; b.ky = ny * v;
    s.freeze = Math.max(s.freeze, Math.round(m.stop * c.hitstop));
    s.events.push({ type: "hit", who: ai, target: bi, move: a.move, heavy: !!m.heavy, x: b.x - nx * 0.35, y: b.y - ny * 0.35, nx, ny, power: v });
  }

  // b caught a's blow at the very start of a counter: a takes the answer.
  function counter(s, a, b, ai, bi) {
    const m = moveOf(b), c = s.cfg, pos = m.pos * c.postureHit * b.kit.counter * rage(b), low = 1 - Math.max(0, a.posture - pos * a.kit.frail) / 100;
    a.combo++;
    hurt(s, a, m.dmg * c.damage * b.kit.counter * rage(b), pos, m.stun, 0, b);
    let nx = a.x - b.x, ny = a.y - b.y;
    const d = Math.sqrt(nx * nx + ny * ny);
    if (d < 0.01) { nx = b.fx; ny = b.fy; } else { nx /= d; ny /= d; }
    const v = (m.kb + m.kbLow * low) * c.knock;
    a.kx = nx * v; a.ky = ny * v;
    setState(b, "free");
    b.vx = b.vy = 0;
    s.freeze = Math.max(s.freeze, Math.round(m.stop * c.hitstop));
    s.events.push({ type: "counter", who: bi, target: ai, heavy: !!m.heavy, x: a.x - nx * 0.35, y: a.y - ny * 0.35, nx, ny, power: v });
  }

  function combat(s) {
    const P = s.players, todo = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i];
      if (a.off || stage(a) !== "active") continue;
      for (let j = 0; j < P.length; j++) { // in the adventure one swing can meet several monsters
        const b = P[j];
        if (!foes(s, i, j) || gone(b)) continue;
        if (moveOf(a).heavy && a.t === moveOf(a).su && !a.done.length && breakBarriers(s, (m) => touches(a, m))) { a.resolved = true; a.done = P.map((q, k) => k); }
        if (a.done.includes(j) || !(touches(a, b) || ((passes(b) || guards(s, b)) && touches(a, { x: b.ox, y: b.oy })))) continue;
        a.resolved = true;
        a.done.push(j);
        if (shielded(s, a, b)) {
          s.events.push({ type: "clank", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          continue;
        }
        if (guards(s, b)) todo.push([b.state === "parry" ? "parry" : "counter", i, j]);
        else if (passes(b)) todo.push(["perfect", i, j]);
        else todo.push(["hit", i, j]);
      }
    }
    // Decided first and applied after, so two blows on the same frame trade fairly.
    for (const [kind, i, j] of todo) {
      const a = P[i], b = P[j];
      if (kind === "hit") hit(s, a, b, i, j);
      else if (kind === "parry") {
        setState(a, "stun");
        a.stun = Math.round(PARRY_STUN * s.cfg.stun);
        a.buf = null;
        a.vx = a.vy = 0;
        a.kx = -a.fx * 3; a.ky = -a.fy * 3;
        setState(b, "free");
        s.freeze = Math.max(s.freeze, Math.round(10 * s.cfg.hitstop));
        s.events.push({ type: "parry", who: j, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      } else if (kind === "counter") counter(s, a, b, i, j);
      else {
        // Perfect dodge: the blow would have landed where the dash began, or passed
        // through it. Slipping through a blow gives the dash its attack back.
        b.lagDash = false;
        s.events.push({ type: "perfect", who: j, x: b.x, y: b.y });
      }
    }
  }

  function step(s, inputs) {
    s.events = [];
    s.frame++;
    const P = s.players;
    const live = s.phase === "fight", N = P.length;

    if (s.phase === "ready" && --s.timer <= 0) {
      s.phase = "fight";
      s.events.push({ type: "fight" });
    } else if (s.phase === "over") s.timer++;

    const ins = P.map((p, i) => (live && inputs[i]) || NO_INPUT);
    for (let i = 0; i < N; i++) {
      const p = P[i], n = ins[i];
      if (p.off) continue;
      const press = n.dodge ? "dodge" : n.heavy ? "heavy" : n.light ? "light" : n.cast ? "cast" : n.rune ? "rune" : n.drink ? "drink" : null;
      if (press) { p.buf = press; p.bufAge = 0; if (n.rune) p.bufRune = n.rune; }
      else if (p.buf === "rune" && p.state === "rune") p.bufAge = 0; // the next rune waits for this one
      else if (p.buf && s.freeze <= 0 && ++p.bufAge > BUFFER) p.buf = null;
      holding(s, p, i, n.hold);
    }
    if (s.freeze > 0) { s.freeze--; return s; }

    for (let i = 0; i < N; i++) {
      const p = P[i];
      if (p.off) continue;
      if (undecided(p) && p.t === moveOf(p).su - 1) p.wait++;
      else p.t++;
      p.dashCd--; p.sinceDash++; p.noAttack--; p.sinceHit++; p.safe--; if (p.chill) p.chill--;
      think(s, p, i, ins[i]);
    }
    for (let i = 0; i < N; i++) if (!P[i].off) travel(s, P[i], i, ins[i]);
    for (let i = 0; i < N; i++) if (!P[i].off) for (let j = i + 1; j < N; j++) if (!P[j].off) push(P[i], P[j]);
    for (let i = 0; i < N; i++) if (!P[i].off) { barriers(s, P[i], i); wall(s, P[i], i); }
    if (live) combat(s);
    moveSpells(s);
    if (live) { vents(s); for (let i = 0; i < N; i++) if (!P[i].off) floor(s, P[i], i); }

    for (const p of P) {
      if (p.sinceHit > REGEN_DELAY && p.posture < 100) p.posture = Math.min(100, p.posture + (s.cfg.regen / FPS) * (p.perks ? 1 + p.perks.calm : 1));
      if (s.practice && p.sinceHit > REGEN_DELAY) p.hp = Math.min(p.kit.hp, p.hp + 1);
    }
    if (live && !s.world && (P[0].hp <= 0 || P[1].hp <= 0)) {
      s.phase = "over";
      s.timer = 0;
      s.winner = P[0].hp <= 0 && P[1].hp <= 0 ? -1 : P[0].hp > 0 ? 0 : 1;
      s.events.push({ type: "over", winner: s.winner });
    }
    return s;
  }

  Object.assign(Spell, { evasion, armour, player, foeOf, tile, setState, FPS, ARENA_R, BODY_R, DASH_FRAMES, DASH_SAFE, DEFAULTS, MOVES, NO_INPUT, create, step, stage, touches, recovery, escapeFrame, RUNES, SHAPES, ELEMENTS, CAST_FRAMES, spellStart, standsIn, spellTouches, hidden, barrierSize, box, guards, BALANCE, REACH, ORIGIN, KIN, HEROES, moveOf, runeTime, parryTime, BURST_R, ARENAS, FALL_FRAMES, ventState, inSolid, shielded, spellDamage });
})(typeof window === "undefined" ? globalThis : window);
