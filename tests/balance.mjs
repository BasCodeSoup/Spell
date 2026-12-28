// Casts every shape on every path at moving targets and compares what they do.
// Run with: node tests/balance.mjs
import "../js/sim.js";
const S = globalThis.Spell;

// One cast. The target wanders about, or, when careful, steps aside, sometimes dashes through
// the spell and leaves burning ground. Returns the damage by the hit and by the floor, and how
// much floor stayed covered for how long.
function trial(runes, seed, careful, arena) {
  let r = seed * 7919 + 13;
  const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646, TAU = Math.PI * 2;
  const s = S.create({ arena }), [a, b] = s.players;
  s.phase = "fight"; s.timer = 0;
  const gap = 2.5 + rnd() * 6.5, way = rnd() * TAU, mx = rnd() * 8 - 4, my = rnd() * 8 - 4;
  for (const [p, k] of [[a, -0.5], [b, 0.5]]) {
    const x = mx + Math.cos(way) * gap * k, y = my + Math.sin(way) * gap * k, l = Math.max(1, Math.hypot(x, y) / 10.5);
    p.x = x / l; p.y = y / l;
  }
  a.runes = [...runes];
  if (runes[0] === 3) a.clone = { x: a.x + (rnd() - 0.5) * 5, y: a.y + (rnd() - 0.5) * 5 };
  const dashes = careful && rnd() < 0.35, out = { direct: 0, floor: 0, cover: 0, hit: 0, fall: 0 };
  let dir = 0, dashed = false;
  for (let f = 0; f < 420; f++) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (f % 35 === 0) dir = Math.hypot(b.x, b.y) > 9 ? Math.atan2(-b.y, -b.x) + (rnd() - 0.5) * 1.5 : rnd() * TAU;
    let x = Math.cos(dir), y = Math.sin(dir), dodge = false;
    if (careful) {
      let near = null, best = 5;
      for (const q of s.spells) { const e = Math.hypot(q.x - b.x, q.y - b.y); if (e < best && q.t > 12) { best = e; near = q; } }
      if (near) {
        const side = (b.y - near.y) * near.hx - (b.x - near.x) * near.hy > 0 ? 1 : -1;
        x = -near.hy * side; y = near.hx * side;
        if (best < 1.6 && dashes && !dashed) dodge = dashed = true;
      } else {
        let gx = 0, gy = 0;
        for (const m of s.marks) { const e = Math.hypot(m.x - b.x, m.y - b.y) + 0.1; if (e < m.r + 0.7) { gx += (b.x - m.x) / e; gy += (b.y - m.y) / e; } }
        const g = Math.hypot(gx, gy);
        if (g > 0.1) { x = gx / g; y = gy / g; }
      }
    }
    const before = b.hp;
    S.step(s, [{ ...S.NO_INPUT, ax: dx / d, ay: dy / d, cast: f === 0 }, { ...S.NO_INPUT, mx: x, my: y, ax: -dx / d, ay: -dy / d, dodge }]);
    if (s.events.some((e) => e.type === "spellHit")) { out.direct += before - b.hp; out.hit = 1; } else out.floor += before - b.hp;
    if (s.events.some((e) => e.type === "fall")) out.fall = 1;
    for (const m of s.marks) out.cover += (m.r * m.r * Math.PI) / 60;
  }
  return out;
}

// The average over all four origins and both kinds of target. from picks other random fights.
export function average(shape, path, el, n, from = 0, arena = 0) {
  const t = { direct: 0, floor: 0, cover: 0, hit: 0, fall: 0 };
  for (let origin = 1; origin <= 4; origin++) for (const careful of [false, true]) for (let k = 1; k <= n; k++) {
    const o = trial([origin, shape, path, el], from + k, careful, arena);
    for (const key in t) t[key] += o[key] / (8 * n);
  }
  t.total = t.direct + t.floor;
  return t;
}

if (process.argv[1] && process.argv[1].endsWith("balance.mjs")) for (let shape = 1; shape <= 4; shape++) for (let path = 1; path <= 4; path++) {
  const o = average(shape, path, 2, 60), name = `${S.RUNES[1].options[shape - 1]}, ${S.RUNES[2].options[path - 1]}`;
  console.log(name.padEnd(16), `hits ${(o.hit * 100).toFixed(0)}%, ${o.direct.toFixed(1)} by the hit + ${o.floor.toFixed(1)} by the floor = ${o.total.toFixed(1)}, floor covered ${o.cover.toFixed(0)}`);
}
