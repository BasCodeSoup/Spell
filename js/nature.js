// Grass, paths, trees, bushes and boulders, second look: calm ground, leaves laid on one by one,
// boulders cut into planes, everything on a soft shadow.
(function () {
  const Spell = window.Spell, { sprite, hash, noise } = Spell.Pixels, { edge } = Spell.Figures;
  const LEAF = ["#2a4a30", "#3a6634", "#567f36", "#789c3b", "#9cb646", "#c6d15f"];
  const ROCK = ["#4b363b", "#6f5149", "#9d7a5d", "#bd9a72", "#d9bb8c", "#f0dcae"];
  const BARK = ["#452a2b", "#6b4034", "#8f5b40", "#b57e52", "#d4a26c"];
  const LAWN = { base: "#9fb457", low: "#9ab053", high: "#a4b85b", blade: "#7c9a4c", deep: "#64884e", tip: "#cfd65c" };
  const PATH = { base: "#b97a48", low: "#a96b40", high: "#cb9059", rim: "#8a5638", stone: "#dcb07a" };
  const tint = (p) => { const add = []; for (let y = -p.oy; y < p.h - p.oy; y++) for (let x = -p.ox; x < p.w - p.ox; x++) if (!p.has(x, y)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (p.has(x + a, y + b)) { const i = ((y + b + p.oy) * p.w + x + a + p.ox) * 4, d = p.data.data; add.push([x, y, edge("#" + [d[i], d[i + 1], d[i + 2]].map((n) => n.toString(16).padStart(2, "0")).join(""))]); break; } for (const [x, y, c] of add) p.set(x, y, c); };

  // A round mass of leaves: small leaves laid from the shaded side to the lit one.
  function leaves(p, cx, cy, rx, ry, seed, dots) {
    const all = [];
    for (let j = -ry; j <= ry; j += 2) for (let i = -rx; i <= rx; i += 2.6) {
      const n = Math.floor(i * 7 + j * 131), x = i + (hash(n, seed) - 0.5) * 2.4, y = j + (hash(seed, n) - 0.5) * 2, a = Math.atan2(y / ry, x / rx), d = Math.hypot(x / rx, y / ry);
      if (d > 0.93 + 0.07 * Math.sin(a * 5 + seed) + (hash(n, 9) - 0.5) * 0.06) continue;
      const clump = noise((x + seed * 40) / 6, (y + 90) / 5) - 0.5;
      all.push([x, y, 2.95 - (x / rx) * 1.35 - (y / ry) * 1.75 - d * d * 0.8 + clump * 3.2 + (hash(n, 4) - 0.5) * 0.25, n]);
    }
    p.ellipse(cx, cy, rx * 0.93, ry * 0.93, (u, v) => LEAF[u * 0.5 + v > 0.2 ? 0 : 1]);
    all.sort((a, b) => a[2] - b[2]);
    for (const [x, y, v, n] of all) {
      const c = Math.max(0, Math.min(5, Math.floor(v))), X = Math.round(cx + x), Y = Math.round(cy + y), s = x < 0 ? -1 : 1, D = LEAF[Math.max(0, c - 1)];
      p.set(X, Y + 1, D); p.set(X + s, Y + 2, D);
      p.set(X, Y, LEAF[c]); p.set(X + s, Y, LEAF[c]); p.set(X + s, Y + 1, LEAF[c]);
      if (c > 2 && hash(n, 2) < 0.5) p.set(X, Y - 1, LEAF[c]);
    }
    if (dots) for (let k = 0; k < dots; k++) {
      const a = k * 2.4 + seed + (hash(k, seed) - 0.5) * 1.1, d = Math.sqrt((k + 0.6) / dots) * (0.62 + hash(seed, k) * 0.26), x = Math.round(cx + Math.cos(a) * d * rx), y = Math.round(cy + Math.sin(a) * d * ry);
      p.rect(x - 1, y - 1, 4, 4, "#6d1f33"); p.rect(x - 1, y - 1, 3, 3, "#c23a44"); p.rect(x - 1, y - 1, 2, 2, "#e8675a"); p.set(x - 1, y - 1, "#ffc2a0"); p.set(x + 2, y + 2, LEAF[0]);
    }
  }
  const tree = (seed, r, dots) => sprite(`nt${seed}|${r}|${dots}`, r * 2 + 16, r * 2 + 26, (p) => {
    // roots first: they grip the ground on all sides
    for (const [x, y, w] of [[-9, 1, 2.4], [-5, 4, 3], [0, 5, 3.4], [5, 4, 3], [10, 1, 2.4]]) {
      for (let k = 0; k <= 14; k++) { const t = k / 14, X = x * t * t + (x > 0 ? 1 : -1) * 1.6 * (1 - t), Y = -11 + (11 + y) * t, h = w * (1.35 - 0.75 * t); for (let i = -h / 2; i <= h / 2; i += 0.5) p.set(X + i, Y, BARK[Math.max(0, Math.min(4, Math.floor(2.3 - i * 1.0 - (x > 3 ? 0.9 : 0) + (hash(Math.round(X + i), 3) - 0.5))))]); }
    }
    for (let x = -4; x <= 4; x++) for (let y = -12; y < -7; y++) p.set(x, y, BARK[y < -9 ? 0 : 1]);
    leaves(p, 0, -9 - r * 0.82, r, r * 0.92, seed, dots);
    tint(p);
  }, r + 8, r * 2 + 16);
  const bush = (seed, r, dots) => sprite(`nb${seed}|${r}|${dots}`, r * 2 + 10, r * 2 + 10, (p) => { leaves(p, 0, 0, r, r * 0.86, seed, dots); tint(p); });

  // Boulders: planes as polygons, [shade, points]. Drawn in order, with light on the upper edges.
  const STONES = [
    [[1, [-15, 3, -11, 9, 4, 11, 13, 8, 15, 1, 0, -2]], [3, [-15, 3, -13, -6, -6, -11, 4, -11, 0, -1, -4, 4]], [4, [-13, -6, -6, -11, 5, -11, 11, -8, 3, -3, -7, -3]], [2, [-15, 3, -13, -6, -7, -3, -5, 8, -11, 9]], [3, [-7, -3, 3, -3, 5, 9, -5, 8]], [1, [3, -3, 11, -8, 15, 1, 13, 8, 5, 9]]],
    [[2, [-9, 5, -9, -2, -4, -7, 5, -7, 9, -2, 8, 5, 0, 7]], [4, [-9, -2, -4, -7, 5, -7, 8, -4, 1, -1, -5, 0]], [3, [-9, -2, -5, 0, -3, 6, -9, 5]], [2, [-5, 0, 1, -1, 3, 7, -3, 6]], [1, [1, -1, 8, -4, 9, 1, 8, 5, 3, 7]]],
    [[1, [-20, 6, -18, -6, 16, -4, 21, 8, 10, 14, -12, 14]], [4, [-18, -6, -10, -15, 3, -16, 9, -10, 0, -6, -10, -4]], [3, [-20, 6, -18, -6, -10, -4, -9, 12, -15, 13]], [2, [-10, -4, 0, -6, 4, -2, 2, 12, -9, 12]], [1, [0, -6, 9, -10, 13, -3, 6, 1, 4, 6]], [4, [4, 0, 11, -5, 18, -3, 21, 1, 13, 4, 6, 4]], [3, [4, 0, 6, 4, 7, 13, 2, 12]], [2, [6, 4, 13, 4, 14, 13, 7, 13]], [1, [13, 4, 21, 1, 22, 8, 14, 13]]],
  ];
  const inPoly = (q, x, y) => { let hit = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > y !== q[j + 1] > y && x < ((q[j] - q[i]) * (y - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) hit = !hit; return hit; };
  const rock = (k, flip) => sprite(`nr${k}|${flip}`, 56, 44, (p) => {
    const f = flip ? -1 : 1;
    for (const [shade, q0] of STONES[k]) {
      const q = q0.map((v, i) => (i % 2 ? v : v * f));
      const s = flip && shade < 4 ? (shade === 3 ? 1 : shade === 1 ? 3 : 2) : shade; // the light stays top left
      p.each((x, y) => {
        if (!inPoly(q, x + 0.1, y + 0.1)) return null;
        const up = !inPoly(q, x + 0.1, y - 0.9), lf = !inPoly(q, x - 0.9, y + 0.1), low = !inPoly(q, x + 0.1, y + 1.1), n = noise(x / 5 + k * 9 + 60, y / 3 + 7);
        return ROCK[Math.max(0, Math.min(5, s + (up || (lf && s > 2) ? 1 : low ? -1 : n > 0.74 ? 1 : n < 0.24 ? -1 : 0)))];
      });
    }
    tint(p);
  }, 28, 28);

  // Loose growth. Blades lean outwards from the middle, in a few greens that stay close together.
  const tuft = (seed, big) => sprite(`nf${seed}|${big}`, 40, 26, (p) => {
    for (let k = 0; k < (big ? 26 : 11); k++) {
      const a = hash(k, seed) * 2 - 1, x = a * (big ? 15 : 8), y = (hash(seed, k) - 0.5) * (big ? 12 : 6), h = 2 + Math.floor(hash(k, seed + 5) * 3), c = [LAWN.blade, LAWN.deep, LAWN.tip, LAWN.blade, LAWN.tip][Math.floor(hash(seed + 3, k) * 5)];
      for (let j = 0; j < h; j++) { p.set(x + a * j * 1.1, y - j, c); if (j < 2) p.set(x + a * j * 1.1 + (a > 0 ? 1 : -1), y - j, c); }
    }
  });
  const fringe = (r, seed) => sprite(`ng${r}|${seed}`, r * 2 + 20, r + 22, (p) => { // grass that grows up around whatever stands there
    for (let k = 0; k < r * 3.2; k++) { const a = hash(k, seed) * Math.PI * 2, d = r * (0.92 + hash(seed, k) * 0.26), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.45, s = x > 0 ? 1 : -1, c = hash(k, 7) < 0.55 ? LAWN.deep : LAWN.blade; for (let j = 0; j < 3; j++) { p.set(x + s * j, y - (j >> 1), c); p.set(x + s * j, y + 1 - (j >> 1), c); } }
  });
  const flower = (kind) => sprite("nw" + kind, 22, 18, (p) => {
    const C = [["#d97a2b", "#ffc04a", "#fff0a0"], ["#7f93b8", "#dfe9f6", "#ffffff"], ["#8c2638", "#d9503f", "#ffb070"]][kind];
    for (const [x, y] of [[-5, 1], [1, -3], [5, 2]]) { p.line(x, y + 2, x * 0.4, 6, LAWN.deep, 1); p.set(x - 2, y + 4, LAWN.blade); p.rect(x - 1, y - 1, 3, 3, C[1]); p.set(x - 2, y, C[0]); p.set(x + 2, y, C[0]); p.set(x, y + 2, C[0]); p.set(x, y - 2, C[1]); p.set(x, y, C[2]); }
  });
  const fern = (seed, r) => sprite(`nn${seed}|${r}`, r * 2 + 12, r * 2 + 12, (p) => { // a leafy plant with red fronds
    leaves(p, 0, 0, r * 0.8, r * 0.7, seed, 0);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + 0.2; for (let t = 0.3; t <= 1.02; t += 0.05) { const x = Math.cos(a) * r * t, y = Math.sin(a) * r * 0.85 * t + t * t * 2; p.set(x, y, t > 0.8 ? "#9c2c3c" : "#b93a40"); if (k % 2 || t > 0.55) p.set(x, y - 1, t > 0.75 ? "#d4504a" : "#e8705a"); } }
    tint(p);
  });
  const shadow = (rx, ry) => sprite(`ns${rx}|${ry}`, rx * 2 + 3, ry * 2 + 3, (p) => p.ellipse(0, 0, rx + 0.3, ry + 0.3, "#3c4a3a"));

  // The colour of the ground. path(x, y) is above 0 on the path, in pixels from its edge.
  function ground(x, y, path) {
    const wob = (noise(x / 6, y / 6 + 40) - 0.5) * 11 + (noise(x / 2.2 + 9, y / 2.2) - 0.5) * 4, d = path(x, y) + wob;
    if (d > 0) {
      if (d < 1.4) return PATH.rim;
      const n = noise(x / 11 + 5, y / 6), s = hash(x >> 1, y);
      return s < 0.012 ? PATH.stone : n > 0.66 ? PATH.high : n < 0.3 || d < 4 ? PATH.low : PATH.base;
    }
    if (d > -3.2 && hash(x >> 1, y >> 1) < 0.62 + d * 0.12) return hash(x, 3) < 0.5 ? LAWN.blade : LAWN.deep;
    const n = noise(x / 40 + 3, y / 26);
    return n > 0.7 ? LAWN.high : n < 0.27 ? LAWN.low : LAWN.base;
  }

  Spell.Nature = { ground, tree, bush, rock, tuft, fringe, flower, fern, shadow, LEAF, ROCK, LAWN, PATH };
})();
