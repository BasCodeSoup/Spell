// What the adventure's world looks like: the ground, painted in pieces as you come near them,
// and everything that stands on it. Same kit and colours as the arenas.
(function () {
  const Spell = window.Spell, { PPU, Pix, sprite, hash, noise } = Spell.Pixels, Scene = Spell.Scene, W = Spell.World;
  const { INK, STONE, LEAF, GRASS, DIRT } = Scene, K = W.KIND, G = W.GROUND, Art = Spell.Art;
  const CHUNK = 192; // pixels, 12 units
  const FLOOR = ["#4b4350", "#544b58", "#5e5562", "#6a606c"], DEEP = "#15101c";
  const ROOF = { red: ["#6e1f2c", "#9a2f35", "#c04a40", "#df7455"], blue: ["#22386e", "#305597", "#4577bd", "#76a5dc"], straw: ["#7d5a22", "#a87a2a", "#cfa03c", "#eac65c"], leaf: ["#2c4a32", "#47693f", "#648a4e", "#93b268"] };
  const PLANK = ["#6f4427", "#8a5830", "#9c6539", "#b0774a"];

  // How each zone looks: its trees, its rock, its walls and what fills its hollows.
  const SANDY = ["#7a5f3c", "#a5834f", "#c4a266", "#dcbf85", "#ecd7a6"], BURNT = ["#241c26", "#382d38", "#4d3f4b", "#665562", "#837080"], COLD = ["#474a50", "#63686c", "#80867f", "#9fa495", "#bdc0ad"];
  const PINE = ["#1b3330", "#28483a", "#376048", "#517d55", "#7a9f68"], GOLDS = ["#6b5420", "#957a2c", "#bb9d3e", "#d9c05c", "#f0e08e"], BOG = ["#28331f", "#3d4a28", "#566434", "#737f45", "#98a05f"];
  const WET = { blue: ["#5a4a34", "#2f5196", "#7fb6ee", "#4a7fd0", "#3f70c0"], bog: ["#3a3524", "#2f3f36", "#7f9270", "#4a5f4a", "#405341"], lava: ["#2a1a20", "#8c2f1c", "#ffd257", "#f0692a", "#c8451f"] };
  const LOOK = {
    moor: { tree: "bare", rock: COLD, stone: STONE }, spider: { tree: "pine", rock: COLD }, swamp: { tree: "bog", wet: WET.bog }, elf: { tree: "gold" },
    desert: { tree: "cactus", rock: SANDY, stone: SANDY }, ash: { tree: "burnt", rock: BURNT, wet: WET.lava },
  };
  const PLAIN = {}, lookAt = (L, i) => (L.zone && LOOK[L.zones[L.zone[i]].id]) || PLAIN;
  // Dark to light, and how the small growth on it is coloured (none where nothing grows).
  const GROUNDS = {
    [G.GRASS]: { C: GRASS, grow: ["#567f35", "#b4d46c"] }, [G.SAND]: { C: ["#c4a066", "#d2b079", "#dcbd88", "#e6cb9a"] }, [G.MUD]: { C: ["#4e5033", "#5b5d3a", "#676942", "#76774c"], grow: ["#3d4a28", "#98a05f"] },
    [G.ASH]: { C: ["#40363c", "#4b4046", "#564a4f", "#64575a"] }, [G.MOOR]: { C: ["#737a64", "#7f866d", "#8b9277", "#999f84"], grow: ["#5d6450", "#b9b98f"] },
    [G.NEEDLES]: { C: ["#46553a", "#516141", "#5d6d48", "#6b7a51"], grow: ["#2f4a35", "#7a9f68"] }, [G.MEADOW]: { C: ["#94994c", "#a2a656", "#afb262", "#bfc072"], grow: ["#7a8038", "#e0db8a"], flowers: true },
  };
  function plant(kind, seed, r) {
    const C = { bog: BOG, gold: GOLDS }[kind];
    if (C) return sprite(`${kind}${seed}|${r}`, r * 2 + 10, r * 2 + 24, (p) => {
      const bark = kind === "gold" ? ["#e6dcc6", "#c4b89c", "#9a8d74"] : ["#6b5a40", "#54462f", "#3d3222"];
      p.rect(-3, -8, 7, 12, bark[1]); p.rect(-3, -8, 2, 12, bark[0]); p.rect(2, -8, 2, 12, bark[2]); p.rect(-6, 2, 4, 3, bark[1]); p.rect(3, 2, 4, 3, bark[2]);
      Scene.crown(p, 0, -8 - r, r, seed, null, C);
      if (kind === "bog") for (let j = -3; j <= 3; j++) p.rect(j * 4 - 1, -8 - r + Math.round(Math.sqrt(Math.max(0, r * r - j * j * 16)) * 0.8), 2, 4 + Math.floor(hash(j, seed) * 6), C[1]); // hanging moss
      p.outline(INK);
    }, r + 5, r * 2 + 16);
    if (kind === "pine") return sprite(`pine${seed}|${r}`, r * 2 + 8, r * 3 + 16, (p) => {
      p.rect(-2, -5, 5, 9, "#54382a"); p.rect(-2, -5, 2, 9, "#75503a");
      const top = -r * 2.7;
      p.each((x, y) => { const k = (y - top) / (-3 - top), step = (k * 4) % 1, w = (k * 0.62 + step * 0.38) * r + 1; return k < 0 || k > 1 || Math.abs(x) > w ? null : PINE[Math.max(0, Math.min(4, Math.floor(2.5 - x / r - step * 1.7 + (hash(x >> 1, (y >> 1) + seed) - 0.5) * 1.6)))]; });
      p.outline(INK);
    }, r + 4, Math.round(r * 2.7) + 6);
    if (kind === "cactus") return seed % 3 ? sprite(`cactus${seed}`, 30, 40, (p) => {
      const c = (x, y, h) => { p.rect(x, y - h, 5, h, "#5f8248"); p.rect(x, y - h, 2, h, "#86a55e"); p.rect(x + 4, y - h, 1, h, "#40603a"); p.rect(x + 1, y - h - 1, 3, 1, "#86a55e"); for (let j = 2; j < h; j += 4) p.set(x + 2, y - j, "#d8dda0"); };
      c(-2, 4, 22 + seed); c(-9, -5, 8); p.rect(-6, -8, 5, 3, "#5f8248"); if (seed % 2) { c(6, -8, 8); p.rect(2, -11, 5, 3, "#5f8248"); } else p.rect(-1, -19 - seed, 3, 2, "#e07a8a");
      p.outline(INK);
    }, 15, 33) : sprite("palm" + seed, 52, 56, (p) => {
      for (let j = 0; j < 34; j++) { const x = Math.round(Math.sin(j / 20) * 6); p.rect(x - 2, 4 - j, 4, 1, j % 4 ? "#9a7446" : "#6f4f30"); }
      for (let q = 0; q < 7; q++) for (let j = 0; j < 19; j++) { const a = (q / 7) * 6.283 + seed, k = j / 19, x = 6 + Math.cos(a) * j, y = -31 + Math.sin(a) * j * 0.6 + k * k * 9; p.rect(Math.round(x) - 1, Math.round(y), 3, 3, BOG[q % 2 ? 3 : 2]); p.set(x, y, "#a9b064"); }
      p.outline(INK);
    }, 26, 46);
    const C2 = kind === "burnt" ? ["#1d161f", "#332832", "#4c3d47"] : ["#3f3834", "#5c524a", "#7d7265"]; // bare branches
    return sprite(`${kind}${seed}`, 44, 52, (p) => {
      p.rect(-3, -14, 6, 18, C2[1]); p.rect(-3, -14, 2, 18, C2[2]); p.rect(2, -14, 1, 18, C2[0]); p.rect(-6, 2, 5, 3, C2[1]); p.rect(2, 2, 4, 3, C2[0]);
      const grow = (x, y, a, l, w) => { if (l < 4) return; const u = x + Math.cos(a) * l, v = y + Math.sin(a) * l; p.line(x, y, u, v, C2[w > 1 ? 1 : 2], w); const s = hash(Math.round(u * 7), seed) - 0.5; grow(u, v, a - 0.5 + s * 0.6, l * 0.68, Math.max(1, w - 1)); grow(u, v, a + 0.55 + s * 0.6, l * 0.62, Math.max(1, w - 1)); };
      grow(0, -13, -1.57 + (hash(seed, 3) - 0.5) * 0.5, 11, 3);
      if (kind === "burnt") for (let j = 0; j < 3; j++) p.set(-1 + (j % 2), -4 - j * 4, "#f0692a");
      p.outline(INK);
    }, 22, 45);
  }

  // ---- ground ----
  let shelf = new Map();
  function chunk(L, cx, cy) {
    const key = `${L.id}|${cx}|${cy}`;
    let c = shelf.get(key);
    if (c) { shelf.delete(key); shelf.set(key, c); return c; } // most recently used last
    c = paint(L, cx, cy);
    shelf.set(key, c);
    if (shelf.size > 40) shelf.delete(shelf.keys().next().value);
    return c;
  }
  const inside = (L, x, y) => x >= 0 && y >= 0 && x < L.w * PPU && y < L.h * PPU;
  const kindAt = (L, x, y) => (inside(L, x, y) ? L.kind[Math.floor(y / PPU) * L.w + Math.floor(x / PPU)] : -1);
  function paint(L, cx, cy) {
    const p = new Pix(CHUNK, CHUNK, 0, 0), X = cx * CHUNK, Y = cy * CHUNK, cave = L.dark, room = L.id === "home";
    const bend = (x, y) => (noise(x / 5 + 70, y / 5) - 0.5) * 9;
    // Ragged edges for rock and water, worked out once for this piece and a margin around it.
    const M = 44, side = CHUNK + M * 2, mask = new Int8Array(side * side);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const x = X + i - M, y = Y + j - M; mask[j * side + i] = kindAt(L, x + bend(x, y), y + bend(y + 300, x)); }
    const rough = (x, y) => mask[(y - Y + M) * side + x - X + M];
    const stone = (x, y) => { const k = rough(x, y); return k === K.ROCK || (cave && k === -1); };
    const built = (x, y) => { const k = kindAt(L, x, y); return k === K.WALL || k === K.RUIN; };
    p.each((i, j) => {
      const x = X + i, y = Y + j;
      if (!inside(L, x, y)) return DEEP;
      const Z = L.zone ? lookAt(L, Math.floor(y / PPU) * L.w + Math.floor(x / PPU)) : PLAIN, S = Z.stone || STONE;
      const n = noise(x / 34 + 50, y / 34) * 0.7 + noise(x / 9, y / 9 + 80) * 0.3, speck = hash(x, y);
      if (built(x, y)) {
        const high = room ? 22 : 11;
        let q = 0; while (q <= high && built(x, y + q)) q++;
        if (q > high) return room ? "#3a2620" : !built(x, y - 2) || !built(x - 2, y) ? S[4] : noise(x / 5, y / 5) > 0.66 && S === STONE ? LEAF[3] : S[3];
        if (q === 1) return INK;
        if (room) return q > high - 3 || x % 48 < 4 ? PLANK[0] : q < 6 ? PLANK[1] : speck < 0.08 ? "#cdb588" : "#dcc79a";
        const row = y >> 2; return y % 4 === 0 || (x + (row % 2) * 5) % 10 === 0 ? S[0] : hash(Math.floor((x + (row % 2) * 5) / 10), row) < 0.4 ? S[2] : S[1];
      }
      if (stone(x, y)) {
        const high = 15;
        let q = 0; while (q <= high && stone(x, y + q)) q++;
        if (q <= high) { // the face that looks south
          if (q === 1) return INK;
          const v = noise(x / 4, y / 7 + 20) - q / 60;
          if (Z.rock) return Z.rock[v > 0.55 ? 2 : v > 0.3 ? 1 : 0];
          return cave ? (v > 0.55 ? "#7a6d78" : v > 0.3 ? "#5f5463" : "#453c4c") : v > 0.55 ? "#b8956f" : v > 0.3 ? "#947459" : "#6d5648";
        }
        const rim = !stone(x, y - 3) || !stone(x - 3, y) || !stone(x + 3, y) || !stone(x, y + high + 3);
        if (cave) return rim ? "#857884" : [[26, 0], [-26, 0], [0, 40], [0, -26]].some(([a, b]) => !stone(x + a, y + b)) ? (n > 0.5 ? "#352c3c" : "#2c2433") : DEEP;
        if (Z.rock) return rim ? Z.rock[4] : n > 0.55 ? Z.rock[3] : speck < 0.05 ? Z.rock[1] : Z.rock[2];
        return rim ? "#ead6ac" : n > 0.62 ? GRASS[1] : n > 0.5 ? "#c9ab7e" : speck < 0.05 ? "#947459" : "#b8956f";
      }
      const wet = rough(x, y);
      if (wet === K.WATER) {
        if (rough(x, y - 4) !== K.WATER) return rough(x, y - 1) !== K.WATER ? (Z.wet || WET.blue)[0] : (Z.wet || WET.blue)[1];
        return (Z.wet || WET.blue)[noise(x / 16, y / 3) > 0.66 ? 2 : n > 0.5 ? 3 : 4];
      }
      const u = Math.floor((x + bend(x, y) * 1.1) / PPU), v = Math.floor((y + bend(y + 300, x) * 1.1) / PPU);
      const g = u >= 0 && v >= 0 && u < L.w && v < L.h ? L.ground[v * L.w + u] : 0;
      if (cave) return speck < 0.03 ? FLOOR[0] : FLOOR[Math.max(0, Math.min(3, Math.floor(n * 4.6 - 0.4)))];
      if (room) { const row = Math.floor(y / 8), k = Math.floor((x + (row % 3) * 21) / 40); return y % 8 === 0 || (x + (row % 3) * 21) % 40 === 0 ? PLANK[0] : PLANK[1 + Math.floor(hash(k, row) * 2.9)]; }
      if (g === G.COBBLE && S === SANDY) { const row = Math.floor(y / 12), xx = x + (row % 2) * 9; return y % 12 === 0 || xx % 18 === 0 ? "#a5834f" : speck < 0.05 ? "#c4a266" : ["#d0b076", "#d9bb83", "#e2c792"][Math.floor(hash(Math.floor(xx / 18), row) * 3)]; }
      if (g === G.COBBLE) { const row = Math.floor(y / 6), xx = x + (row % 2) * 5; return y % 6 === 0 || xx % 10 === 0 ? "#8b8478" : speck < 0.06 ? "#a59e90" : ["#b0a999", "#bdb6a5", "#c9c2b0"][Math.floor(hash(Math.floor(xx / 10), row) * 3)]; }
      if (g === G.WOOD) return x % 7 === 0 ? PLANK[0] : PLANK[1 + Math.floor(hash(Math.floor(x / 7), y >> 5) * 2.9)]; // a bridge
      if (g === G.DIRT) return DIRT[speck < 0.1 ? 0 : noise(x / 7, y / 5) > 0.55 ? 2 : 1];
      const shade = kindAt(L, x, y) === K.TREE ? 1 : 0;
      return (GROUNDS[g] || GROUNDS[0]).C[Math.max(0, Math.min(3, Math.floor(n * 4.8 - 0.4 + (speck < 0.05 ? 1 : 0)) - shade))];
    });
    const cv = p.canvas(), g = cv.getContext("2d");
    if (!cave && !room) for (let k = 0; k < 60; k++) { // small growth
      const x = Math.floor(hash(cx * 91 + k, cy * 57) * CHUNK), y = Math.floor(hash(cx * 13, cy * 71 + k) * CHUNK), q = Math.floor(hash(k, cx + cy * 9) * 8), i = Math.floor((Y + y) / PPU) * L.w + Math.floor((X + x) / PPU);
      if (x < 6 || y < 10 || x > CHUNK - 6 || y > CHUNK - 8 || !inside(L, X + x, Y + y) || L.kind[i] || !(GROUNDS[L.ground[i]] || PLAIN).grow) continue;
      const O = GROUNDS[L.ground[i]];
      const s = q < (O.C === GRASS ? 6 : O.flowers ? 4 : 9) ? Scene.tuft(q, O.grow) : Scene.flower(q);
      g.drawImage(s, x - s.ox, y - s.oy);
    }
    return cv;
  }
  // Draws the ground in view; one new piece at most each frame beyond what is needed right now.
  function ground(g, L, left, top, vw, vh) {
    const x0 = Math.floor(left / CHUNK), y0 = Math.floor(top / CHUNK), x1 = Math.floor((left + vw) / CHUNK), y1 = Math.floor((top + vh) / CHUNK), wide = Math.ceil((L.w * PPU) / CHUNK), high = Math.ceil((L.h * PPU) / CHUNK);
    const real = (x, y) => x >= 0 && y >= 0 && x < wide && y < high;
    g.fillStyle = DEEP; g.fillRect(0, 0, vw, vh);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (real(x, y)) g.drawImage(chunk(L, x, y), x * CHUNK - left, y * CHUNK - top);
    for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) if (real(x, y) && !shelf.has(`${L.id}|${x}|${y}`) && shelf.size < 40) { chunk(L, x, y); return; }
  }

  // ---- things that stand ----
  const stakes = (k) => sprite("stk" + k, 22, 34, (p) => {
    for (const [x, h] of [[-8, 20 + (k % 3)], [-3, 22 - (k % 2)], [2, 20 + ((k + 1) % 3)]]) {
      p.rect(x, 7 - h, 5, h, "#955f34"); p.rect(x, 7 - h, 2, h, "#b57b43"); p.rect(x + 4, 7 - h, 1, h, "#5a3322"); p.rect(x + 1, 5 - h, 3, 2, "#c99257"); p.set(x + 2, 4 - h, "#e6bf7c");
    }
    p.rect(-8, -6, 15, 2, "#6f4427"); p.outline(INK);
  }, 11, 24);
  function house(q) {
    const w = q.w * PPU, d = q.h * PPU, R = ROOF[q.roof], hw = w / 2, tall = 24;
    return sprite(`house${q.w}|${q.h}|${q.roof}|${q.door}`, w + 16, d + 50, (p) => {
      p.each((x, y) => { // the front
        if (y > 0 || y < -tall || Math.abs(x) >= hw - 2) return null;
        const beam = (x + hw) % 24 < 3 || y > -3 || y < -tall + 4;
        return beam ? (y > -3 ? STONE[1] : "#6f4427") : hash(x, y) < 0.07 ? "#d9c496" : "#ead9ae";
      });
      if (q.door) { p.rect(-6, -17, 12, 18, "#5a3322"); p.rect(-5, -16, 10, 17, "#8f5a35"); for (const x of [-2, 2]) p.rect(x, -16, 1, 17, "#6b3f2a"); p.rect(2, -8, 2, 2, "#ffd257"); }
      else { p.rect(-5, -15, 10, 16, "#4a2a20"); p.rect(-4, -14, 8, 15, "#6b3f2a"); }
      for (const x of [-hw + 13, hw - 23]) { p.rect(x, -15, 10, 8, "#4a2a20"); p.rect(x + 1, -14, 8, 6, q.door ? "#ffd98a" : "#5c7392"); p.rect(x + 5, -14, 1, 6, "#4a2a20"); }
      p.each((x, y) => { // the roof: two slopes with a ridge
        const top = -d - 20, low = -tall + 5, ridge = top + (low - top) * 0.36;
        if (y < top || y > low || Math.abs(x) > hw + 4) return null;
        if (Math.abs(y - ridge) < 1.5) return R[3];
        const far = y < ridge, row = Math.floor((y - top) / 5), xx = x + 400 + (row % 2) * 4;
        if (y > low - 2) return R[0];
        if (q.roof === "straw" || q.roof === "leaf") return hash(x, y >> 2) < 0.3 ? R[0] : hash(x, y >> 1) < 0.5 ? R[far ? 2 : 1] : R[far ? 3 : 2];
        return (y - top) % 5 < 1 || xx % 8 < 1 ? R[0] : R[far ? 2 : 1 + (hash(Math.floor(xx / 8), row) < 0.3 ? 1 : 0)];
      });
      if (q.door) { p.rect(hw - 16, -d - 26, 8, 16, STONE[2]); p.rect(hw - 16, -d - 26, 3, 16, STONE[3]); p.rect(hw - 17, -d - 28, 10, 3, STONE[1]); }
      p.outline(INK);
    }, hw + 8, d + 42);
  }
  const lit = Art.lit, HIDES = ["#4a3a2e", "#6b5442", "#8a6e54", "#ab8c6b"];
  const PROPS = {
    barrel: Scene.barrel, crate: Scene.crate, hay: Scene.hay, tent: () => Scene.tent("#a8743f", "#6b3f2a"),
    table: () => sprite("table", 44, 30, (p) => { p.rect(-16, 0, 3, 8, PLANK[0]); p.rect(13, 0, 3, 8, PLANK[0]); p.rect(-18, -8, 36, 10, PLANK[3]); p.rect(-18, 1, 36, 3, PLANK[1]); p.rect(-8, -7, 6, 5, "#c3cad4"); p.rect(5, -9, 3, 6, "#fff6dc"); p.set(6, -10, "#ffd257"); p.outline(INK); }),
    grave: () => sprite("grave", 20, 26, (p) => { p.each((x, y) => (Math.abs(x) < 6 && y < 7 && (y > -6 || Math.hypot(x, y + 6) < 6) ? (x < -3 ? STONE[4] : x > 3 ? STONE[1] : STONE[2]) : null)); p.rect(-1, -8, 2, 8, STONE[0]); p.rect(-3, -6, 6, 2, STONE[0]); p.rect(-5, 5, 4, 2, LEAF[2]); p.outline(INK); }, 10, 17),
    fire: () => sprite("campfire", 28, 20, (p) => { for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; p.disc(Math.cos(a) * 9, Math.sin(a) * 5 + 2, 2.4, lit(STONE.slice(1))); } p.line(-6, 3, 6, -1, "#6f4427", 3); p.line(-6, -1, 6, 3, "#8f5a35", 3); p.outline(INK); }),
    candles: () => sprite("candles", 26, 22, (p) => { for (const [x, y, h] of [[-7, 2, 7], [-2, 4, 5], [3, 1, 10], [7, 4, 4]]) { p.rect(x, y - h, 3, h + 2, "#e6dcc0"); p.rect(x + 2, y - h, 1, h + 2, "#b3a68a"); p.rect(x + 1, y - h - 3, 1, 3, "#ffd257"); } p.outline(INK); }, 13, 15),
    totem: () => sprite("totem", 26, 50, (p) => { p.rect(-3, -28, 6, 34, "#6f4427"); p.rect(-3, -28, 2, 34, "#955f34"); for (const y of [-26, -13]) { p.ellipse(0, y, 7, 5.5, lit(["#8d8068", "#c2b594", "#e6dcc0", "#fffbea"])); p.rect(-4, y - 1, 3, 3, INK); p.rect(2, y - 1, 3, 3, INK); } p.rect(-9, -19, 18, 2, "#8a2a2c"); p.rect(-9, -17, 3, 6, "#b8483a"); p.rect(6, -17, 3, 8, "#b8483a"); p.outline(INK); }, 13, 42),
    cocoon: () => sprite("cocoon", 24, 36, (p) => { p.ellipse(0, -7, 7, 13, (u, v) => ((Math.round(u * 5 + v * 9) % 3 === 0 ? "#a9a59a" : u + v < -0.3 ? "#f3f0e4" : "#d2cec0"))); for (const s of [-1, 1]) p.line(s * 5, 2, s * 10, 7, "#d2cec0", 1); p.outline(INK); }, 12, 26),
    web: () => sprite("web", 60, 46, (p) => { for (let q = 0; q < 8; q++) { const a = (q / 8) * 6.283 + 0.2; p.line(0, 0, Math.cos(a) * 27, Math.sin(a) * 20, "#c9c8bd", 1); } for (const r of [8, 15, 23]) for (let q = 0; q < 8; q++) { const a = (q / 8) * 6.283 + 0.2, b = a + 0.785; p.line(Math.cos(a) * r, Math.sin(a) * r * 0.74, Math.cos(b) * r, Math.sin(b) * r * 0.74, "#dddccf", 1); } }),
    hut: () => sprite("hut", 60, 58, (p) => { p.each((x, y) => { const top = -34, w = ((y - top) / 40) ** 0.7 * 24; return y < top || y > 8 || Math.abs(x) > w ? null : Math.abs(x) < 6 && y > -8 ? "#231b20" : HIDES[Math.max(0, Math.min(3, Math.floor(2.2 - x / 14 + (hash(x >> 1, y >> 2) - 0.5) * 1.7)))]; }); for (const x of [-4, 0, 4]) p.line(0, -30, x * 1.6, -40, "#8f5a35", 2); for (const s of [-1, 1]) p.line(s * 10, 6, s * 14, -4, "#e6dcc0", 2); p.outline(INK); }, 30, 46),
    lantern: () => sprite("lantern", 18, 44, (p) => { p.rect(-1, -24, 3, 30, "#e6dcc6"); p.rect(1, -24, 1, 30, "#9a8d74"); p.rect(-4, -33, 9, 9, "#fff0a8"); p.rect(-2, -31, 5, 5, "#ffffff"); p.rect(-5, -35, 11, 2, "#8c7a34"); p.rect(-5, -24, 11, 2, "#8c7a34"); p.outline(INK); }, 9, 37),
    column: () => sprite("column", 24, 50, (p) => { p.rect(-6, -30, 12, 34, SANDY[2]); p.rect(-6, -30, 3, 34, SANDY[4]); p.rect(3, -30, 3, 34, SANDY[1]); for (const x of [-2, 1]) p.rect(x, -28, 1, 30, SANDY[1]); p.rect(-9, 1, 18, 5, SANDY[3]); p.rect(-9, 5, 18, 2, SANDY[1]); p.rect(-9, -35, 18, 6, SANDY[4]); p.rect(-9, -30, 18, 1, SANDY[1]); p.outline(INK); }, 12, 40),
    idol: () => sprite("idol", 52, 64, (p) => { p.rect(-14, -4, 28, 11, SANDY[1]); p.rect(-14, -4, 28, 3, SANDY[3]); p.ellipse(0, -17, 10, 13, lit(SANDY.slice(1))); p.ellipse(0, -33, 8, 8, lit(SANDY.slice(1))); p.ellipse(0, -28, 4, 4, SANDY[4]); for (const s of [-1, 1]) { for (let j = 0; j < 10; j++) p.disc(s * (7 + j * 1.1 - (j > 6 ? j - 6 : 0)), -37 - j * 1.4, 2.6 - j * 0.18, "#dcb95a"); p.rect(s * 4 - 1, -35, 2, 2, "#ff5a36"); } p.outline(INK); }, 26, 54),
    spike: () => sprite("spike", 30, 46, (p) => { for (const [x, h, w] of [[-6, 20, 5], [6, 15, 4], [0, 34, 7]]) p.each((u, v) => { const k = (v + h) / (h + 5); return k < 0 || k > 1 || Math.abs(u - x) > w * k ? null : BURNT[u - x < -w * k * 0.2 ? 3 : u - x > w * k * 0.4 ? 0 : 2 - (hash(u, v >> 2) < 0.3 ? 1 : 0)]; }); p.rect(-1, -8, 1, 8, "#f0692a"); p.set(0, -10, "#f0692a"); p.outline(INK); }, 15, 38),
    bones: () => sprite("bones", 22, 14, (p) => { p.line(-7, 2, 3, -2, "#e6dcc0", 2); p.line(-5, -3, 5, 3, "#c2b594", 2); p.disc(6, -1, 3, "#e6dcc0"); p.set(5, -1, INK); p.set(7, -1, INK); p.outline(INK); }),
  };
  const box = (key, gold, open) => sprite("chest" + key + open, 28, 28, (p) => {
    const a = gold ? "#a86f3f" : "#8f5a35", b = gold ? "#ffd257" : "#c3cad4";
    p.rect(-9, -3, 18, 10, a); p.rect(-9, 4, 18, 3, "#6b3f2a");
    if (open) { p.rect(-8, -6, 16, 4, "#2b1a18"); p.rect(-9, -14, 18, 8, "#6b3f2a"); p.rect(-9, -14, 18, 2, b); }
    else { p.rect(-9, -9, 18, 6, "#c08a4e"); p.rect(-9, -4, 18, 1, INK); p.rect(-2, -5, 4, 5, b); }
    for (const x of [-7, 5]) p.rect(x, open ? -3 : -9, 2, open ? 10 : 16, b);
    p.outline(INK);
  });
  const THINGS = {
    chest: (t, open) => box("a", true, open), storage: () => box("b", false, false),
    bed: () => sprite("bed", 28, 44, (p) => { p.rect(-10, -12, 20, 32, "#6b3f2a"); p.rect(-8, -9, 16, 26, "#fff6dc"); p.rect(-8, -1, 16, 19, "#b3283a"); p.rect(-8, -1, 16, 3, "#f47a5c"); p.rect(-6, -8, 12, 6, "#ffffff"); p.rect(-10, -16, 20, 5, "#8f5a35"); p.outline(INK); }, 14, 20),
    well: () => sprite("well", 36, 48, (p) => { p.ellipse(0, 2, 13, 8, lit(STONE.slice(1))); p.ellipse(0, -2, 13, 8, STONE[3]); p.ellipse(0, -2, 9, 5, "#27509f"); p.rect(-12, -24, 3, 22, "#8f5a35"); p.rect(9, -24, 3, 22, "#6b3f2a"); p.each((x, y) => (y > -34 && y < -22 && Math.abs(x) < 6 + (y + 34) * 0.9 ? (x < 0 ? "#c04a40" : "#9a2f35") : null)); p.rect(-1, -22, 1, 14, "#e2cc97"); p.outline(INK); }, 18, 36),
    waystone: (t, on) => sprite("waystone" + on, 40, 60, (p) => {
      p.ellipse(0, 3, 15, 7, STONE[1]); p.ellipse(0, 1, 15, 7, lit(STONE.slice(1)));
      p.each((x, y) => { const k = (y + 40) / 40, w = 5 + k * 3 - (y < -36 ? -36 - y : 0); return y < -40 || y > 0 || Math.abs(x) > w ? null : x < -w * 0.4 ? STONE[4] : x > w * 0.45 ? STONE[1] : STONE[2]; });
      const c = on ? "#9adcff" : STONE[0];
      p.rect(-1, -33, 2, 20, c); p.line(-4, -28, 0, -32, c, 2); p.line(4, -28, 0, -32, c, 2); p.rect(-3, -19, 6, 2, c); if (on) for (const x of [-10, 9]) p.rect(x, 0, 3, 2, c);
      p.outline(INK);
    }, 20, 46),
    sign: () => sprite("sign", 28, 32, (p) => { p.rect(-1, -8, 3, 16, "#6f4427"); p.rect(-10, -16, 20, 11, "#b0774a"); p.rect(-10, -16, 20, 2, "#d09a5c"); for (const y of [-12, -9]) p.rect(-7, y, 14, 1, "#5a3322"); p.outline(INK); }, 14, 22),
    elder: () => sprite("elder", 32, 42, (p) => {
      p.each((x, y) => { const k = (y + 6) / 12; return k < 0 || k > 1 || Math.abs(x) > 5 + k * 2.6 ? null : k > 0.85 ? "#e8b84a" : x < -2 ? "#8a63bd" : "#5f3d91"; });
      p.disc(0, -12, 6.6, lit(["#a5603f", "#cf8a5c", "#efb886", "#ffd9ae"])); p.rect(-4, -13, 2, 3, INK); p.rect(2, -13, 2, 3, INK);
      p.each((x, y) => (y > -10 && y < 2 && Math.abs(x) < 5 - (y + 10) * 0.35 ? (x < -1 ? "#ffffff" : "#c4c3cf") : null)); p.ellipse(0, -17, 6.6, 3, "#ecebea");
      p.rect(9, -16, 2, 24, "#8f5a35"); p.disc(10, -17, 2.6, "#9adcff"); p.outline(INK);
    }, 16, 32),
  };
  const mouth = () => sprite("mouth", 56, 40, (p) => { p.each((x, y) => { const r = Math.hypot(x / 1.25, y); return y > 0 || r > 21 ? null : r > 16 ? (hash(Math.floor(Math.atan2(y, x) * 4), 1) < 0.5 ? STONE[2] : STONE[3]) : y > -5 ? "#2d2433" : "#0d0912"; }); p.outline(INK); }, 28, 36);
  const doorway = () => sprite("doorway", 40, 10, (p) => { p.rect(-16, -3, 32, 6, "#b3283a"); p.rect(-16, -3, 32, 1, "#f47a5c"); for (let x = -16; x < 16; x += 3) p.rect(x, 3, 1, 1, "#fff6dc"); });

  // A small picture of an item: for the ground and for the bag.
  const TINT = ["#c9bd9a", "#7fd06a", "#6fb4ff", "#d08aff", "#ffb03a"]; // by quality
  function icon(it) {
    if (it.rune) return sprite(`ir${it.rune}|${it.q}`, 24, 24, (p) => {
      const [k, v] = it.rune, C = k === 3 ? Art.EL[v] : ["#3b3052", "#f6f0dc", "#d8cfe8", "#ffffff"];
      p.each((x, y) => (Math.abs(x) + Math.abs(y) * 0.8 < 10.5 ? (Math.abs(x) + Math.abs(y) * 0.8 > 8.4 ? TINT[it.q] : x + y < -4 ? "#6b6680" : "#4a4560") : null));
      const c = C[1], L = (a, b, d, e) => p.line(a, b, d, e, c, 2);
      if (k === 0) { [() => { p.disc(0, 0, 3.4, c); }, () => { L(3, -4, -3, 0); L(-3, 0, 3, 4); }, () => { p.disc(-3, 0, 2.2, c); p.disc(3, 0, 2.2, c); }, () => { L(-5, 0, 4, 0); L(0, -5, 0, 4); p.disc(0, 0, 1.4, "#4a4560"); }][v - 1](); }
      if (k === 1) { [() => p.disc(0, 0, 4.6, c), () => { L(-4, 0, 4, 0); L(0, -4, 0, 4); }, () => { for (let j = 0; j < 5; j++) { const a = (j / 5) * Math.PI * 2 - Math.PI / 2; L(0, 0, Math.cos(a) * 5, Math.sin(a) * 5); } }, () => { L(0, -5, 0, 5); }][v - 1](); }
      if (k === 2) { let q = null; for (let j = 0; j <= 20; j++) { const t = j / 20, s = -6 + 12 * t, a = [[s, 0], [s, 3 * Math.sin(t * 9)], [t * 5 * Math.cos(t * 11), t * 5 * Math.sin(t * 11)], [s, 3.4 * (Math.abs(((t * 2 + 0.25) % 1) * 4 - 2) - 1)]][v - 1]; if (q) p.line(q[0], q[1], a[0], a[1], c, 1); q = a; } }
      if (k === 3) { p.disc(0, 1, 4, c); p.disc(-1, 0, 1.6, C[2]); p.rect(0, -6, 1, 4, c); }
      p.outline(INK);
    });
    const B = W.GEAR[it.base];
    return sprite(`ig${it.base}|${it.q}`, 24, 24, (p) => {
      const S = ["#5d6379", "#8d95a8", "#c3cad4", "#f3f5f2"], C = ["#1f4a5c", "#2d6a7a", "#418e98", "#74bdb8"], H = ["#4a2f26", "#7a4a2b", "#a86f3f", "#d09a5c"];
      const t = TINT[it.q];
      ({
        sword() { p.line(-6, 6, 7, -7, S[2], 3); p.line(-5, 5, 7, -7, S[3], 1); p.line(-6, 1, -1, 6, t, 2); p.line(-9, 9, -6, 6, H[1], 2); },
        dagger() { p.line(-4, 4, 3, -1, S[2], 3); p.line(3, -1, 5, -8, S[3], 3); p.line(-6, 2, -2, 6, t, 2); p.line(-8, 8, -5, 5, H[1], 2); },
        mace() { p.line(-7, 8, 2, -1, H[2], 2); p.disc(4, -4, 4.6, lit(S)); for (const [x, y] of [[4, -10], [10, -4], [0, -8], [8, 0]]) p.disc(x, y, 1.2, t); },
        pole() { p.line(-9, 9, 9, -9, H[2], 3); p.line(-9, 9, -6, 6, t, 3); p.line(6, -6, 9, -9, t, 3); },
        gloves() { mitt(p, C, t); }, gauntlets() { mitt(p, S, t); },
        amulet() { p.each((x, y) => { const d = Math.hypot(x, y + 3); return d < 7.6 && d > 5.8 ? "#e8b84a" : null; }); p.disc(0, 6, 3.6, t); p.disc(-1, 5, 1.2, "#ffffff"); },
        axe() { p.line(-7, 8, 5, -7, H[2], 2); p.ellipse(6, -1, 4, 5, lit(S)); p.ellipse(-1, -7, 5, 4, lit(S)); p.disc(3, -4, 1.6, t); },
        staff() { p.line(-7, 9, 4, -5, H[2], 2); p.disc(5, -7, 3.4, t); p.disc(4, -8, 1.2, "#ffffff"); },
        helm() { p.each((x, y) => (Math.hypot(x, y) < 8 && y < 5 ? (y > -1 && Math.abs(x) < 5 && Math.abs(x) > 1 ? INK : y > -4 && y < -1 ? t : S[x < -2 ? 3 : x < 3 ? 2 : 1]) : null)); },
        hood() { p.each((x, y) => (Math.hypot(x, y * 0.9) < 8.4 ? (Math.hypot(x, y - 2) < 5 ? INK : Math.hypot(x, y - 2) < 6.2 ? t : C[x < 0 ? 2 : 1]) : null)); },
        mail() { shirt(p, (x, y) => ((x + y) & 1 ? S[2] : S[1]), t); }, robe() { shirt(p, (x) => C[x < -1 ? 2 : 1], t, true); }, jerkin() { shirt(p, (x) => H[x < -1 ? 3 : 2], t); },
        boots() { boot(p, H, t); }, greaves() { boot(p, S, t); },
        ring() { p.each((x, y) => { const d = Math.hypot(x, y - 2); return d < 6.5 && d > 3.6 ? (x < 0 ? "#ffe9a0" : "#e8b84a") : null; }); p.disc(0, -6, 3, t); p.set(-1, -7, "#ffffff"); },
      })[it.base]();
      p.outline(INK);
    });
  }
  function shirt(p, c, t, long) { p.each((x, y) => { const b = Math.abs(x) < 5 + (long ? (y + 7) * 0.2 : 0) && y > -8 && y < (long ? 9 : 7), arm = Math.abs(x) < 9 && y > -8 && y < -1; return (b || arm) && !(Math.abs(x) < 2.5 && y < -5) ? (y === 2 || (Math.abs(x) < 3.5 && y < -4) ? t : c(x, y)) : null; }); }
  function mitt(p, C, t) { p.each((x, y) => (Math.abs(x) < 5.5 && y > -3 && y < 9 ? C[x < -2 ? 3 : x > 2 ? 1 : 2] : null)); for (const [x, h] of [[-5, 5], [-2, 7], [1, 7], [4, 5]]) p.rect(x, -3 - h, 2, h, C[2]); p.rect(-9, -1, 4, 3, C[3]); p.rect(-9, -4, 2, 4, C[2]); p.rect(-6, 5, 12, 2, t); }
  function boot(p, C, t) { for (const s of [-5, 3]) { p.rect(s - 1, -7, 5, 12, C[2]); p.rect(s - 1, -7, 2, 12, C[3]); p.rect(s - 1, 4, 7, 4, C[1]); p.rect(s - 1, -7, 5, 2, t); } }

  // Collects what stands in view; every entry is drawn from the back to the front.
  function standing(a, list, put, view, frame, calm) {
    const L = a.map, h = a.s.players[0], [x0, y0, x1, y1] = view;
    const see = (x, y, show) => list.push({ y, show: () => show(x, y) });
    for (let y = Math.max(0, y0 - 1); y < Math.min(L.h, y1 + 4); y++) for (let x = Math.max(0, x0 - 2); x < Math.min(L.w, x1 + 2); x++) {
      const k = L.kind[y * L.w + x];
      if (k === K.TREE) {
        const deep = [1, -1].every((d) => (L.kind[y * L.w + x + d] || 1) === K.TREE && (L.kind[(y + d) * L.w + x] === K.TREE || y + d < 0 || y + d >= L.h));
        if (deep && (x + y) % 2) continue;
        const s = hash(x, y), r = (deep ? 15 : 11) + Math.floor(s * 4), dx = (hash(y, x) - 0.5) * 0.4;
        see(x + 0.5 + dx, y + 0.75, (u, v) => { const hide = Math.abs(u - h.x) < 1.1 && h.y < v && h.y > v - 2.1; const Z = lookAt(L, y * L.w + x), seed = 1 + Math.floor(s * 5.9); put(s > 0.9 && !deep ? Scene.rock(1 + (x % 4), 9, Z.rock) : Z.tree ? plant(Z.tree, seed, r) : Scene.tree(seed, r), u, v, hide ? 0.45 : 1); });
      } else if (k === K.FENCE) see(x + 0.5, y + 0.55, (u, v) => put(stakes((x * 3 + y) % 4), u, v, 1));
    }
    const near = (q, m) => q.x > x0 - m && q.x < x1 + m && q.y > y0 - m && q.y < y1 + m;
    for (const q of L.houses) if (q.x < x1 + 2 && q.x + q.w > x0 - 2 && q.y < y1 + 5 && q.y + q.h > y0 - 1) see(q.x + q.w / 2, q.y + q.h, (u, v) => { const hide = h.x > q.x && h.x < q.x + q.w && h.y < q.y + 0.2 && h.y > q.y - 2; put(house(q), u, v, hide ? 0.55 : 1); });
    for (const q of L.props) if (near(q, 4)) {
      see(q.x, q.type === "bones" || q.type === "web" ? q.y - 9 : q.y + 0.2, (u) => put(PROPS[q.type](), u, q.y, 1));
      if (q.type === "fire") see(q.x, q.y + 0.3, (u) => put(Art.flame(calm ? 0 : (frame >> 3) % 4), u, q.y, 1));
    }
    for (const t of L.things) if (near(t, 3)) see(t.x, t.y + 0.2, (u) => put(THINGS[t.type](t, !!(t.type === "waystone" ? a.H.ways : a.H.opened)[t.id]), u, t.y, 1));
    if (L.mouth) see(L.mouth.x, L.mouth.y - 0.4, (u) => put(mouth(), u, L.mouth.y, 1));
    if (L.id === "home") see(6, 0, () => put(doorway(), 6, 8.4, 1));
    if (L.dark) for (const q of L.portals) see(q.x, 0, () => put(sprite("daylight", 48, 20, (p) => p.each((x, y) => (Math.abs(x) + Math.abs(y) * 2 < 24 && (x + y) & 1 ? "#fff6c9" : null))), q.x, q.y, 0.7));
    for (const q of a.drops) see(q.x, q.y, (u, v) => { const up = calm ? 0 : Math.round(Math.sin(frame * 0.08 + q.x) * 2); put(Art.shadow(6, 3), u, v + 0.4, 0.3); put(Art.ring(11, TINT[q.item.q]), u, v, 0.5 + 0.3 * Math.sin(frame * 0.1)); put(icon(q.item), u, v - 0.25 - up / PPU, 1); });
  }

  Spell.WorldArt = { ground, standing, icon, TINT };
})();
