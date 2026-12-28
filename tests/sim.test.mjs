// Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import "../js/sim.js";
import "../js/bot.js";
import { average } from "./balance.mjs";
const S = globalThis.Spell;

function fight(gap, cfg) {
  const s = S.create({ cfg });
  while (s.phase !== "fight") S.step(s, []);
  s.players[0].x = -gap / 2; s.players[1].x = gap / 2;
  return s;
}
const inp = (o, right = 1) => ({ ...S.NO_INPUT, ax: right, ...o });
// Runs n frames; press maps frame -> [input0, input1]. Returns every event.
function run(s, n, press = {}, hold = [{}, {}]) {
  const ev = [];
  for (let f = 0; f < n; f++) {
    const [a, b] = press[f] || [];
    S.step(s, [inp({ ...hold[0], ...a }), inp({ ...hold[1], ...b }, -1)]);
    ev.push(...s.events.map((e) => ({ ...e, f })));
  }
  return ev;
}
const has = (ev, t) => ev.filter((e) => e.type === t);

test("stab reaches 2.5 units past the body, swing 1", () => {
  let s = fight(3.4); assert.equal(has(run(s, 30, { 0: [{ light: true, mx: 1 }] }), "hit").length, 1);
  s = fight(4.6); assert.equal(has(run(s, 30, { 0: [{ light: true, mx: 1 }] }), "hit").length, 0);
  s = fight(3.4); assert.equal(has(run(s, 30, { 0: [{ light: true }] }), "hit").length, 0);
  s = fight(1.9); assert.equal(has(run(s, 30, { 0: [{ light: true }] }), "hit")[0].move, "lightSwing");
});

test("light combos into heavy, and not for ever", () => {
  for (const mx of [0, 1]) {
    const s = fight(1.5);
    const ev = run(s, 70, { 0: [{ light: true, mx }], 10: [{ heavy: true, mx }] }, [{ mx }, {}]);
    assert.equal(has(ev, "hit").length, 2);
    const second = has(ev, "hit")[1];
    assert.ok(second.heavy);
  }
  const s = fight(1.5);
  let free = false, hits = 0;
  for (let f = 0; f < 120; f++) {
    S.step(s, [inp({ light: true, mx: 1 }), S.NO_INPUT]);
    hits += has(s.events, "hit").length;
    if (hits && s.players[1].state === "free") { free = true; break; }
  }
  assert.ok(free, "victim gets out");
  assert.ok(hits <= 2, `hits ${hits}`);
});

test("heavy knocks further when posture is low, light much less", () => {
  const far = (posture, press) => {
    const s = fight(1.5); s.players[1].posture = posture; s.players[0].x = -6; s.players[1].x = -4.5;
    run(s, 90, { 0: [press] }); return s.players[1].x + 4.5;
  };
  const l = far(100, { light: true }), h = far(100, { heavy: true }), hl = far(20, { heavy: true });
  assert.ok(h > l * 1.8, `${h} ${l}`); assert.ok(hl > h * 1.5, `${hl} ${h}`);
});

test("parry: no damage, attacker stunned, parrier free", () => {
  const s = fight(1.8);
  const ev = run(s, 30, { 0: [{ heavy: true }], 18: [{}, { dodge: true }] });
  assert.equal(has(ev, "parry").length, 1);
  assert.equal(s.players[1].hp, 100); assert.equal(s.players[1].posture, 100);
  run(s, 6);
  assert.equal(s.players[0].state, "stun"); assert.equal(s.players[1].state, "free");
});

test("a parry that is too early is punished", () => {
  const s = fight(1.8);
  assert.equal(has(run(s, 30, { 0: [{ heavy: true }, { dodge: true }] }), "hit").length, 1);
});

test("dash out of after-lag cannot attack; a normal dash can", () => {
  let s = fight(12);
  let ev = run(s, 50, { 0: [{ light: true }], 32: [{ dodge: true, my: 1 }], 36: [{ light: true, my: 1 }] });
  assert.equal(has(ev, "dash").length, 1); assert.equal(has(ev, "attack").length, 1);
  s = fight(12);
  ev = run(s, 20, { 0: [{ dodge: true, my: 1 }], 5: [{ light: true, my: 1 }] });
  assert.equal(has(ev, "attack")[0].move, "lunge");
  s = fight(12);
  ev = run(s, 20, { 0: [{ dodge: true, my: 1 }], 5: [{ heavy: true, my: 1 }] });
  assert.equal(has(ev, "attack")[0].move, "spin");
});

test("no dash during wind-up", () => {
  const s = fight(12);
  const ev = run(s, 11, { 0: [{ heavy: true }], 1: [{ dodge: true, my: 1 }] });
  assert.equal(has(ev, "dash").length, 0);
});

test("dashing through a blow is a perfect dodge", () => {
  for (const mx of [1, -1]) {
  const s = fight(1.8);
  const ev = run(s, 36, { 0: [{ heavy: true }], 20: [{}, { dodge: true, mx }] });
  assert.equal(has(ev, "perfect").length, 1); assert.equal(s.players[1].hp, 100);
  }
});

test("dash length, posture waits two seconds then returns", () => {
  const s = fight(12); const y = s.players[0].y;
  run(s, 12, { 0: [{ dodge: true, my: 1 }] });
  assert.ok(Math.abs(s.players[0].y - y - 2.6) < 0.3, String(s.players[0].y));
  s.players[1].posture = 40; s.players[1].sinceHit = 0;
  run(s, 119); assert.equal(s.players[1].posture, 40);
  run(s, 61); assert.ok(Math.abs(s.players[1].posture - 50) < 1);
});

test("dashing in a row never travels faster than walking, for any character", () => {
  for (const hero of [-1, 0, 1, 2, 3, 4]) {
    const go = (dash) => { const s = fight(16); Object.assign(s.players[0].kit, hero < 0 ? {} : S.HEROES[hero].kit); s.world = { w: 400, h: 9, solid: new Uint8Array(3600) }; const p = s.players[0]; p.x = 3; p.y = 4; s.players[1].x = 390; for (let f = 0; f < 600; f++) S.step(s, [inp({ mx: 1, dodge: dash && f % 3 === 0 }), S.NO_INPUT]); return p.x - 3; };
    const walk = go(false), dash = go(true);
    assert.ok(dash <= walk + S.DEFAULTS.dash * 1.35 && dash > walk * 0.8, `hero ${hero}: ${dash} against ${walk}`);
  }
});

test("same inputs give the same fight; bots finish and stay in the arena", () => {
  const play = (a, b, seed) => {
    const s = S.create(), A = S.makeBot(a, seed), B = S.makeBot(b, seed + 99), n = {};
    let f = 0;
    while (s.phase !== "over" && f++ < 60 * 300) {
      S.step(s, [A(s, 0), B(s, 1)]);
      for (const e of s.events) n[e.type] = (n[e.type] || 0) + 1;
      for (const p of s.players) assert.ok(Math.hypot(p.x, p.y) <= S.ARENA_R - S.BODY_R + 1e-6);
    }
    return { s, f, n };
  };
  assert.equal(JSON.stringify(play("normal", "hard", 5).s), JSON.stringify(play("normal", "hard", 5).s));
  const wins = { easy: 0, hard: 0 };
  let secs = 0; const tot = {};
  for (let i = 0; i < 40; i++) {
    const r = play("easy", "hard", i * 7 + 1);
    assert.equal(r.s.phase, "over"); wins[r.s.winner === 0 ? "easy" : "hard"]++;
    const q = play("normal", "normal", i * 13 + 2); secs += q.f / 60 / 40;
    for (const k in q.n) tot[k] = (tot[k] || 0) + q.n[k] / 40;
  }
  console.log(tot, wins, "normal mirror lasts", secs.toFixed(0), "s");
  assert.ok(wins.hard > 30);
});

test("a dash cannot cut the first part of the after-lag", () => {
  for (const [press, early, late] of [["light", 14, 30], ["heavy", 40, 58]]) {
    let s = fight(12);
    assert.equal(has(run(s, early + 10, { 0: [{ [press]: true }], [early]: [{ dodge: true, my: 1 }] }), "dash").length, 0);
    s = fight(12);
    assert.equal(has(run(s, late + 10, { 0: [{ [press]: true }], [late]: [{ dodge: true, my: 1 }] }), "dash").length, 1);
  }
});

test("landing a heavy is not punished by a counter-stab", () => {
  for (const mx of [0, 1]) {
    const s = fight(1.6);
    run(s, 30, { 0: [{ heavy: true, mx }] });
    let hit = false;
    for (let f = 0; f < 70; f++) {
      const b = s.players[1], near = b.x - s.players[0].x < 3.3;
      S.step(s, [inp({}), inp({ mx: -1, light: near && b.state === "free" }, -1)]);
      if (s.players[0].state === "free") break;
      if (has(s.events, "hit").some((e) => e.who === 1)) hit = true;
    }
    assert.ok(!hit);
  }
});

test("bots punish a missed heavy, better ones more often", () => {
  const rate = {};
  for (const lv of ["easy", "normal", "hard"]) {
    let n = 0;
    for (let i = 0; i < 200; i++) {
      const s = fight(4.4), bot = S.makeBot(lv, i * 31 + 7);
      for (let f = 0; f < 78; f++) {
        S.step(s, [inp({ heavy: f === 0 }), f < 25 ? S.NO_INPUT : bot(s, 1)]);
        if (s.players[0].hp < 100) { n++; break; }
      }
    }
    rate[lv] = n / 200;
  }
  console.log("punish", rate);
  assert.ok(rate.hard > rate.easy && rate.hard > 0.6);
});

// Puts a finished spell in player 0's hands and casts it.
function cast(s, runes, frames = 25) {
  s.players[0].runes = [...runes];
  if (runes[0] === 3) s.players[0].clone = { x: 0, y: 5 };
  return run(s, frames, { 0: [{ cast: true }] });
}

test("runes are cast in order, one at a time, and queue", () => {
  const s = fight(10);
  run(s, 225, { 0: [{ rune: 2 }], 20: [{ rune: 1 }], 75: [{ rune: 3 }], 125: [{ rune: 4 }] });
  assert.deepEqual(s.players[0].runes, [2, 1, 3, 4]);
  assert.equal(has(run(s, 40, { 0: [{ cast: true }] }), "release").length, 1);
  assert.deepEqual(s.players[0].runes, []);
});

test("a hit breaks the rune being cast and keeps the finished ones; no cast without four", () => {
  const s = fight(1.8);
  s.players[1].runes = [1, 1];
  run(s, 20, { 0: [{ light: true }, { rune: 3 }] });
  assert.equal(s.players[1].state, "stun");
  run(s, 60);
  assert.deepEqual(s.players[1].runes, [1, 1]);
  assert.equal(has(run(s, 20, { 0: [{}, { cast: true }] }), "cast").length, 0);
});

test("casting slows you down", () => {
  const s = fight(10), y = s.players[0].y;
  run(s, 40, { 0: [{ rune: 1 }] }, [{ my: 1 }, {}]);
  assert.ok(s.players[0].y - y < 1.6 && s.players[0].y - y > 0.8, String(s.players[0].y));
});

// Player 0 casts at a target; returns what hits, when, and the fight.
function shoot(runes, gap, frames = 200, setup) {
  const s = fight(gap);
  if (setup) setup(s);
  const ev = cast(s, runes, frames);
  return { s, ev, hits: has(ev, "spellHit") };
}

test("ball bursts: also next to its target, against the wall, and leaves a pool", () => {
  assert.equal(shoot([1, 1, 1, 2], 6).hits.length, 1);
  const near = shoot([1, 1, 1, 2], 6, 200, (s) => { s.players[0].fx = -1; s.players[1].x = 11.2; s.players[1].y = 1.9; });
  assert.ok(has(near.ev, "burst").length === 1 && near.hits.length === 1); // flies past, bursts on the wall beside them
  assert.ok(near.s.marks.length >= 5);
});

test("cross hits once in full up close, and splits into four bolts further out", () => {
  const close = shoot([1, 2, 1, 2], 4), far = shoot([1, 2, 1, 2], 8);
  assert.equal(has(close.ev, "split").length, 0);
  assert.equal(has(far.ev, "split").length, 1);
  assert.ok(100 - close.s.players[1].hp > (100 - far.s.players[1].hp) * 1.5 && far.hits.length === 1);
});

test("star: more shards land up close, never more than the full damage; one parry stops them all", () => {
  const close = shoot([1, 3, 1, 1], 1.4), far = shoot([1, 3, 1, 1], 9);
  assert.ok(close.hits.length >= 3 && far.hits.length === 1, `${close.hits.length} ${far.hits.length}`);
  assert.ok(100 - close.s.players[1].hp <= S.spellDamage(close.s, [1, 3, 1, 1]) + 0.01);
  const s = fight(1.4);
  s.players[0].runes = [1, 3, 1, 1];
  const ev = run(s, 90, { 0: [{ cast: true }], 21: [{}, { dodge: true }] });
  assert.ok(has(ev, "parry").length === 1 && s.players[1].hp === 100);
});

test("line hits once and carries its target along, into the wall if it is near", () => {
  const r = shoot([1, 4, 1, 2], 5, 120);
  assert.equal(r.hits.length, 1);
  assert.ok(r.s.players[1].x > 5, String(r.s.players[1].x));
  const w = shoot([1, 4, 1, 2], 4, 160, (s) => { s.players[0].x = 5; s.players[1].x = 9; });
  assert.equal(has(w.ev, "wall").filter((e) => e.stunned).length, 1);
});

test("the paths differ: sine sweeps wide, zigzag stops at its corners, straight is fastest", () => {
  const track = (path) => { const s = fight(20); s.players[1].y = 9; cast(s, [1, 1, path, 1], 25); const at = []; for (let f = 0; f < 170 && s.spells.length; f++) { const q = s.spells[0]; at.push([q.x, q.y, q.sx * q.sx + q.sy * q.sy]); run(s, 1); } return at; };
  const [st, si, sp, zz] = [1, 2, 3, 4].map(track), wide = (t) => Math.max(...t.map((a) => Math.abs(a[1])));
  assert.ok(wide(st) < 0.01 && wide(si) > 2.3 && wide(zz) < 2.1);
  assert.ok(zz.filter((a) => a[2] === 0).length >= 20 && si.filter((a) => a[2] === 0).length === 0);
  assert.ok(st[60][0] - st[0][0] > (si[60][0] - si[0][0]) * 1.4 && sp.length > 20);
});

test("origins: caster, mirrored behind, clone, middle", () => {
  const at = (o) => { const s = fight(6); s.players[0].x = -2; s.players[1].x = 3; const e = has(cast(s, [o, 1, 1, 1]), "release")[0]; return [e.x, e.y].map(Math.round); };
  assert.deepEqual([at(1), at(2), at(3), at(4)], [[-2, 0], [8, 0], [0, 5], [0, 0]]);
});

test("a straight spell does most of the damage in the game; parry and dash stop it", () => {
  let s = fight(6);
  assert.equal(has(cast(s, [1, 1, 1, 2], 80), "spellHit").length, 1);
  assert.ok(s.players[1].hp < 80 && s.players[1].hp > 55, String(s.players[1].hp));
  s = fight(6); // the ball arrives around frame 55
  s.players[0].runes = [1, 1, 1, 1];
  assert.equal(has(run(s, 80, { 0: [{ cast: true }], 50: [{}, { dodge: true }] }), "parry").length, 1);
  assert.equal(s.players[1].hp, 100);
});

test("every one of the 256 spells flies, stays finite and ends", () => {
  let landed = 0;
  for (let n = 0; n < 256; n++) {
    const r = [n & 3, (n >> 2) & 3, (n >> 4) & 3, n >> 6].map((v) => v + 1);
    const s = fight(7);
    const ev = cast(s, r, 380);
    assert.equal(has(ev, "release").length, 1, String(r));
    assert.equal(s.spells.length, 0, String(r));
    for (const p of s.players) assert.ok(Number.isFinite(p.x + p.y + p.hp));
    landed += has(ev, "spellHit").length;
  }
  console.log("spells that hit a target standing still:", landed, "of 256");
});

test("floor marks: fire burns, vines slow, static stuns now and then, for either player", () => {
  const on = (el, frames, hold) => { const s = fight(10); s.marks.push({ id: 1, el, x: -5, y: 0, r: 3, t: 999 }); return { s, ev: run(s, frames, {}, [hold || {}, {}]) }; };
  assert.ok(Math.abs(on(2, 60).s.players[0].hp - 94) < 0.3);
  assert.ok(on(3, 30, { my: 1 }).s.players[0].y < on(1, 30, { my: 1 }).s.players[0].y * 0.6);
  assert.equal(has(on(4, 240).ev, "shock").length, 3);
});

// A row of marks of one element from x = -3 to 3, then player 0 fires a straight ball of another.
function meet(floor, el, frames = 200, y = 0) {
  const s = fight(14);
  s.players[1].y = 6;
  for (let x = -3; x <= 3; x += 0.75) s.marks.push({ id: s.nextId++, src: 0, el: floor, x, y, r: 0.7, t: 480 });
  const ev = cast(s, [1, 1, 1, el], frames);
  const n = {};
  for (const m of s.marks) n[m.el] = (n[m.el] || 0) + 1;
  return { s, ev, n };
}

test("electric turns a whole puddle static, also from the edge, and it ends", () => {
  assert.equal(meet(1, 4, 120).n[5], 9);
  const s = fight(14);
  s.players[1].y = 6;
  for (let x = -3; x <= 3; x += 0.75) s.marks.push({ id: s.nextId++, src: 0, el: 1, x, y: 0, r: 0.7, t: 480 });
  s.marks.push({ id: s.nextId++, src: 0, el: 4, x: -3.8, y: 0, r: 0.95, t: 200 });
  run(s, 60);
  assert.equal(s.marks.filter((m) => m.el === 5).length, 10); // the static mark joins in
  s.players[0].x = 0; s.players[0].y = 0;
  assert.ok(has(run(s, 100), "shock").length >= 1);
  run(s, 700);
  assert.equal(s.marks.length, 0);
});

test("fire and water make steam both ways, and steam hides", () => {
  for (const [a, b] of [[1, 2], [2, 1]]) {
    const { s, n } = meet(a, b, 95);
    assert.ok(n[6] >= 9, JSON.stringify(n));
    s.players[1].x = 0; s.players[1].y = 0;
    assert.ok(S.hidden(s, s.players[1]));
  }
});

test("fire spreads along vines and burns longer", () => {
  const s = fight(14);
  s.players[1].y = 6;
  for (let x = -3; x <= 3; x += 0.75) s.marks.push({ id: s.nextId++, src: 0, el: 3, x, y: 0, r: 0.7, t: 480 });
  s.marks.push({ id: s.nextId++, src: 0, el: 2, x: -3.8, y: 0, r: 0.7, t: 200 });
  run(s, 20);
  assert.ok(s.marks.some((m) => m.el === 3) && s.marks.filter((m) => m.el === 2).length > 1);
  run(s, 200);
  assert.equal(s.marks.filter((m) => m.el === 2).length, 9);
});

test("electric hardens vines into barriers that stop walking, swords and spells; heavies break them", () => {
  const { s, n } = meet(3, 4, 120);
  assert.equal(n[7], 9);
  const [a, b] = s.players;
  Object.assign(a, { x: 0, y: -1.1 }); Object.assign(b, { x: 0, y: 1.1 });
  const face = (o) => ({ ...S.NO_INPUT, ay: 1, ...o });
  const go = (k, first, hold = {}) => { const ev = []; for (let f = 0; f < k; f++) { S.step(s, [face({ ...hold, ...(f === 0 ? first : {}) }), { ...S.NO_INPUT }]); ev.push(...s.events); } return ev; };
  go(60, {}, { my: 1 });
  assert.ok(a.y < -0.9, `walked to ${a.y}`);
  const hp = b.hp;
  let ev = go(60, { light: true, my: 1 });
  assert.ok(has(ev, "clank").length === 1 && b.hp === hp);
  a.runes = [1, 1, 1, 1];
  ev = go(60, { cast: true });
  assert.ok(has(ev, "crack").length === 1 && b.hp === hp && s.marks.filter((m) => m.el === 7).length < 9);
  a.x = 2.6; a.y = -1.1;
  const left = s.marks.filter((m) => m.el === 7).length;
  go(80, { heavy: true });
  assert.ok(s.marks.filter((m) => m.el === 7).length < left);
});

test("spells still fly on over their own trail, whatever they react with", () => {
  for (const f of [1, 2, 3, 4]) for (const el of [1, 2, 3, 4]) {
    const { s, ev } = meet(f, el, 60);
    assert.equal(has(ev, "release").length, 1);
    assert.ok(s.spells.length === 1 && s.spells[0].dist > 5, `${f} ${el}`);
  }
});

test("no spell is far stronger than another, by its hit and by what it leaves behind", () => {
  const all = [];
  for (let sh = 1; sh <= 4; sh++) for (let p = 1; p <= 4; p++) all.push({ sh, p, ...average(sh, p, 2, 25, 500) });
  const totals = all.map((o) => o.total), covers = all.map((o) => o.cover);
  assert.ok(Math.max(...totals) / Math.min(...totals) < 2, totals.map((x) => x.toFixed(1)).join(" "));
  assert.ok(Math.max(...covers) / Math.min(...covers) < 1.6, covers.map((x) => x.toFixed(0)).join(" "));
});

test("nobody can be juggled for ever against the wall", () => {
  const s = fight(1.6);
  Object.assign(s.players[0], { x: 9.9 }); Object.assign(s.players[1], { x: 11.5, posture: 0 });
  let inARow = 0, worst = 0;
  for (let f = 0; f < 1200; f++) { // light, heavy, light, heavy, as fast as the rules allow
    const [a, b] = s.players, d = Math.hypot(b.x - a.x, b.y - a.y), chained = a.state === "attack" && a.landed >= 0;
    S.step(s, [{ ...S.NO_INPUT, ax: (b.x - a.x) / d, ay: (b.y - a.y) / d, mx: d > 1.3 ? (b.x - a.x) / d : 0, light: !chained, heavy: chained }, S.NO_INPUT]);
    b.hp = 100; b.posture = 0;
    if (b.state !== "stun") inARow = 0;
    inARow += has(s.events, "hit").length;
    worst = Math.max(worst, inARow);
  }
  assert.ok(worst >= 2 && worst <= 4, String(worst));
});

test("walking direction picks the move, seen from the aim", () => {
  const aims = [[1, 0], [0, 1], [-0.6, 0.8]];
  for (const [ax, ay] of aims) for (const [f, r, name] of [[1, 0, "Stab"], [0, -1, "Left"], [0, 1, "Right"], [-1, 0, "Counter"], [0, 0, "Swing"]]) for (const btn of ["light", "heavy"]) {
    const s = fight(14);
    S.step(s, [{ ...S.NO_INPUT, ax, ay, mx: ax * f - ay * r, my: ay * f + ax * r, [btn]: true }, S.NO_INPUT]);
    assert.equal(s.players[0].move, btn + name);
  }
});

test("side swings reach and knock to their own side only", () => {
  // Aim is to the right of the screen, so the right hand side is down (y positive).
  const at = (my, y, btn = "light") => { const s = fight(14); s.players[0].x = 0; Object.assign(s.players[1], { x: 0.6, y }); const ev = run(s, 70, { 0: [{ [btn]: true, my }] }); return [has(ev, "hit").length, s.players[1].y - y]; };
  assert.equal(at(1, 2.3)[0], 1); assert.equal(at(-1, 2.3)[0], 0);
  assert.equal(at(-1, -2.3)[0], 1); assert.equal(at(1, -2.3)[0], 0);
  assert.equal(at(0, 2.3)[0], 0);
  assert.ok(at(1, 1.2, "heavy")[1] > 0.5 && at(-1, -1.2, "heavy")[1] < -0.5);
});

test("counter: in time it parries and hurts; early or late it does not", () => {
  const go = (btn, f) => { const s = fight(1.7); const ev = run(s, 45, { 0: [{ heavy: true }], [f]: [{}, { [btn]: true, mx: 1 }] }); return { s, ev }; };
  for (const btn of ["light", "heavy"]) {
    const { s, ev } = go(btn, 21);
    assert.equal(has(ev, "counter").length, 1);
    assert.ok(s.players[0].hp < 97 && s.players[1].hp === 100 && s.players[1].posture === 100);
  }
  assert.equal(has(go("light", 8).ev, "counter").length, 0);
  const s = fight(1.7);
  const ev = run(s, 40, { 0: [{}, { heavy: true, mx: 1 }] });
  assert.equal(has(ev, "hit").length + has(ev, "counter").length, 0);
  assert.equal(s.players[0].hp, 100);
});

test("the counter hop is shorter and slower than a dash", () => {
  const far = (o) => { const s = fight(8), x = s.players[0].x; let n = 0; S.step(s, [inp({ mx: -1, ...o }), S.NO_INPUT]); while (s.players[0].state !== "free") { S.step(s, []); n++; } return [x - s.players[0].x, n]; };
  const [dash, dn] = far({ dodge: true });
  for (const b of ["light", "heavy"]) { const [d, n] = far({ [b]: true }); assert.ok(d > 0.8 && d < dash * 0.75 && n > dn * 2.5, `${b} ${d} ${n} dash ${dash} ${dn}`); }
});

test("runes go origin, shape, path, element", () => {
  assert.deepEqual(S.RUNES.map((r) => r.name), ["Origin", "Shape", "Path", "Element"]);
  const s = fight(10);
  cast(s, [4, 2, 3, 1], 26);
  assert.deepEqual([s.spells[0].shape, s.spells[0].path, s.spells[0].el], [2, 3, 1]);
});

test("a heavy into the wall stuns for one second, once per combo; lights, dashes and walking do not", () => {
  const near = (posture = 60) => { const s = fight(1.6); s.players[0].x = 8; s.players[1].x = 9.6; s.players[1].posture = posture; return s; };
  let s = near(), left = null;
  for (let f = 0; f < 120 && left === null; f++) {
    S.step(s, [inp({ heavy: f === 0 }), S.NO_INPUT]);
    if (has(s.events, "wall").some((e) => e.stunned)) left = s.players[1].stun - s.players[1].t;
  }
  assert.ok(left >= 60 && left <= 62, String(left));
  for (const posture of [100, 0]) for (const o of [{ light: true }, { light: true, mx: 1 }]) {
    s = near(posture); s.players[1].x = 11.2; s.players[0].x = 9.6;
    assert.equal(has(run(s, 60, { 0: [o] }), "wall").length, 0);
  }
  s = near(); s.players[0].x = 0; s.players[1].x = 10;
  assert.equal(has(run(s, 60, { 0: [{}, { dodge: true, mx: 1 }] }, [{}, { mx: 1 }]), "wall").length, 0);
});

// One attack button: the finger is down from frame 0 for `down` frames.
function touch(gap, down, dir = {}, from = 0) {
  const s = fight(gap), ev = [];
  for (let f = 0; f < 90; f++) {
    const n = f - from;
    S.step(s, [inp({ ...(n === 0 && dir), light: n === 0, hold: n >= 0 && n < down }), inp({}, -1)]);
    ev.push(...s.events.map((e) => ({ ...e, f })));
  }
  return ev;
}

test("on touch a tap is the light and a hold the heavy, each as fast as with two buttons", () => {
  for (const [gap, dir, name] of [[1.9, {}, "Swing"], [2.6, { mx: 1 }, "Stab"], [1.6, { my: 1 }, "Right"], [1.6, { my: -1 }, "Left"]]) {
    for (const [down, kind, key] of [[1, "light", "light"], [6, "light", "light"], [30, "heavy", "heavy"], [12, "heavy", "heavy"]]) {
      const got = has(touch(gap, down, dir), "hit")[0];
      const want = has(run(fight(gap), 60, { 0: [{ ...dir, [key]: true }] }), "hit")[0];
      assert.equal(got.move, kind + name);
      assert.equal(got.f, want.f, `${got.move} held ${down}`);
    }
    const late = has(touch(gap, 11, dir), "hit")[0]; // a slow tap still is a light, at most 3 frames later
    assert.ok(late.move === "light" + name && late.f <= 13, late.move + late.f);
  }
});

test("on touch backwards is always the light counter, and a hold goes on into the heavy of a combo", () => {
  const back = has(touch(3, 40, { mx: -1 }), "attack");
  assert.deepEqual(back.map((e) => e.move), ["lightCounter"]);
  const s = fight(1.5), hits = [];
  for (let f = 0; f < 80; f++) {
    S.step(s, [inp({ light: f === 0 || f === 14, hold: f < 3 || f >= 14 }), inp({}, -1)]);
    hits.push(...s.events.filter((e) => e.type === "hit").map((e) => e.move));
  }
  assert.deepEqual(hits, ["lightSwing", "heavySwing"]);
});

// ---- arenas ----
const inArena = (name, a, b) => {
  const s = Spell.create({ arena: Spell.ARENAS.findIndex((A) => A.name === name) });
  s.phase = "fight";
  [s.players[0].x, s.players[0].y, s.players[1].x, s.players[1].y] = [...a, ...b];
  return s;
};
const idle = Spell.NO_INPUT;
const knock = (p, kx, ky) => Object.assign(p, { state: "stun", t: 0, stun: 40, kx, ky });

test("nobody walks or dashes off a ledge or into a hole", () => {
  for (const [name, from, mx] of [["Cliff", [9, 0], 1], ["Tower", [5, 0], -1]]) {
    const s = inArena(name, from, [-8, 0]);
    for (let f = 0; f < 200; f++) {
      Spell.step(s, [{ ...idle, mx, ax: mx, dodge: f % 50 === 20 }, idle]);
      assert.notEqual(s.players[0].state, "fall");
    }
  }
});

test("a knock over the edge costs health once and brings you back on solid ground", () => {
  for (const [name, from, kx] of [["Cliff", [11, 0], 14], ["Tower", [3, 0], -14]]) {
    const s = inArena(name, from, [-8, 0]);
    knock(s.players[0], kx, 0);
    let falls = 0, climbs = 0;
    for (let f = 0; f < 120; f++) { Spell.step(s, [idle, idle]); for (const e of s.events) { falls += e.type === "fall"; climbs += e.type === "climb"; } }
    assert.deepEqual([falls, climbs], [1, 1], name);
    assert.equal(s.players[0].hp, 100 - s.cfg.fall);
    assert.ok(Math.hypot(s.players[0].x, s.players[0].y) < 9);
  }
});

test("a fall can end the fight", () => {
  const s = inArena("Cliff", [11, 0], [-8, 0]);
  s.players[0].hp = 20;
  knock(s.players[0], 14, 0);
  for (let f = 0; f < 120; f++) Spell.step(s, [idle, idle]);
  assert.equal(s.phase, "over");
  assert.equal(s.winner, 1);
});

test("a pillar stops walking, swords and spells, and stuns whoever is thrown against it", () => {
  const s = inArena("Ruins", [6.6, -7], [6.6, -3]); // the pillar stands at 6.6, -5
  for (let f = 0; f < 120; f++) Spell.step(s, [{ ...idle, my: 1, ay: 1, ax: 0, light: f % 40 === 0 }, idle]);
  assert.equal(s.players[1].hp, 100);
  assert.ok(!Spell.inSolid(s, s.players[0].x, s.players[0].y, 0.45));
  const t = inArena("Ruins", [6.6, -7], [-6, 0]);
  knock(t.players[0], 0, 16);
  let stunned = false;
  for (let f = 0; f < 60; f++) { Spell.step(t, [idle, idle]); stunned ||= t.events.some((e) => e.type === "wall" && e.stunned); }
  assert.ok(stunned);
});

test("a grate warns, then hurts and throws whoever stands on it", () => {
  const s = inArena("Embers", [0.3, 0], [-9, 0]), v = Spell.ARENAS[s.arena].vents[0];
  let warned = 0;
  while (Spell.ventState(s, v) < 2) { assert.equal(s.players[0].hp, 100); warned += Spell.ventState(s, v) > 0; Spell.step(s, [idle, idle]); assert.ok(s.frame < 400); }
  for (let f = 0; f < 30; f++) Spell.step(s, [idle, idle]);
  assert.ok(warned >= 60 && s.players[0].hp < 97 && s.players[0].x > 1.5);
});

// ---- characters ----
const as = (name) => S.HEROES.findIndex((h) => h.name === name);
const duel = (a, b, gap) => {
  const s = Spell.create({ heroes: [as(a), as(b)] });
  s.phase = "fight";
  s.players[0].x = -gap / 2; s.players[1].x = gap / 2;
  return s;
};

test("characters walk, build runes and strike at their own pace", () => {
  const walked = (h) => { const s = duel(h, "Monk", 14); for (let f = 0; f < 60; f++) Spell.step(s, [{ ...idle, mx: 1, ax: 1 }, idle]); return s.players[0].x; };
  assert.ok(walked("Knight") < walked("Sorcerer") && walked("Sorcerer") < walked("Trickster"));
  const runeAt = (h) => { const s = duel(h, "Monk", 14); for (let f = 0; f < 120; f++) { Spell.step(s, [{ ...idle, ax: 1, rune: f === 0 ? 1 : 0 }, idle]); if (s.events.some((e) => e.type === "rune")) return f; } };
  assert.ok(runeAt("Sorcerer") < runeAt("Trickster") && runeAt("Trickster") < runeAt("Berserker"));
  const hitAt = (h) => { const s = duel(h, "Monk", 1.5); for (let f = 0; f < 60; f++) { Spell.step(s, [{ ...idle, ax: 1, heavy: f === 0 }, { ...idle, ax: -1 }]); if (s.events.some((e) => e.type === "hit")) return f; } };
  assert.ok(hitAt("Trickster") < hitAt("Knight"));
});

test("a knight's blow fills a posture bar faster than a trickster's, and a knight holds out longer", () => {
  const left = (a, b) => { const s = duel(a, b, 1.5); for (let f = 0; f < 40; f++) Spell.step(s, [{ ...idle, ax: 1, heavy: f === 0 }, { ...idle, ax: -1 }]); return s.players[1].posture; };
  assert.ok(left("Knight", "Monk") < left("Trickster", "Monk"));
  assert.ok(left("Monk", "Knight") > left("Monk", "Sorcerer"));
});

test("a berserker hits harder when hurt, and a monk has longer to parry", () => {
  const dealt = (hp) => { const s = duel("Berserker", "Monk", 1.5); s.players[0].hp = hp; for (let f = 0; f < 40; f++) Spell.step(s, [{ ...idle, ax: 1, heavy: f === 0 }, { ...idle, ax: -1 }]); return 100 - s.players[1].posture; };
  assert.ok(dealt(10) > dealt(110) * 1.5);
  const s = duel("Monk", "Knight", 6);
  assert.ok(Spell.parryTime(s, s.players[0]) > Spell.parryTime(s, s.players[1]));
});

test("a fight between characters can be saved and replayed exactly", () => {
  const play = (save) => { let s = duel("Trickster", "Berserker", 8); const a = Spell.makeBot("hard", 5), b = Spell.makeBot("hard", 6); for (let f = 0; f < 900; f++) { if (save && f === 400) s = JSON.parse(JSON.stringify(s)); Spell.step(s, [a(s, 0), b(s, 1)]); } return JSON.stringify(s); };
  assert.equal(play(false), play(true));
});
