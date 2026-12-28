// The arenas: the walled clearing with its camp and woods, and the ones high up with nothing around them.
(function () {
  const Spell = window.Spell, { PPU, Pix, sprite, hash, noise } = Spell.Pixels;
  const R = Spell.ARENA_R * PPU, TAU = Math.PI * 2;
  const INK = "#2b2233";
  const GRASS = ["#6f9440", "#7fa648", "#8fb552", "#a2c45f"]; // outside, dark to light
  const LAWN = ["#93b858", "#a0c361", "#abcc6a", "#b9d67a"]; // inside: paler, so everything on it stands out
  const DIRT = ["#a8743f", "#ba864b", "#c99a5c"];
  const LEAF = ["#24502f", "#357038", "#4f9440", "#79b84c", "#a9d765"];
  const STONE = ["#5c5a6b", "#7f7d8c", "#a3a1a9", "#c6c3c0", "#dedbd2"];
  const WALL = 13, RISE = 7; // thickness and height of the wall, in pixels

  function crown(p, cx, cy, r, seed, dots, C) { // a round head of leaves, lit from the top left
    const n = 9;
    p.each((x, y) => {
      const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
      const lobe = r * (0.93 + 0.07 * Math.cos(a * n + seed));
      if (d > lobe) return null;
      const lx = Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 4), ly = Math.floor(y / 3);
      let v = 0.52 - (dx * 0.45 + dy * 0.62) / r + (hash(lx + seed * 7, ly) - 0.5) * 0.55 - (d / r) * 0.12;
      if (y % 3 === 0 && hash(x, ly + seed) < 0.35) v -= 0.25; // little shadows under the leaves
      return (C || LEAF)[Math.max(0, Math.min(4, Math.floor(v * 4.2)))];
    });
    if (dots) for (let i = 0; i < 9; i++) {
      const a = hash(i, seed) * TAU, d = Math.sqrt(hash(seed, i)) * r * 0.75, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
      p.rect(x, y, 3, 3, dots); p.set(x, y, "#ffd0c0"); p.set(x + 2, y + 2, "#8c2330");
    }
  }
  const tree = (seed, r) => sprite(`tree${seed}|${r}`, r * 2 + 10, r * 2 + 22, (p) => {
    p.rect(-3, -6, 7, 10, "#7a4a2b"); p.rect(-3, -6, 2, 10, "#9c6539"); p.rect(2, -6, 2, 10, "#5a3322");
    p.rect(-6, 2, 4, 3, "#7a4a2b"); p.rect(3, 2, 4, 3, "#5a3322");
    crown(p, 0, -6 - r, r, seed, seed % 3 === 0 ? "#d8433f" : null);
    p.outline(INK);
  }, r + 5, r * 2 + 14);
  const bush = (seed, r) => sprite(`bush${seed}|${r}`, r * 2 + 6, r * 2 + 6, (p) => { crown(p, 0, 0, r, seed, seed % 2 ? "#f2a7c3" : null); p.outline(INK); });
  const rock = (seed, r, C) => sprite(`rock${seed}|${r}|${C ? C[2] : ""}`, r * 2 + 8, r * 2 + 8, (p) => {
    p.each((x, y) => {
      const a = Math.atan2(y, x), k = Math.round(a / (TAU / 7)), edge = r * (0.82 + 0.2 * hash(k + 9, seed)), yy = y * 1.2;
      if (Math.hypot(x, yy) > edge) return null;
      const v = 0.55 - (x * 0.35 + y * 0.75) / r + (hash(k, seed) - 0.5) * 0.25;
      return (C || ["#6d5648", "#947459", "#b8956f", "#d7b98d", "#ead6ac"])[Math.max(0, Math.min(4, Math.floor(v * 4.4)))];
    });
    p.outline(INK);
  });
  const tent = (main, dark) => sprite("tent" + main, 84, 84, (p) => {
    p.each((x, y) => { // the skirt, hanging in stripes
      const w = 28 + (y > 6 ? 1 : 0);
      if (y < -4 || y > 18 + 3 * Math.sqrt(Math.max(0, 1 - (x * x) / (w * w))) * 2 || Math.abs(x) > w) return null;
      if (Math.abs(x) < 5 - (y < 4 ? (4 - y) * 0.6 : 0)) return y < 0 ? main : "#2d1d2b";
      const s = Math.floor((Math.asin(x / w) / Math.PI + 0.5) * 10);
      const lit = x < -4;
      return s % 2 ? (lit ? main : dark) : lit ? "#f6ecd2" : "#d5c3a4";
    });
    p.each((x, y) => { // the roof
      if (y < -30 || y > -2) return null;
      const w = ((y + 30) / 28) ** 1.35 * 33 + 1;
      if (Math.abs(x) > w) return null;
      if (y > -5) return Math.floor((x + 100) / 4) % 2 ? "#e7bd4b" : dark;
      const s = Math.floor((x / w + 1) * 4.99), lit = x < w * 0.1;
      return s % 2 ? (lit ? main : dark) : lit ? "#f6ecd2" : "#d5c3a4";
    });
    p.rect(0, -38, 1, 9, "#5a3322");
    p.rect(1, -38, 8, 2, main); p.rect(1, -36, 6, 2, dark);
    p.outline(INK);
  }, 42, 58);
  const barrel = () => sprite("barrel", 18, 22, (p) => {
    p.each((x, y) => { const w = 6 + (Math.abs(y) < 4 ? 1 : 0); return Math.abs(x) <= w && y > -7 && y < 8 ? (y === -3 || y === 4 ? "#77757f" : x < -3 ? "#b57b43" : x < 2 ? "#955f34" : "#6f4427") : null; });
    p.ellipse(0, -7, 6, 2.5, "#c99257"); p.outline(INK);
  });
  const crate = () => sprite("crate", 20, 22, (p) => {
    p.rect(-7, -4, 15, 12, "#955f34"); p.rect(-7, -9, 15, 5, "#c99257");
    p.rect(-7, 1, 15, 1, "#6f4427"); p.rect(-7, -4, 15, 1, "#6f4427"); p.rect(-7, -4, 2, 12, "#b57b43"); p.rect(6, -4, 2, 12, "#6f4427"); p.outline(INK);
  });
  const hay = () => sprite("hay", 34, 26, (p) => {
    p.each((x, y) => (((x / 14) ** 2 + (y / 9) ** 2 < 1) ? ["#a87a2a", "#cfa03c", "#eac65c", "#f6df8c"][Math.max(0, Math.min(3, Math.floor(2.2 - y / 6 + (hash(x, y >> 1) - 0.5) * 2)))] : null));
    p.outline(INK);
  });
  const flower = (k) => sprite("fl" + k, 9, 11, (p) => {
    const c = ["#f4f1e4", "#ffce4a", "#ee6f5a", "#d58be0"][k % 4];
    p.rect(0, 1, 1, 4, "#41752f"); p.set(-1, 3, "#41752f"); p.set(1, 2, "#41752f");
    p.rect(-1, -2, 3, 3, c); p.set(0, -3, c); p.set(0, 1, c); p.set(-2, -1, c); p.set(2, -1, c); p.set(0, -1, k % 4 === 1 ? "#b8641f" : "#f0b232");
  });
  const tuft = (k, cols) => sprite("tuft" + k + cols[0], 11, 8, (p) => {
    for (const [x, h] of k % 2 ? [[-3, 2], [-1, 4], [1, 3], [3, 4]] : [[-2, 3], [0, 4], [2, 2]]) for (let j = 0; j < h; j++) p.set(x + (j > 1 ? Math.sign(x) : 0), 2 - j, cols[j > 1 ? 1 : 0]);
  });
  const post = (k) => sprite("post" + k, 18, 36, (p) => { // stone pillar with a pennant, or a torch bowl
    p.rect(-5, -14, 11, 19, STONE[2]); p.rect(-5, -14, 3, 19, STONE[3]); p.rect(3, -14, 3, 19, STONE[1]);
    p.rect(-6, -18, 13, 5, STONE[4]); p.rect(3, -18, 4, 5, STONE[3]);
    for (const y of [-8, -2]) p.rect(-5, y, 11, 1, STONE[0]);
    if (k) { const [a, b] = k === 1 ? ["#d8433f", "#9a2436"] : ["#3f82d8", "#27509f"]; p.rect(-3, -13, 7, 11, a); p.rect(2, -13, 2, 11, b); p.rect(-3, -2, 2, 2, a); p.rect(2, -2, 2, 2, b); p.rect(0, -10, 1, 5, "#f6ecd2"); p.rect(-1, -9, 3, 1, "#f6ecd2"); }
    else { p.rect(-3, -21, 7, 3, "#4a4450"); p.rect(-2, -22, 5, 1, "#e8762c"); }
    p.outline(INK);
  }, 9, 27);

  const ASH = ["#87796c", "#948577", "#a09182", "#ab9d8d"];
  const SKY = ["#2f4670", "#385282", "#446494", "#5278a6"];
  const FACE = 44; // how much of the rock below an open edge is seen

  // A pillar or a low wall, seen from the south: [x0, x1, y, half thickness] in arena units.
  function solid(w) {
    const half = ((w[1] - w[0]) / 2) * PPU, r = w[3] * PPU, tall = half ? 13 : 24;
    const inside = (x, y) => { const dx = Math.max(0, Math.abs(x) - half); return dx * dx + y * y < r * r; };
    return sprite(`solid${half}|${r}`, Math.ceil(half + r) * 2 + 6, Math.ceil(r) * 2 + tall + 6, (p) => {
      p.each((x, y) => {
        if (inside(x, y + tall)) {
          const n = noise(x / 6 + 30, y / 6), edge = !inside(x, y + tall - 2) || !inside(x + 2, y + tall);
          if (n > 0.72) return LEAF[3]; // moss
          if (half && (x + 400) % 14 === 0) return STONE[1];
          return edge ? STONE[2] : n > 0.4 ? STONE[4] : STONE[3];
        }
        for (let j = 0; j <= tall; j++) if (inside(x, y + j)) {
          const row = (y + 200) >> 2, k = Math.floor((x + 400 + (row % 2) * 5) / 10);
          if ((y + 200) % 4 === 0 || (x + 400 + (row % 2) * 5) % 10 === 0) return STONE[0];
          return x > half + r * 0.45 ? "#6d6b7b" : hash(k, row) < 0.35 ? STONE[2] : STONE[1];
        }
        return null;
      });
      p.outline(INK);
    }, Math.ceil(half + r) + 3, Math.ceil(r) + tall + 3);
  }
  // An iron grate over a fire pit; heat runs from 0, cold, to 3.
  const grate = (radius, heat) => sprite(`grate${radius}|${heat}`, Math.ceil(radius * PPU) * 2 + 8, Math.ceil(radius * PPU) * 2 + 8, (p) => {
    const r = radius * PPU, glow = ["#2a2029", "#8c2f1c", "#e0602a", "#ffd257"][heat];
    p.each((x, y) => {
      const d = Math.hypot(x, y);
      if (d > r + 2) return null;
      if (d > r + 1 || (d < r - 3 && d > r - 4)) return INK;
      if (d > r - 4) return Math.floor(((Math.atan2(y, x) + TAU) * 18) / TAU) % 2 ? STONE[2] : STONE[3];
      const bar = (((x % 6) + 6) % 6) < 2 || (((y % 12) + 12) % 12) < 2;
      return bar ? (heat > 1 ? "#7a3b30" : "#57505f") : glow;
    });
  });

  const torches = []; // flames are drawn live, on top of the painted picture

  // w and h in pixels, the middle of the arena in the middle.
  function paint(w, h, A) {
    const ash = A.name === "Embers", tiles = A.name === "Tower", ruins = A.name === "Ruins", plain = !ash && !tiles;
    const p = new Pix(w, h), hw = w / 2, hh = h / 2;
    const pond = (x, y) => Math.hypot((x + hw * 0.86) / 1.5, y + hh * 0.95) + (noise(x / 14, y / 14) - 0.5) * 26;
    p.each((x, y) => {
      const d = Math.hypot(x, y), n = noise(x / 34 + 50, y / 34) * 0.7 + noise(x / 9, y / 9 + 80) * 0.3;
      const speck = hash(x, y);
      for (const [px, py, pr] of A.pits) { // a hole: a stone rim, the far side of the shaft, then dark
        const u = x - px * PPU, v = y - py * PPU, r = pr * PPU, q = Math.hypot(u, v);
        if (q > r + 3) continue;
        if (q > r + 2) return INK;
        if (q > r) return STONE[4];
        const deep = v + Math.sqrt(r * r - u * u);
        if (deep > 26) return "#1d1826";
        return deep < 1 ? INK : (deep | 0) % 5 === 0 || (x + ((deep / 5) | 0) * 5) % 11 === 0 ? "#2b2233" : deep < 12 ? "#5c5a6b" : "#3f3b4e";
      }
      if (A.drop && d >= R) {
        const j = Math.abs(x) < R && y > 0 ? y - Math.sqrt(R * R - x * x) : 999, end = FACE + (tiles ? 0 : noise(x / 7, 3) * 26 - 8);
        if (j < end) {
          if (j < 1.5) return INK;
          const row = Math.floor(j / 6), dark = j / end;
          if (tiles) return Math.floor(j) % 6 === 0 || (x + 600 + (row % 2) * 6) % 12 === 0 ? "#3f3b4e" : dark > 0.66 ? "#4c4a60" : hash(Math.floor((x + 600 + (row % 2) * 6) / 12), row) < 0.4 ? STONE[1] : "#6d6b7b";
          const crag = noise(x / 5, j / 11);
          return j < 5 ? DIRT[0] : crag > 0.62 ? (dark > 0.6 ? "#6b5668" : "#947459") : crag < 0.36 ? "#4b3f5c" : dark > 0.6 ? "#574a66" : "#6d5648";
        }
        const c = noise(x / 46 + 9, y / 15) * 0.65 + noise(x / 15, y / 6 + 40) * 0.35; // clouds far below
        return c > 0.68 ? "#eef3f2" : c > 0.61 ? "#cddbe6" : c > 0.57 ? "#8fadc8" : SKY[Math.max(0, Math.min(3, Math.floor(n * 4.6 - 0.4)))];
      }
      if (d < R) {
        if (A.drop && d > R - 5) { // a pale rim, so the edge is clear from afar
          const k = Math.floor(((Math.atan2(y, x) + TAU) * 70) / TAU);
          if (d < R - 4) return STONE[1];
          return speck < 0.08 ? STONE[2] : hash(k, 5) < 0.4 ? STONE[3] : STONE[4];
        }
        if (tiles) {
          const row = Math.floor((y + 800) / 14), u = x + 800 + (row % 2) * 11, k = hash(Math.floor(u / 22), row);
          if ((y + 800) % 14 === 0 || u % 22 === 0) return "#8f8a8a";
          return n > 0.7 ? (speck < 0.5 ? "#a3b07c" : "#aeb98a") : speck < 0.05 ? "#a8a29d" : k < 0.25 ? "#b1aba4" : k < 0.7 ? "#bab4ab" : "#c3bdb2";
        }
        if (ash) {
          const c = Math.abs(noise(x / 20 + 7, y / 20) - 0.5);
          if (c < 0.012) return "#6a5a52";
          return n > 0.68 ? "#7a6c62" : ASH[Math.max(0, Math.min(3, Math.floor(n * 4.6 - 0.5 + (speck < 0.06 ? 1 : 0)) - (d > R - 5 ? 1 : 0)))];
        }
        if (ruins && d > 34 && noise(x / 26 + 4, y / 26 + 60) > 0.6) { // what is left of an old floor
          const row = Math.floor((y + 800) / 12), u = x + 800 + (row % 2) * 9, k = hash(Math.floor(u / 18), row);
          if (k < 0.72 && (y + 800) % 12 > 0 && u % 18 > 0) return speck < 0.07 ? "#a9ae88" : k < 0.35 ? "#bdbfa2" : "#b3b697";
        }
        // Trampled earth in the middle and in a few bald spots; all of it flat.
        const bare = n > 0.665 + Math.min(0.2, d / R * 0.14);
        if (d < 31 || d > R) { // the old stone mark the middle rune speaks of
          const a = Math.atan2(y, x), ring = d > 25 ? 1 : 0, cut = ring ? ((a + TAU) * 31) % (TAU * 31 / 14) < 1.2 : false;
          if (d > 29.5 || (d > 24 && d <= 25.2) || cut) return "#7f8a5c";
          if (ring) return speck < 0.15 ? "#aeb193" : "#bdbfa2";
          if (d < 9 && d > 7.6) return "#8f9471";
          if (Math.abs(Math.abs(x) - Math.abs(y)) < 1.1 && d > 9) return "#8f9471";
          return speck < 0.12 ? "#a9ae88" : n > 0.5 ? "#b3b893" : "#abb18a";
        }
        if (bare) return speck < 0.1 ? "#b79a5c" : "#c4aa6a";
        const rim = d > R - 5 ? 1 : 0;
        return LAWN[Math.max(0, Math.min(3, Math.floor(n * 4.6 - 0.5 + (speck < 0.06 ? 1 : 0)) - rim))];
      }
      const q = pond(x, y);
      if (q < 74) return q < 70 ? (noise(x / 16, y / 3) > 0.64 ? "#7fb6ee" : q < 60 ? "#3a63b8" : "#4a7fd0") : "#dfeaf0";
      if (q < 79) return DIRT[1];
      const road = Math.abs(y - 26 * Math.sin(x / 90)) + (noise(x / 8, y / 8) - 0.5) * 16; // the way in, left and right
      if (road < 21) return DIRT[speck < 0.1 ? 0 : noise(x / 7, y / 5) > 0.55 ? 2 : 1];
      if (road < 23) return GRASS[0];
      return GRASS[Math.max(0, Math.min(3, Math.floor(n * 4.8 - 0.6 + (speck < 0.05 ? 1 : 0))))];
    });
    // The wall: a ring of stones, its top lifted RISE pixels, its sides below that.
    const inRing = (x, y) => { const d = Math.hypot(x, y); return d >= R && d < R + WALL; };
    if (!A.drop) p.each((x, y) => {
      if (inRing(x, y + RISE)) {
        const d = Math.hypot(x, y + RISE) - R, a = (Math.atan2(y + RISE, x) + TAU) / TAU, row = d < WALL / 2 ? 0 : 1, n = 84, k = a * n + row * 0.5, f = k % 1;
        if (d < 1 || d > WALL - 1.2) return INK;
        if (Math.abs(d - WALL / 2) < 0.6 || f < 0.09) return STONE[1];
        const s = hash(Math.floor(k) % n, row + 3);
        return f < 0.2 || d < 2.2 ? STONE[4] : STONE[s < 0.25 ? 2 : 3];
      }
      for (let j = 0; j < RISE; j++) if (inRing(x, y + j)) {
        const a = Math.floor(x / 9 + (y >> 2) * 0.5);
        return j === 0 && !inRing(x, y + 1) ? INK : y % 4 === 0 || (x + (y >> 2) * 4) % 9 === 0 ? STONE[0] : hash(a, y >> 2) < 0.4 ? STONE[1] : "#6d6b7b";
      }
      return null;
    });
    const cv = p.canvas(), g = cv.getContext("2d");
    const put = (s, x, y) => g.drawImage(s, Math.round(x + hw - s.ox), Math.round(y + hh - s.oy));
    const shade = (x, y, rx, ry) => { for (let j = -ry; j <= ry; j++) { const k = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2)); g.fillStyle = "rgba(38,42,60,.28)"; g.fillRect(Math.round(x + hw - k), Math.round(y + hh + j), k * 2 + 1, 1); } };
    // the wall's own shadow on the grass inside, along the north
    g.fillStyle = "rgba(38,42,60,.2)";
    if (!A.drop) for (let y = -R; y < 0; y++) { const o = Math.sqrt(R * R - y * y), i = Math.sqrt(Math.max(0, R * R - (y - 6) * (y - 6))); if (o > i) { g.fillRect(Math.round(hw - o + 1), Math.round(hh + y), Math.round(o - i), 1); g.fillRect(Math.round(hw + i), Math.round(hh + y), Math.round(o - i - 1), 1); } }

    for (const q of A.solids) shade(((q[0] + q[1]) / 2) * PPU + 4, q[2] * PPU + 5, Math.round(((q[1] - q[0]) / 2 + q[3]) * PPU) + 2, Math.round(q[3] * PPU));

    let r = 11;
    const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
    // small growth, inside and out; inside only low tufts and flowers that nobody would walk around
    for (let i = 0; i < (w * h) / 420; i++) {
      const x = (rnd() * 2 - 1) * hw, y = (rnd() * 2 - 1) * hh, d = Math.hypot(x, y), k = Math.floor(rnd() * 8);
      if (d < 36 || Math.abs(d - R - 6) < 16 || pond(x, y) < 84) continue;
      if (d < R ? !plain || d > R - 12 : A.drop) continue;
      if (d < R) { if (k < 5) put(tuft(k, ["#86ab4e", "#cbe28c"]), x, y); else if (k === 7 && rnd() < 0.45) put(flower(Math.floor(rnd() * 2)), x, y); }
      else if (Math.abs(y - 26 * Math.sin(x / 90)) > 28) put(k < 5 ? tuft(k, ["#567f35", "#b4d46c"]) : flower(k), x, y);
    }
    torches.length = 0;
    if (A.drop) return cv; // nothing grows in the sky
    // things that stand up, all of them outside the wall, furthest first
    const things = [], free = (x, y, s) => Math.hypot(x, y) > R + WALL + s + 5 && pond(x, y) > 84 + s * 0.6 && !things.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.25) < (t.s + s) * 0.85);
    const add = (spr, x, y, s, sh) => things.push({ spr, x, y, s, sh });
    const far = R + 78;
    if (hw > far + 10) {
      add(tent("#d8433f", "#9a2436"), -far, -58, 40, [32, 7, 20]);
      add(tent("#3f82d8", "#27509f"), far, -58, 40, [32, 7, 20]);
      add(barrel(), -far + 44, -30, 9, [8, 3, 7]); add(barrel(), -far + 55, -24, 9, [8, 3, 7]); add(crate(), far - 46, -30, 10, [9, 3, 7]);
      add(hay(), far - 6, 66, 17, [15, 4, 8]); add(hay(), -far + 2, 72, 17, [15, 4, 8]);
    }
    for (let i = 0; i < 2600; i++) {
      const x = (rnd() * 2 - 1) * (hw + 14), y = (rnd() * 2 - 1) * (hh + 20), k = rnd(), seed = 1 + Math.floor(rnd() * 6);
      if (Math.abs(y - 26 * Math.sin(x / 90)) < 32) continue;
      if (k < 0.45) { const q = 17 + (seed % 3) * 4; if (free(x, y, q)) add(tree(seed, q), x, y, q, [q - 2, 6, 3]); }
      else if (k < 0.8) { const q = 8 + (seed % 3) * 2; if (free(x, y, q)) add(bush(seed, q), x, y, q, [q, 4, q - 1]); }
      else { const q = 8 + (seed % 4) * 3; if (free(x, y, q)) add(rock(seed, q), x, y, q, [q, 4, Math.round(q * 0.7)]); }
    }
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * TAU, x = Math.cos(a) * (R + WALL / 2), y = Math.sin(a) * (R + WALL / 2), k = i % 2 ? 0 : i % 4 ? 1 : 2;
      add(post(k), x, y, 5, null);
      if (!k) torches.push({ x: x / PPU, y: (y - 23) / PPU });
    }
    for (const t of things) if (t.sh) shade(t.x + 3, t.y + t.sh[2], t.sh[0], t.sh[1]);
    things.sort((a, b) => a.y - b.y);
    for (const t of things) put(t.spr, t.x, t.y);
    return cv;
  }

  Spell.Scene = { crown, paint, solid, grate, torches, INK, tree, bush, rock, tent, barrel, crate, hay, flower, tuft, STONE, LEAF, GRASS, DIRT };
})();
