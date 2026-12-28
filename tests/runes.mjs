// Casts the runes of the adventure, as a hero does, at one enemy and at a group of four, and compares
// what they do with the ball on a straight path. Run with: node tests/runes.mjs
import "../js/sim.js";
import "../js/runes.js";
import "../js/items.js";
import "../js/world.js";
import "../js/places.js";
import "../js/country.js";
import "../js/province.js";
import "../js/dungeons.js";
const S = globalThis.Spell, W = S.World;

// One cast in an open field. The enemies walk towards the hero and sway; they do not strike.
function trial(runes, seed, many) {
  let r = seed * 7919 + 13;
  const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
  const s = S.create({ heroes: [-1, -1] }), h = s.players[0], n = 60;
  s.world = { w: n, h: n, solid: new Uint8Array(n * n) }; s.rnd = rnd; s.phase = "fight"; s.timer = 0;
  s.players.length = many ? 5 : 2;
  const a0 = rnd() * 6.283, gap = 3 + rnd() * 4;
  Object.assign(h, { x: 30, y: 30 });
  for (let k = 1; k < s.players.length; k++) {
    const p = (s.players[k] = S.player(0, 1, -1)), a = a0 + (many ? (rnd() - 0.5) * 2.4 : 0), d = gap + (many ? rnd() * 2.5 : 0);
    Object.assign(p, { x: 30 + Math.cos(a) * d, y: 30 + Math.sin(a) * d, hp: 1e4 }); p.kit.hp = 1e4;
  }
  h.perks = W.fighterOf(W.newHero()).perks; h.kit.hp = 1e4; h.hp = 1e4; h.near = 1;
  const slot = (id) => ({ id, power: 1, time: 1, last: 1, wide: 1, fast: 1, crush: 1, sip: 0, again: 0 });
  h.runes = runes.slice(); h.parts = runes.map(slot); h.slots = runes.map((id) => [slot(id), null, null, null]);
  if (runes[0] === 3) h.clone = { x: h.x + (rnd() - 0.5) * 5, y: h.y + (rnd() - 0.5) * 5 };
  let side = 0;
  for (let f = 0; f < 600; f++) {
    if (f % 40 === 0) side = rnd() * 2 - 1;
    const e = s.players[1], l = Math.hypot(e.x - 30, e.y - 30) || 1;
    S.step(s, s.players.map((p, k) => {
      if (!k) return { ...S.NO_INPUT, ax: (e.x - h.x) / l, ay: (e.y - h.y) / l, cast: f === 0 };
      const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy) || 1, go = d > 2 ? 0.45 : -0.2, w = side * (k % 2 ? 0.6 : -0.6);
      return { ...S.NO_INPUT, mx: (dx / d) * go - (dy / d) * w, my: (dy / d) * go + (dx / d) * w, ax: dx / d, ay: dy / d };
    }));
  }
  return s.players.slice(1).reduce((t, p) => t + 1e4 - p.hp, 0);
}
export function average(runes, n, many) { let t = 0; for (let k = 1; k <= n; k++) t += trial(runes, k, many) / n; return t; }
// How strong a spell is: what it does to one enemy, and a third of what it does to four.
export const worth = (runes, n = 60) => average(runes, n, false) * 0.6 + average(runes, n, true) * 0.4 * 0.6;

if (process.argv[1] && process.argv[1].endsWith("runes.mjs")) {
  const row = (k) => Object.keys(S.BOOK[k]).map(Number), show = (name, runes) => console.log(name.padEnd(22), average(runes, 60, false).toFixed(1).padStart(6), "one", average(runes, 60, true).toFixed(1).padStart(7), "four", worth(runes).toFixed(1).padStart(7), "worth");
  for (const o of row(0)) for (const shape of [1, 3, 11]) show(`${S.runeName(0, o)}, ${S.runeName(1, shape)}`, [o, shape, 1, 2]);
  for (const shape of row(1)) for (const path of row(2)) show(`${S.runeName(1, shape)}, ${S.runeName(2, path)}`, [1, shape, path, 2]);
  for (const el of row(3)) show(S.runeName(3, el), [1, 1, 1, el]);
}
