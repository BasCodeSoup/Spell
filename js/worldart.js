// What the adventure's world looks like: the ground, painted in pieces as you come near them,
// and everything that stands on it. Same kit and colours as the arenas.
(function () {
  const Spell = window.Spell, { PPU, Pix, sprite, hash, noise } = Spell.Pixels, Scene = Spell.Scene, W = Spell.World;
  const { INK, STONE, LEAF, GRASS, DIRT } = Scene, K = W.KIND, G = W.GROUND, Art = Spell.Art;
  const CHUNK = 192; // pixels, 12 units
  const FLOOR = ["#4b4350", "#544b58", "#5e5562", "#6a606c"], DEEP = "#15101c";
  const ROOF = { red: ["#6e1f2c", "#9a2f35", "#c04a40", "#df7455"], blue: ["#22386e", "#305597", "#4577bd", "#76a5dc"], straw: ["#7d5a22", "#a87a2a", "#cfa03c", "#eac65c"], slate: ["#3a3f4c", "#525a69", "#6b7484", "#8f98a4"], leaf: ["#2c4a32", "#47693f", "#648a4e", "#93b268"] };
  const PLANK = ["#6f4427", "#8a5830", "#9c6539", "#b0774a"];

  // How each zone looks: its trees, its rock, its walls and what fills its hollows.
  const SANDY = ["#7a5f3c", "#a5834f", "#c4a266", "#dcbf85", "#ecd7a6"], MESA = ["#6a4632", "#8c6042", "#a97a53", "#c29465", "#dcb685"], CRAG = ["#514a47", "#6d645d", "#8a8075", "#a39a8b", "#bfb6a3"], RUST = ["#3e2428", "#5f3632", "#784740", "#925b4c", "#b88468"], BURNT = ["#241c26", "#382d38", "#4d3f4b", "#665562", "#837080"], COLD = ["#474a50", "#63686c", "#80867f", "#9fa495", "#bdc0ad"];
  const PINE = ["#1b3330", "#28483a", "#376048", "#517d55", "#7a9f68"], GOLDS = ["#6b5420", "#957a2c", "#bb9d3e", "#d9c05c", "#f0e08e"], BOG = ["#28331f", "#3d4a28", "#566434", "#737f45", "#98a05f"];
  const WET = { blue: ["#5a4a34", "#2f5196", "#7fb6ee", "#4a7fd0", "#3f70c0"], bog: ["#3a3524", "#2f3f36", "#7f9270", "#4a5f4a", "#405341"], lava: ["#2a1a20", "#8c2f1c", "#ffd257", "#f0692a", "#c8451f"] };
  const LOOK = {
    heart: { rock: CRAG, top: ["#6f8a48", "#7d9852"] }, fields: { tree: "dead", rock: RUST, stone: ["#3b2925", "#594038", "#755750", "#8e6d60", "#ad8b76"] },
    moor: { dirt: ["#6f6350", "#7f725c", "#8d8068"], tree: "bare", rock: COLD, stone: STONE, top: ["#737a64", "#7f866d"] }, spider: { dirt: ["#5a4a38", "#685642", "#76634c"], tree: "pine", rock: COLD, top: ["#46553a", "#516141"] }, swamp: { dirt: ["#4c4231", "#594d38", "#665842"], tree: "bog", wet: WET.bog, rock: CRAG, top: ["#5b5d3a", "#676942"] }, elf: { dirt: ["#8a7350", "#9a825c", "#a99069"], tree: "gold", rock: CRAG, top: ["#94994c", "#a2a656"], stone: ["#77746a", "#a5a294", "#c9c6b6", "#dedccd", "#efeee2"] },
    desert: { tree: "cactus", rock: MESA, stone: SANDY }, ash: { dirt: ["#4a3c3c", "#574745", "#64524e"], tree: "burnt", rock: BURNT, wet: WET.lava },
  };
  Object.assign(LOOK, { // the open country, and the domains that came later
    wolfswood: { dirt: LOOK.spider.dirt, tree: "pine", rock: CRAG, top: ["#46553a", "#516141"] }, shore: { rock: COLD, top: ["#6f8a48", "#7d9852"] }, downs: { rock: RUST, top: ["#94994c", "#a2a656"] }, march: LOOK.heart, dale: { rock: COLD, top: ["#6f8a48", "#7d9852"] }, meadows: LOOK.heart, lakes: LOOK.heart,
    fells: { dirt: LOOK.moor.dirt, tree: "pine", rock: COLD, top: LOOK.moor.top }, pines: { dirt: LOOK.spider.dirt, tree: "pine", rock: CRAG, top: ["#46553a", "#516141"] }, ironmoor: { dirt: LOOK.moor.dirt, tree: "bare", rock: COLD, top: LOOK.moor.top }, amber: { rock: MESA, top: ["#94994c", "#a2a656"] },
    thornwild: { dirt: LOOK.swamp.dirt, tree: "bog", rock: CRAG, top: ["#46553a", "#516141"] }, cinder: { tree: "dead", rock: RUST }, crow: { dirt: LOOK.spider.dirt, tree: "pine", rock: CRAG, top: ["#46553a", "#516141"] },
    dwarf: { dirt: LOOK.moor.dirt, tree: "pine", rock: COLD, top: LOOK.moor.top, stone: ["#33363f", "#4a4f5b", "#656c7a", "#7f8794", "#a4abb4"], wet: WET.blue },
  });
  const PLAIN = {}, lookAt = (L, i) => (L.look ? LOOK[L.look] : L.zone && LOOK[L.zones[L.zone[i]].id]) || PLAIN;
  // Dark to light, and how the small growth on it is coloured (none where nothing grows).
  const GROUNDS = {
    [G.GRASS]: { C: GRASS, grow: ["#567f35", "#b4d46c"] }, [G.SAND]: { C: ["#c4a066", "#d2b079", "#dcbd88", "#e6cb9a"] }, [G.MUD]: { C: ["#4e5033", "#5b5d3a", "#676942", "#76774c"], grow: ["#3d4a28", "#98a05f"] },
    [G.RED]: { C: ["#ab7a58", "#b98860", "#c5956a", "#d0a378"] }, [G.CAVE]: { C: ["#4a3a38", "#544340", "#5f4d48", "#6d5a52"] },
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
  const clampTile = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  const inside = (L, x, y) => x >= 0 && y >= 0 && x < L.w * PPU && y < L.h * PPU;
  const kindAt = (L, x, y) => (inside(L, x, y) ? L.kind[Math.floor(y / PPU) * L.w + Math.floor(x / PPU)] : -1);
  function paint(L, cx, cy) {
    const p = new Pix(CHUNK, CHUNK, 0, 0), X = cx * CHUNK, Y = cy * CHUNK, cave = L.dark, room = L.id === "home";
    const bend = (x, y) => (noise(x / 5 + 70, y / 5) - 0.5) * 9;
    // Ragged edges for rock and water, worked out once for this piece and a margin around it.
    const M = 44, side = CHUNK + M * 2, mask = new Int8Array(side * side);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const x = X + i - M, y = Y + j - M; mask[j * side + i] = kindAt(L, x + bend(x, y), y + bend(y + 300, x)); }
    // how many steps of a mountain a spot is up, and whether the water in it glows
    const step = (x, y) => { const k = rough(x, y); return k === K.ROCK ? 1 : k === K.PEAK ? 2 : k === K.CROWN ? 3 : 0; };
    const glow = (L.lava || []).filter(([a, b, c, d]) => c * PPU > X && a * PPU < X + CHUNK && d * PPU > Y && b * PPU < Y + CHUNK);
    const rough = (x, y) => mask[(y - Y + M) * side + x - X + M];
    const stone = (x, y) => { const k = rough(x, y); return k === K.ROCK || (cave && k === -1); };
    const built = (x, y) => { const k = kindAt(L, x, y); return k === K.WALL || k === K.RUIN; };
    p.each((i, j) => {
      const x = X + i, y = Y + j;
      if (!inside(L, x, y)) return DEEP;
      const zx = clampTile((x + bend(x + 90, y) * 5 + (hash(x, y + 7) - 0.5) * 14) / PPU, L.w), zy = clampTile((y + bend(y + 40, x) * 5 + (hash(x + 7, y) - 0.5) * 14) / PPU, L.h); // one land runs over into the next
      const Z = L.zone || L.look ? lookAt(L, zy * L.w + zx) : PLAIN, S = Z.stone || STONE;
      const n = noise(x / 34 + 50, y / 34) * 0.7 + noise(x / 9, y / 9 + 80) * 0.3, speck = hash(x, y);
      if (built(x, y)) {
        const wall = kindAt(L, x, y) === K.WALL, high = room || wall ? 22 : 11;
        let q = 0; while (q <= high && built(x, y + q)) q++;
        if (q > high && wall && !room) { // the walk on top of a town wall, with teeth on its outer edge
          const rim = !built(x, y - 3) || !built(x - 3, y) || !built(x + 3, y);
          return rim ? ((x + y) % 12 < 7 ? S[4] : S[1]) : speck < 0.08 ? S[2] : S[3];
        }
        if (q > high) return room ? "#3a2620" : !built(x, y - 2) || !built(x - 2, y) ? S[4] : noise(x / 5, y / 5) > 0.66 && S === STONE ? LEAF[3] : S[3];
        if (q === 1) return INK;
        if (wall && !room && !built(x, y - 5)) return !built(x, y - 1) || x % 12 < 7 ? S[4] : S[2]; // the top edge
        if (room) return q > high - 3 || x % 48 < 4 ? PLANK[0] : q < 6 ? PLANK[1] : speck < 0.08 ? "#cdb588" : "#dcc79a";
        const row = y >> 2; return y % 4 === 0 || (x + (row % 2) * 5) % 10 === 0 ? S[0] : hash(Math.floor((x + (row % 2) * 5) / 10), row) < 0.4 ? S[2] : S[1];
      }
      if (!cave && step(x, y)) { // a mountain: every step has a face to the south and a flat top
        const h = step(x, y), high = h === 1 ? 17 : 14, R = Z.rock || CRAG;
        let q = 0; while (q <= high && step(x, y + q) >= h) q++;
        if (q <= high) {
          if (q === 1) return h === 1 ? INK : R[0];
          const crack = noise(x / 3.2, y / 13 + 20) * 0.65 + noise(x / 9 + 5, y / 5) * 0.35 - q / 80;
          return q > high - 1 ? R[4] : R[crack > 0.62 ? 3 : crack > 0.42 ? 2 : crack > 0.24 ? 1 : 0];
        }
        if (step(x, y - 2) < h || step(x - 2, y) < h || step(x + 2, y) < h) return R[h > 1 ? 4 : 3];
        const near = step(x, y - 7) > h || step(x - 5, y) > h || step(x + 5, y) > h; // the foot of the next step lies in shade
        if (h === 1 && Z.top && n > 0.44) return Z.top[near || speck < 0.12 ? 0 : 1];
        if (h === 3 && Z.rock === COLD && n > 0.5) return speck < 0.06 ? "#c9d0d2" : "#dfe4e2"; // snow in the north
        return R[near ? 1 : n > 0.62 ? 3 : speck < 0.05 || noise(x / 5, y / 3) > 0.78 ? 1 : 2];
      }
      if (stone(x, y)) {
        const high = 15;
        let q = 0; while (q <= high && stone(x, y + q)) q++;
        if (q <= high) { // the face that looks south
          if (q === 1) return INK;
          const v = noise(x / 4, y / 7 + 20) - q / 60;
          return v > 0.55 ? "#7a6d78" : v > 0.3 ? "#5f5463" : "#453c4c";
        }
        const rim = !stone(x, y - 3) || !stone(x - 3, y) || !stone(x + 3, y) || !stone(x, y + high + 3);
        return rim ? "#857884" : [[26, 0], [-26, 0], [0, 40], [0, -26]].some(([a, b]) => !stone(x + a, y + b)) ? (n > 0.5 ? "#352c3c" : "#2c2433") : DEEP;
      }
      const wet = rough(x, y);
      if (wet === K.WATER) {
        const B = glow.some(([a, b, c, d]) => x >= a * PPU && y >= b * PPU && x < c * PPU && y < d * PPU) ? WET.lava : Z.wet || WET.blue;
        if (rough(x, y - 4) !== K.WATER) return rough(x, y - 1) !== K.WATER ? B[0] : B[1];
        return B[noise(x / 16, y / 3) > 0.66 ? 2 : n > 0.5 ? 3 : 4];
      }
      const u = Math.floor((x + bend(x, y) * 1.1) / PPU), v = Math.floor((y + bend(y + 300, x) * 1.1) / PPU);
      const g = u >= 0 && v >= 0 && u < L.w && v < L.h ? L.ground[v * L.w + u] : 0;
      if (cave && g === G.CAVE) return speck < 0.03 ? FLOOR[0] : FLOOR[Math.max(0, Math.min(3, Math.floor(n * 4.6 - 0.4)))];
      if (room) { const row = Math.floor(y / 8), k = Math.floor((x + (row % 3) * 21) / 40); return y % 8 === 0 || (x + (row % 3) * 21) % 40 === 0 ? PLANK[0] : PLANK[1 + Math.floor(hash(k, row) * 2.9)]; }
      if (g === G.COBBLE && S !== STONE && S !== SANDY) { const row = Math.floor(y / 8), xx = x + (row % 2) * 7, k = hash(Math.floor(xx / 14), row); return y % 8 === 0 || xx % 14 === 0 ? S[1] : speck < 0.05 ? S[1] : k < 0.3 ? S[2] : k < 0.9 ? S[3] : S[4]; }
      if (g === G.COBBLE && S === SANDY) { const row = Math.floor(y / 12), xx = x + (row % 2) * 9; return y % 12 === 0 || xx % 18 === 0 ? "#84683f" : speck < 0.05 ? "#a08250" : ["#ad8d58", "#b5955f", "#be9e68"][Math.floor(hash(Math.floor(xx / 18), row) * 3)]; }
      if (g === G.COBBLE) { const row = Math.floor(y / 6), xx = x + (row % 2) * 5; return y % 6 === 0 || xx % 10 === 0 ? "#8b8478" : speck < 0.06 ? "#a59e90" : ["#b0a999", "#bdb6a5", "#c9c2b0"][Math.floor(hash(Math.floor(xx / 10), row) * 3)]; }
      if (g === G.STAIRS) { const T = Z.rock || S, k = y % 8; return k === 0 ? T[0] : k < 3 ? T[4] : speck < 0.06 ? T[1] : T[k < 6 ? 3 : 2]; }
      if (g === G.FURROW || g === G.GREENS) { // ploughed rows, and cabbages on them
        const row = y % 8, a = (x % 12) - 6, b = row - 3, d = Math.hypot(a, b * 1.3);
        if (g === G.GREENS && d < 4.6 && hash(Math.floor(x / 12), y >> 3) > 0.12) return d > 3.6 ? "#3f5c2c" : a + b < -1 ? "#a3bf68" : d < 1.6 ? "#c1d488" : "#7c9f4c";
        return row === 0 ? "#4f3423" : row < 3 ? "#6b4830" : speck < 0.1 ? "#8d6643" : "#7c5638";
      }
      if (g === G.WHEAT) { const k = hash(x, y >> 2), lean = (x + (noise(x / 20, y / 14) * 9 | 0)) % 4; return y % 9 === 0 && k < 0.6 ? "#8a6a2c" : lean === 0 ? "#a07d35" : k < 0.2 ? "#ecd587" : k < 0.55 ? "#d8b95c" : "#c4a148"; }
      if (g === G.WOOD) return x % 7 === 0 ? PLANK[0] : PLANK[1 + Math.floor(hash(Math.floor(x / 7), y >> 5) * 2.9)]; // a bridge
      if (g === G.DIRT) return (Z.dirt || DIRT)[speck < 0.1 ? 0 : noise(x / 7, y / 5) > 0.55 ? 2 : 1];
      if (g === G.SAND) { const w = Math.sin(y / 2.6 + noise(x / 26, y / 40) * 16 + x / 30); if (w > 0.9 && n > 0.42) return "#ccad7a"; if (w < -0.93 && n > 0.42) return "#e2c998"; } // ripples of the wind
      const shade = (kindAt(L, x, y) === K.TREE ? 1 : 0) + (step(x, y - 5) || step(x - 4, y - 2) ? 2 : 0); // at the foot of a cliff it is dark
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
    return sprite(`house${q.w}|${q.h}|${q.roof}|${q.door}|${q.sort}`, w + 16, d + 50 + (q.sort === "tower" ? 40 : 0), (p) => {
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
      if (q.sort === "barn") { p.rect(-13, -20, 26, 21, "#5a3322"); for (const x of [-12, 1]) { p.rect(x, -19, 11, 20, "#8a4a35"); p.line(x, -19, x + 10, 0, "#c9b48c", 1); p.line(x + 10, -19, x, 0, "#c9b48c", 1); } }
      if (q.sort === "inn") { p.rect(12, -24, 2, 10, "#4a2a20"); p.rect(10, -16, 13, 9, "#c99a4a"); p.rect(10, -16, 13, 1, "#f0d58a"); p.ellipse(16, -11, 4, 2, "#6b3f2a"); p.rect(-hw + 10, -d - 24, 8, 14, STONE[2]); }
      if (q.sort === "smith") { p.rect(hw - 20, -d - 28, 12, 20, STONE[1]); p.rect(hw - 20, -d - 28, 4, 20, STONE[2]); p.rect(hw - 21, -d - 30, 14, 3, STONE[0]); p.rect(-hw + 12, -14, 12, 13, "#2b1a18"); p.rect(-hw + 14, -7, 8, 6, "#f0692a"); p.rect(-hw + 16, -5, 4, 4, "#ffd257"); }
      if (q.sort === "tower") {
        const top = -d - 22; p.rect(-13, top - 6, 26, 34, STONE[2]); p.rect(-13, top - 6, 6, 34, STONE[3]); p.rect(8, top - 6, 5, 34, STONE[1]); p.rect(-4, top + 2, 8, 13, "#2b2233"); p.rect(-3, top + 6, 6, 5, "#d9a94a");
        p.each((x, y) => { const k = y - (top - 34); return k < 0 || k > 28 || Math.abs(x) > 2 + k * 0.5 ? null : R[k % 6 === 0 ? 0 : x < -k * 0.1 ? 3 : x > k * 0.2 ? 1 : 2]; }); p.rect(-1, top - 44, 2, 11, "#d9c27a"); p.rect(-4, top - 41, 8, 2, "#d9c27a");
      }
      p.outline(INK);
    }, hw + 8, d + 42 + (q.sort === "tower" ? 40 : 0));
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
  // ---- what stands in the landscape ---- (each gets the look of its zone and a number from 1 to 4)
  const BARK = ["#3d2a20", "#5e402b", "#7f5a3a", "#a27a50"], BONE = ["#8d8068", "#b5a88a", "#d6cbab", "#efe7cc"], IRON = ["#2e2c35", "#4b4a57", "#6f7080", "#9a9caa"], PALE = ["#8f8c80", "#b6b3a4", "#d5d2c3", "#ecebdf"];
  const FLAT = new Set(["bones", "web", "mushrooms", "furs"]);
  // How wide and how tall the big ones are: you see through them when you stand behind them.
  const HIGH = { tentbig: [1.8, 2.4], delve: [1.6, 2.4], tower: [1.2, 4.5], windmill: [2, 5.5], treehouse: [2.4, 5.5], greattree: [3.6, 7.5], stilts: [1.8, 3], hut: [1.8, 2.8], barrow: [2.6, 2.6], crypt: [1.7, 2.6], throne: [1.4, 2.6], orcgate: [2, 4], idol: [1.2, 3], ribs: [2.4, 2.4], furnace: [1.2, 3] };
  const post = (p, x, y, w, h, C) => { p.rect(x, y - h, w, h, C[1]); p.rect(x, y - h, Math.max(1, w >> 2), h, C[2]); p.rect(x + w - 1, y - h, 1, h, C[0]); };
  const skull = (p, x, y, r) => { p.ellipse(x, y, r, r * 0.9, lit(BONE)); p.rect(x - r + 1, y, 2, 2, INK); p.rect(x + r - 3, y, 2, 2, INK); };
  const rail = (e, s, w, n) => sprite(`rail${+e}${+s}${+w}${+n}`, 20, 34, (p) => {
    if (e || w) for (const y of [-6, -1]) { p.rect(w ? -8 : 0, y, (w ? 8 : 0) + (e ? 8 : 0), 2, BARK[3]); p.rect(w ? -8 : 0, y + 2, (w ? 8 : 0) + (e ? 8 : 0), 1, BARK[1]); }
    if (n) p.rect(-1, -12, 2, 8, BARK[2]); if (s) p.rect(-1, 0, 2, 12, BARK[2]);
    if (!(e && w) || !((e + w) & 1)) post(p, -2, 5, 4, 14, BARK);
    p.outline(INK);
  }, 10, 18);
  const FOLK = [["#7c8fa8", "#efe4cc"], ["#efe4cc", "#b06a4a"], ["#8a5a62", "#e6d6b2"], ["#5a4a42", "#8f5a35"], ["#6f7686", "#9b3a35"], ["#8a7a42", "#c9a45a"], ["#d8d0bc", "#6f8a6a"]];
  const folk = (k) => sprite("folk" + k, 30, 42, (p) => {
    const [coat, front] = FOLK[k] || FOLK[0], guard = k === 4;
    p.rect(-4, 3, 3, 5, "#3f2f28"); p.rect(1, 3, 3, 5, "#3f2f28");
    p.each((x, y) => (y > -8 && y < 5 && Math.abs(x) < 5.5 + (y + 8) * 0.09 ? (Math.abs(x) < 2.6 && y > -5 ? front : x < -2 ? coat : x > 3 ? "#4a4048" : coat) : null)); p.rect(-6, -2, 12, 1, "#4a3428");
    p.disc(0, -13, 6, lit(["#a5603f", "#cf8a5c", "#e6ae7e", "#f7cfa2"])); p.rect(-3, -13, 1, 2, INK); p.rect(2, -13, 1, 2, INK);
    if (guard) { p.each((x, y) => (Math.hypot(x, y + 14) < 7 && y < -13 ? lit(IRON)(x / 7, (y + 14) / 7) : null)); p.rect(8, -27, 2, 35, BARK[2]); p.rect(7, -32, 4, 6, IRON[3]); }
    else if (k === 5 || k === 6) { p.ellipse(0, -17, 9, 2.6, "#d8b95c"); p.ellipse(0, -19, 5, 3, "#c4a148"); }
    else p.each((x, y) => (Math.hypot(x, y + 14) < 6.8 && y < -15 + Math.abs(x) * 0.5 ? (k === 1 ? "#f2eee2" : k === 2 ? "#8a4a2c" : "#4a3428") : null));
    p.outline(INK);
  }, 15, 33);
  const leaves = (p, x, y, r, seed, C) => Scene.crown(p, x, y, r, seed, null, C);
  const stall = (a) => sprite("stall" + a, 44, 44, (p) => { for (const x of [-16, 13]) post(p, x, 7, 3, 28, BARK); p.rect(-17, -5, 34, 11, BARK[2]); p.rect(-17, -5, 34, 2, BARK[3]); for (let k = 0; k < 9; k++) p.disc(-13 + k * 3.3, -6, 1.8, ["#b8483a", "#c9a03c", "#7c9f4c"][k % 3]); p.each((x, y) => (y > -31 && y < -18 - Math.abs(((x + 40) % 8) - 4) * 0.4 && Math.abs(x) < 19 ? ((x + 40) % 16 < 8 ? a : "#e6dcc0") : null)); p.outline(INK); }, 22, 34);
  Object.assign(PROPS, {
    rock: (Z, k) => Scene.rock(k, 8 + k, Z.rock || CRAG),
    stall: () => stall("#9a3a35"), stall2: () => stall("#46688a"),
    menhir: (Z, k) => sprite(`menhir${k}|${(Z.stone || STONE)[2]}`, 24, 44, (p) => { const S = Z.stone || STONE, h = 22 + k * 3; p.each((x, y) => { const t = (y + h) / (h + 6), w = 4 + t * 3.5 + Math.sin(k + y * 0.3) * 0.6, u = x - (1 - t) * (k - 2.5) * 1.6; return t < 0 || t > 1 || Math.abs(u) > w - (t < 0.1 ? 2 : 0) ? null : t > 0.86 && hash(x, y) < 0.6 ? LEAF[1] : S[u < -w * 0.45 ? 4 : u > w * 0.4 ? 1 : hash(x >> 1, y >> 2) < 0.2 ? 2 : 3]; }); p.outline(INK); }, 12, 36),
    altar: () => sprite("altar", 40, 30, (p) => { p.rect(-15, -6, 30, 12, STONE[1]); p.rect(-15, -6, 8, 12, STONE[2]); p.rect(-17, -10, 34, 5, STONE[4]); p.rect(-17, -6, 34, 1, STONE[1]); for (const x of [-12, 11]) { p.rect(x, -16, 3, 6, "#e6dcc0"); p.rect(x + 1, -19, 1, 3, "#ffd257"); } p.ellipse(0, -9, 6, 2, "#7a2f2a"); p.outline(INK); }, 20, 22),
    coffin: () => sprite("coffin", 26, 38, (p) => { p.each((x, y) => { const w = y < -8 ? 6 + (y + 20) * 0.25 : 9 - (y + 8) * 0.2; return y < -20 || y > 9 || Math.abs(x) > w ? null : y > 5 ? STONE[0] : Math.abs(x) > w - 2 ? STONE[4] : STONE[x < 0 ? 3 : 2]; }); p.rect(-1, -15, 2, 14, STONE[1]); p.rect(-4, -11, 8, 2, STONE[1]); p.outline(INK); }, 13, 26),
    reeds: (Z, k) => sprite("reeds" + k, 28, 30, (p) => { for (let j = 0; j < 9; j++) { const x = -10 + j * 2.5, h = 10 + hash(j, k) * 11, b = (hash(k, j) - 0.5) * 5; p.line(x, 5, x + b, 5 - h, BOG[1 + (j % 3)], 1); if (j % 3 === 0) p.rect(Math.round(x + b) - 1, Math.round(5 - h) - 3, 2, 5, "#7a5230"); } p.outline(INK); }, 14, 24),
    skulls: (Z, k) => sprite("skulls" + k, 28, 24, (p) => { skull(p, -5, 2, 4); skull(p, 4, 3, 4); if (k > 1) skull(p, 0, -4, 4); if (k > 3) { post(p, 7, 5, 2, 18, BARK); skull(p, 8, -13, 3.4); } p.outline(INK); }, 14, 18),
    banner: (Z) => sprite("banner", 24, 56, (p) => { post(p, -1, 6, 3, 46, BARK); p.rect(-9, -38, 19, 2, BARK[2]); p.each((x, y) => (y > -36 && y < -10 - Math.abs(x) * 0.7 && Math.abs(x) < 8 ? (x < -3 ? "#a33a30" : x > 4 ? "#6b2222" : "#8a2c28") : null)); skull(p, 0, -26, 4); p.outline(INK); }, 12, 48),
    tower: () => sprite("tower", 48, 90, (p) => { for (const x of [-15, 11]) post(p, x, 7, 5, 58, BARK); p.line(-13, 5, 13, -22, BARK[1], 3); p.line(13, 5, -13, -22, BARK[2], 3); p.rect(-19, -46, 38, 14, BARK[1]); for (let x = -19; x < 19; x += 5) { p.rect(x, -48, 4, 16, BARK[2]); p.rect(x, -48, 1, 16, BARK[3]); p.rect(x + 1, -50, 2, 2, BARK[3]); } for (const x of [-15, 12]) post(p, x, -46, 3, 16, BARK); p.each((x, y) => { const k = (y + 78) / 18; return k < 0 || k > 1 || Math.abs(x) > 3 + k * 18 ? null : HIDES[Math.max(0, Math.min(3, Math.floor(2.4 - x / 12 + (hash(x >> 1, y >> 2) - 0.5) * 1.6)))]; }); p.outline(INK); }, 24, 80),
    orcgate: () => sprite("orcgate", 88, 74, (p) => { for (const s of [-1, 1]) { const x = s * 32; p.rect(x - 6, -48, 12, 55, BARK[1]); p.rect(x - 6, -48, 4, 55, BARK[2]); p.rect(x + 4, -48, 2, 55, BARK[0]); for (const y of [-38, -20, -4]) p.rect(x - 7, y, 14, 3, IRON[1]); for (let j = 0; j < 14; j++) p.rect(x - 3 + (j >> 2) * -s, -49 - j, Math.max(1, 6 - (j >> 1)), 1, BONE[2]); } p.rect(-34, -46, 68, 8, BARK[1]); p.rect(-34, -46, 68, 2, BARK[3]); p.rect(-34, -39, 68, 1, BARK[0]); for (let x = -26; x < 26; x += 6) p.each((u, v) => (v > -39 && v < -32 && Math.abs(u - x) < (-32 - v) * 0.35 ? IRON[2] : null)); skull(p, 0, -47, 8); for (const s of [-1, 1]) for (let j = 0; j < 9; j++) p.disc(s * (8 + j), -50 - j * 0.9, 2 - j * 0.12, BONE[2]); p.outline(INK); }, 44, 66),
    hole: (Z) => sprite("hole" + (Z.rock || CRAG)[2], 44, 34, (p) => { const R = Z.rock || CRAG; p.each((x, y) => { const d = Math.hypot(x / 1.1, y); return y > 0 || d > 17 ? null : d > 13 ? R[hash(Math.floor(Math.atan2(y, x) * 4), 2) < 0.5 ? 3 : 1] : y > -4 ? "#2d2026" : "#0f0a10"; }); post(p, -14, 2, 4, 17, BARK); post(p, 10, 2, 4, 17, BARK); p.rect(-16, -18, 32, 4, BARK[2]); p.rect(-16, -15, 32, 1, BARK[0]); p.outline(INK); }, 22, 28),
    rack: () => sprite("rack", 34, 34, (p) => { post(p, -13, 6, 3, 18, BARK); post(p, 10, 6, 3, 18, BARK); p.rect(-14, -9, 28, 3, BARK[2]); for (const [x, k] of [[-8, 0], [-2, 1], [4, 0], [8, 2]]) { p.rect(x, -18, 2, 22, k === 1 ? BARK[3] : IRON[3]); if (k === 1) p.ellipse(x + 1, -17, 5, 3, lit(IRON)); else p.rect(x - 2, -4, 6, 2, IRON[1]); } p.outline(INK); }, 17, 25),
    cage: () => sprite("cage", 34, 40, (p) => { p.rect(-13, 2, 26, 5, BARK[1]); p.rect(-13, 2, 26, 1, BARK[3]); p.rect(-11, -20, 22, 22, "#1f1a20"); for (let x = -12; x < 13; x += 4) { p.rect(x, -22, 2, 25, IRON[2]); p.rect(x, -22, 1, 25, IRON[3]); } p.rect(-13, -25, 26, 4, BARK[2]); p.rect(-13, -10, 26, 1, IRON[1]); p.line(-5, 1, 2, -3, BONE[2], 2); p.outline(INK); }, 17, 30),
    cart: () => sprite("cart", 48, 32, (p) => { p.rect(-15, -9, 28, 10, BARK[2]); for (let x = -15; x < 13; x += 6) p.rect(x, -9, 1, 10, BARK[0]); p.rect(-16, -11, 30, 3, BARK[3]); p.line(12, -2, 21, 3, BARK[1], 2); for (const x of [-9, 6]) { p.disc(x, 3, 6, BARK[1]); p.disc(x, 3, 4, BARK[3]); p.disc(x, 3, 1.6, BARK[0]); p.rect(x - 4, 3, 8, 1, BARK[1]); p.rect(x, -1, 1, 8, BARK[1]); } p.outline(INK); }, 24, 20),
    logs: () => sprite("logs", 38, 26, (p) => { for (const [x, y] of [[-9, 2], [0, 2], [9, 2], [-4, -5], [5, -5]]) { p.rect(x - 4, y - 7, 9, 8, BARK[1]); p.disc(x, y, 4.2, BARK[2]); p.disc(x, y, 2.8, "#c9a270"); p.disc(x, y, 1, BARK[2]); } p.outline(INK); }, 19, 18),
    furnace: () => sprite("furnace", 40, 62, (p) => { p.each((x, y) => { const w = 15 - Math.max(0, -y - 14) * 0.32; return y < -44 || y > 6 || Math.abs(x) > w ? null : y % 6 === 0 || (x + ((Math.floor(y / 6) & 1) * 4) + 40) % 9 === 0 ? RUST[0] : RUST[x < -5 ? 3 : x > 7 ? 1 : 2]; }); p.each((x, y) => (Math.hypot(x, y + 3) < 9 && y < 4 ? (Math.hypot(x, y - 1) < 4 ? "#ffd257" : Math.hypot(x, y) < 7 ? "#f0692a" : "#3a1a18") : null)); p.rect(-9, -47, 18, 4, IRON[1]); p.rect(-6, -46, 12, 2, "#f0692a"); p.outline(INK); }, 20, 52),
    anvil: () => sprite("anvil", 28, 24, (p) => { p.rect(-5, 1, 10, 6, BARK[1]); p.rect(-3, -4, 6, 5, IRON[1]); p.rect(-9, -9, 17, 5, IRON[2]); p.rect(-9, -9, 17, 1, IRON[3]); p.rect(8, -8, 4, 2, IRON[2]); p.outline(INK); }, 14, 15),
    furs: () => sprite("furs", 30, 26, (p) => { p.each((x, y) => (Math.hypot(x / 12, y / 8) < 0.9 + hash(Math.floor(Math.atan2(y, x) * 5), 3) * 0.15 ? HIDES[Math.floor(1 + hash(x >> 1, y >> 1) * 2.6)] : null)); p.ellipse(-6, 0, 3.5, 4.5, HIDES[3]); p.outline(INK); }),
    pillar: (Z) => sprite("pillar" + (Z.stone || STONE)[2], 26, 58, (p) => { const S = Z.stone || STONE; p.rect(-7, -38, 14, 42, S[2]); p.rect(-7, -38, 4, 42, S[4]); p.rect(4, -38, 3, 42, S[1]); for (let y = -34; y < 4; y += 9) p.rect(-7, y, 14, 1, S[0]); p.rect(-9, -43, 18, 7, S[3]); p.rect(-9, -37, 18, 1, S[0]); p.rect(-9, 1, 18, 6, S[2]); p.rect(-8, -24, 16, 2, "#8a2c28"); skull(p, 0, -22, 4); p.outline(INK); }, 13, 48),
    throne: (Z) => sprite("throne" + (Z.rock || CRAG)[2], 58, 62, (p) => { const R = Z.rock || CRAG; p.rect(-22, -2, 44, 9, R[1]); p.rect(-22, -2, 44, 3, R[3]); p.rect(-14, -40, 28, 38, R[1]); p.rect(-14, -40, 5, 38, R[3]); p.rect(-9, -14, 18, 12, "#7a2826"); p.rect(-9, -34, 18, 20, "#5c1f20"); for (const s of [-1, 1]) { p.rect(s * 15 - 3, -18, 7, 17, R[2]); skull(p, s * 16, -20, 4); for (let j = 0; j < 15; j++) p.disc(s * (13 + j * 0.7 - (j > 9 ? (j - 9) * 1.3 : 0)), -38 - j, 2.8 - j * 0.16, BONE[2]); } skull(p, 0, -41, 6); p.outline(INK); }, 29, 54),
    stump: () => sprite("stump", 24, 20, (p) => { p.rect(-7, -4, 14, 9, BARK[1]); p.rect(-7, -4, 4, 9, BARK[2]); p.rect(-9, 3, 5, 3, BARK[1]); p.rect(5, 3, 4, 3, BARK[0]); p.ellipse(0, -4, 7, 3.6, "#c9a270"); p.ellipse(0, -4, 4, 2, "#a27a50"); p.ellipse(0, -4, 1.6, 0.8, "#c9a270"); p.outline(INK); }, 12, 12),
    mushrooms: () => sprite("mushrooms", 26, 18, (p) => { for (const [x, y, r] of [[-7, 2, 3], [0, -1, 4], [6, 3, 3]]) { p.rect(x - 1, y, 2, 4, "#e6dcc0"); p.ellipse(x, y - 1, r, r * 0.7, "#a5443a"); p.set(x - 1, y - 2, "#f2e8d0"); p.set(x + 1, y - 1, "#f2e8d0"); } p.outline(INK); }),
    mushroomy: (Z, k) => sprite("mushroomy" + k, 30, 34, (p) => { for (const [x, h, r] of [[-7, 8, 5], [5, 15 + k, 8]]) { post(p, x - 1, 6, 4, h, PALE); p.each((u, v) => (Math.hypot((u - x) / r, (v - 6 + h) / (r * 0.7)) < 1 && v < 8 - h ? (hash(u >> 1, v >> 1) < 0.14 ? "#dcd6a8" : u < x ? "#8a7a9c" : "#665a7c") : null)); } p.outline(INK); }, 15, 27),
    eggs: () => sprite("eggs", 58, 44, (p) => { for (let k = 0; k < 9; k++) { const x = -18 + (k % 5) * 9 + (k > 4 ? 5 : 0), y = k > 4 ? 1 : -7; p.ellipse(x, y, 5.6, 7.5, (u, v) => (u + v < -0.7 ? "#f1eddc" : hash(Math.round(u * 5), Math.round(v * 5) + k) < 0.12 ? "#8a9a70" : u > 0.4 ? "#aaa68e" : "#cfcbb4")); } for (const [a, b] of [[-26, -14], [26, -12], [-24, 6], [25, 5]]) p.line(0, -4, a, b, "#d2cec0", 1); p.outline(INK); }, 29, 30),
    stilts: () => sprite("stilts", 62, 66, (p) => { for (const x of [-22, -8, 6, 19]) post(p, x, 8, 4, 18, BARK); p.rect(-25, -14, 50, 5, BARK[2]); p.rect(-25, -14, 50, 1, BARK[3]); p.rect(-20, -32, 40, 18, BARK[1]); for (let x = -20; x < 20; x += 5) p.rect(x, -32, 1, 18, BARK[0]); p.rect(-6, -28, 11, 14, "#191419"); p.each((x, y) => { const k = (y + 52) / 24; return k < 0 || k > 1 || Math.abs(x) > 8 + k * 18 || (x > 6 && x < 13 && y > -46 && y < -38) ? null : BOG[Math.floor(1 + hash(x, y >> 2) * 2.7)]; }); p.outline(INK); }, 31, 56),
    cauldron: () => sprite("cauldron", 34, 36, (p) => { for (const x of [-8, 0, 7]) p.rect(x, 3, 4, 4, "#f0692a"); p.ellipse(0, -5, 12, 10, lit(IRON)); p.ellipse(0, -12, 11, 4, IRON[0]); p.ellipse(0, -12, 9, 3, "#8aa04a"); p.disc(-3, -13, 1.6, "#c1d488"); p.disc(4, -15, 2, "#a3bf68"); p.outline(INK); }, 17, 25),
    ribs: () => sprite("ribs", 84, 48, (p) => { for (let k = 0; k < 6; k++) { const x = -28 + k * 11; for (let t = 0; t < 26; t++) { const a = t / 25, y = 4 - Math.sin(a * 2.6) * (22 + (k % 3) * 2); p.rect(Math.round(x + a * 12), Math.round(y), 3, 3, BONE[a < 0.5 ? 3 : 1]); } } p.line(-34, -13, 30, -17, BONE[1], 3); p.ellipse(35, 0, 6, 5, lit(BONE)); p.rect(36, -2, 3, 3, INK); p.outline(INK); }, 42, 38),
    treehouse: (Z, k) => sprite("treehouse" + (k & 1), 88, 116, (p) => { leaves(p, 0, -78, 26, k + 2, GOLDS); leaves(p, -20, -62, 18, k, GOLDS); leaves(p, 21, -64, 18, k + 1, GOLDS); p.each((x, y) => (y > -56 && y < 8 && Math.abs(x) < 7 + Math.max(0, y + 6) * 0.5 ? PALE[x < -2 ? 3 : x > 3 ? 0 : hash(x, y >> 3) < 0.2 ? 0 : 2] : null)); p.rect(-24, -34, 48, 4, BARK[2]); p.rect(-24, -34, 48, 1, BARK[3]); p.line(-20, -30, -6, -18, BARK[1], 2); p.line(20, -30, 6, -18, BARK[1], 2); p.rect(-17, -50, 34, 16, "#cdbb8c"); p.rect(-17, -50, 34, 2, "#8c7a34"); p.rect(-4, -46, 8, 12, "#4a3a2a"); for (const x of [-13, 9]) p.rect(x, -46, 5, 6, "#ffe08a"); p.each((x, y) => { const h = (y + 66) / 16; return h < 0 || h > 1 || Math.abs(x) > 2 + h * 20 ? null : ROOF.leaf[y % 4 === 0 ? 0 : x < 0 ? 2 : 1]; }); for (let y = -30; y < 4; y += 5) p.rect(12, y, 8, 1, BARK[3]); p.rect(12, -30, 1, 36, BARK[2]); p.rect(19, -30, 1, 36, BARK[2]); p.outline(INK); }, 44, 106),
    greattree: () => sprite("greattree", 150, 160, (p) => { for (const [x, y, r] of [[-34, -78, 26], [34, -80, 26], [0, -112, 34], [-22, -96, 26], [24, -98, 26], [0, -80, 30]]) leaves(p, x, y, r, 3 + Math.abs(x), GOLDS); p.each((x, y) => (y > -66 && y < 10 && Math.abs(x) < 13 + Math.max(0, y + 14) * 0.9 + Math.max(0, -y - 44) * 0.3 ? PALE[x < -5 ? 3 : x > 7 ? 0 : hash(x >> 1, y >> 3) < 0.25 ? 1 : 2] : null)); p.each((x, y) => (Math.hypot(x / 6, (y + 10) / 11) < 1 ? (Math.hypot(x / 4, (y + 9) / 8) < 1 ? "#ffe9a0" : "#a8893a") : null)); p.outline(INK); }, 75, 148),
    bloom: (Z, k) => sprite("bloomy" + k, 26, 24, (p) => { leaves(p, 0, -2, 8, k, LEAF); const c = ["#e6e2f0", "#c9a4c4", "#e8c86a", "#a9bede"][k - 1]; for (let j = 0; j < 8; j++) { const a = hash(j, k) * 6.283, d = hash(k, j) * 6.5; p.rect(Math.round(Math.cos(a) * d) - 1, Math.round(Math.sin(a) * d) - 3, 2, 2, c); } p.outline(INK); }, 13, 15),
    marble: () => sprite("marble", 24, 58, (p) => { p.rect(-6, -36, 12, 40, PALE[2]); p.rect(-6, -36, 3, 40, PALE[3]); p.rect(3, -36, 3, 40, PALE[0]); p.rect(-1, -34, 1, 36, PALE[1]); p.rect(-9, -42, 18, 7, PALE[3]); p.rect(-9, -36, 18, 1, "#b89a48"); p.rect(-9, 1, 18, 5, PALE[2]); for (let j = 0; j < 9; j++) p.disc(-5 + ((j * 5) % 11), -30 + j * 4, 1.4, LEAF[2]); p.outline(INK); }, 12, 48),
    statue: (Z) => sprite("statue" + (Z.stone || STONE)[3], 30, 60, (p) => { const S = Z.stone || STONE; p.rect(-10, -4, 20, 11, S[1]); p.rect(-10, -4, 20, 3, S[4]); p.each((x, y) => (y > -30 && y < -4 && Math.abs(x) < 5 + (y + 30) * 0.12 ? S[x < -1 ? 4 : x > 3 ? 1 : 3] : null)); p.disc(0, -35, 5, lit(S.slice(1))); p.rect(7, -42, 2, 38, S[2]); p.rect(4, -34, 8, 2, S[3]); p.rect(-9, -26, 5, 12, S[2]); p.outline(INK); }, 15, 48),
    hoard: () => sprite("hoard", 90, 40, (p) => { p.each((x, y) => { const h = 22 * (1 - (x / 40) ** 2) + noise(x / 5, 3) * 5; return Math.abs(x) > 40 || y > 6 || y < 6 - h ? null : ["#8a6420", "#b98a2e", "#dcb24a", "#f6dc8a"][Math.min(3, Math.floor(hash(x >> 1, y >> 1) * 2.4 + (y < 9 - h ? 1.5 : 0.4)))]; }); for (const [x, y, c] of [[-20, -4, "#a5443a"], [6, -12, "#6fa4c4"], [22, -3, "#7c9f4c"]]) p.disc(x, y, 2.6, c); p.line(-10, -10, -4, -26, IRON[3], 2); p.rect(-10, -14, 8, 2, "#b98a2e"); p.outline(INK); }, 45, 30),
    barrow: () => sprite("barrow", 92, 60, (p) => { p.each((x, y) => { const d = Math.hypot(x / 40, (y - 4) / 40); return y > 7 || d > 1 ? null : GROUNDS[G.MOOR].C[Math.max(0, Math.min(3, Math.floor(2.8 - x / 26 - (y + 20) / 26 + (hash(x >> 1, y >> 1) - 0.5) * 0.9)))]; }); p.rect(-13, -17, 6, 24, STONE[3]); p.rect(8, -17, 6, 24, STONE[2]); p.rect(-16, -23, 33, 7, STONE[4]); p.rect(-16, -17, 33, 1, STONE[1]); p.rect(-7, -16, 15, 23, "#120d16"); p.rect(-7, 2, 15, 5, "#2b2430"); p.outline(INK); }, 46, 48),
    crypt: () => sprite("crypt", 60, 62, (p) => { p.rect(-22, -26, 44, 33, STONE[2]); p.rect(-22, -26, 7, 33, STONE[3]); p.rect(16, -26, 6, 33, STONE[1]); for (let y = -22; y < 6; y += 6) p.rect(-22, y, 44, 1, STONE[1]); p.each((x, y) => { const k = (y + 46) / 20; return k < 0 || k > 1 || Math.abs(x) > 3 + k * 23 ? null : k > 0.88 ? STONE[1] : STONE[x < 0 ? 4 : 3]; }); p.rect(-8, -18, 16, 25, "#120d16"); for (const x of [-7, -2, 3]) p.rect(x, -18, 2, 25, IRON[2]); skull(p, 0, -31, 4); p.outline(INK); }, 30, 52),
    windmill: () => sprite("windmill", 100, 112, (p) => { p.each((x, y) => { const k = (y + 58) / 64; return k < 0 || k > 1 || Math.abs(x) > 12 + k * 9 ? null : k > 0.84 ? STONE[x < -6 ? 3 : x > 8 ? 1 : 2] : x > 9 ? "#a89a78" : hash(x, y) < 0.07 ? "#b9ab88" : "#dccfa8"; }); p.rect(-6, -10, 12, 17, "#5a3322"); p.rect(-5, -9, 10, 16, "#7f5a3a"); p.rect(-4, -34, 8, 8, "#3f342f"); p.each((x, y) => { const k = (y + 76) / 19; return k < 0 || k > 1 || Math.abs(x) > 2 + k * 14 ? null : ROOF.red[y % 4 === 0 ? 0 : x < 0 ? 2 : 1]; }); for (let q = 0; q < 4; q++) { const a = q * 1.5708 + 0.5, c = Math.cos(a), s = Math.sin(a); p.line(0, -56, c * 42, -56 + s * 42, BARK[1], 2); for (let j = 10; j < 42; j += 3) for (let w = 2; w < 10; w++) p.set(c * j - s * w, -56 + s * j + c * w, "#efe4cc"); for (const w of [2, 9]) for (let j = 10; j < 42; j++) p.set(c * j - s * w, -56 + s * j + c * w, BARK[2]); } p.disc(0, -56, 3, BARK[0]); p.outline(INK); }, 50, 100),
    scarecrow: () => sprite("scarecrow", 34, 44, (p) => { post(p, -1, 7, 3, 24, BARK); p.rect(-13, -16, 26, 3, BARK[2]); p.each((x, y) => (y > -18 && y < -2 && Math.abs(x) < 6 ? (hash(x >> 1, y >> 1) < 0.2 ? "#a06a3a" : x < 0 ? "#6a7f8f" : "#54687a") : null)); p.rect(-13, -17, 7, 5, "#6a7f8f"); p.rect(6, -17, 7, 5, "#54687a"); p.disc(0, -23, 5, "#d8b978"); p.rect(-3, -24, 2, 2, INK); p.rect(1, -24, 2, 2, INK); p.ellipse(0, -27, 9, 2.4, "#8a6a2c"); p.ellipse(0, -30, 5, 3.4, "#a07d35"); p.outline(INK); }, 17, 36),
    cow: (Z, k) => sprite("cow" + (k & 1), 46, 32, (p) => { for (const x of [-11, -7, 6, 10]) p.rect(x, 0, 3, 8, "#d5cbb4"); p.ellipse(0, -5, 14, 7.5, (u, v) => (noise(u * 2.4 + k * 7, v * 2.4 + 4) > 0.52 ? (v > 0.2 ? "#4a3428" : "#6b4a36") : v > 0.4 ? "#c4b99e" : "#eee6d2")); p.ellipse(16, -8, 5, 4.4, "#eee6d2"); p.rect(18, -7, 4, 4, "#d8a48c"); p.rect(15, -10, 2, 2, INK); p.rect(12, -14, 2, 3, BONE[2]); p.rect(18, -14, 2, 3, BONE[2]); p.line(-14, -8, -17, 0, "#6b4a36", 1); p.outline(INK); }, 22, 20),
    sheep: () => sprite("sheep", 32, 26, (p) => { for (const x of [-6, -3, 3, 6]) p.rect(x, 1, 2, 6, "#3f3834"); p.ellipse(0, -3, 9.5, 6.5, (u, v) => (hash(Math.round(u * 5), Math.round(v * 4)) < 0.3 ? "#cfc8b4" : v > 0.45 ? "#b8b09a" : "#ece6d6")); p.ellipse(10, -5, 3.6, 3, "#4a413c"); p.outline(INK); }, 15, 18),
    boat: () => sprite("boat", 64, 32, (p) => { p.each((x, y) => { const w = 26 - Math.max(0, y + 4) * 1.4; return y < -8 || y > 7 || Math.abs(x) > w - (y < -4 ? (-4 - y) * 2.4 : 0) ? null : y < -1 && Math.abs(x) < w - 4 ? (y < -5 ? BARK[0] : BARK[1]) : y % 4 === 0 ? BARK[1] : BARK[2]; }); p.rect(-10, -5, 4, 6, BARK[3]); p.rect(8, -5, 4, 6, BARK[3]); p.line(-18, -10, 16, 2, "#c9a270", 1); p.outline(INK); }, 32, 18),
    lamp: () => sprite("lamp", 20, 46, (p) => { post(p, -1, 7, 3, 30, IRON); p.rect(-3, 5, 7, 2, IRON[1]); p.rect(-4, -34, 9, 11, IRON[1]); p.rect(-2, -32, 5, 7, "#ffe08a"); p.rect(-1, -31, 2, 4, "#fff8dc"); p.each((x, y) => (y > -39 && y < -33 && Math.abs(x) < y + 40 ? IRON[2] : null)); p.outline(INK); }, 10, 38),
    bench: () => sprite("bench", 34, 20, (p) => { p.rect(-12, 0, 3, 6, BARK[1]); p.rect(9, 0, 3, 6, BARK[1]); p.rect(-14, -3, 28, 4, BARK[3]); p.rect(-14, 0, 28, 1, BARK[1]); p.outline(INK); }, 17, 11),
  });
  Object.assign(PROPS, {
    tentbig: (Z, k) => sprite("tentbig" + (k & 1), 64, 56, (p) => { const A = k & 1 ? ["#4a3a2a", "#6b563c", "#8c7350", "#ab9068"] : ["#472822", "#6b3b30", "#8a5040", "#a86c56"]; p.each((x, y) => { const j = (y + 32) / 38, w = j * 25; return j < 0 || j > 1 || Math.abs(x) > w ? null : Math.abs(x) < j * j * 8 && y > -14 ? "#1d161a" : A[Math.max(0, Math.min(3, (x < -w * 0.45 ? 3 : x < 0 ? 2 : x > w * 0.6 ? 0 : 1) - (hash(x >> 2, y >> 1) < 0.12 ? 1 : 0)))]; }); p.line(-2, -31, 5, -39, BARK[2], 2); p.line(2, -31, -5, -39, BARK[1], 2); for (const s of [-1, 1]) p.line(s * 24, 5, s * 29, 8, "#c9b48c", 1); p.outline(INK); }, 32, 44),
    // the way down: a stone arch over steps into the dark
    delve: (Z) => sprite("delve" + (Z.stone || STONE)[2], 64, 58, (p) => { const S = Z.stone || STONE; p.each((x, y) => { const out = y > -20 ? Math.abs(x) < 22 : Math.hypot(x, (y + 20) * 1.1) < 22, inn = y > -18 ? Math.abs(x) < 13 : Math.hypot(x, y + 18) < 13; if (y > 10 || !out) return null; if (inn) { const s = Math.floor((y + 16) / 5); return y < -16 ? "#0f0a10" : (y + 16) % 5 < 2 ? S[Math.max(0, s - 3)] || S[0] : ["#0f0a10", "#17121a", "#221b25", "#2f2733", "#3d3440", "#4a404b"][Math.min(5, s)]; } return y % 7 === 0 || (x + (Math.floor(y / 7) & 1) * 5 + 40) % 11 === 0 ? S[0] : S[x < -16 ? 4 : x > 17 ? 1 : 3 - (hash(x >> 2, y >> 2) < 0.25 ? 1 : 0)]; }); skull(p, 0, -36, 4); for (const s of [-1, 1]) { p.rect(s * 18 - 2, -24, 4, 6, "#4a2f26"); p.rect(s * 18 - 1, -29, 3, 5, "#ffd257"); p.set(s * 18, -30, "#f0692a"); } p.outline(INK); }, 32, 46),
  });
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
    folk: (t) => folk(t.look),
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
      const [k, id] = it.rune, v = id > 10 ? id - 6 : id, C = k === 3 ? Art.EL[id] : ["#3b3052", "#f6f0dc", "#d8cfe8", "#ffffff"];
      p.each((x, y) => (Math.abs(x) + Math.abs(y) * 0.8 < 10.5 ? (Math.abs(x) + Math.abs(y) * 0.8 > 8.4 ? TINT[it.q] : x + y < -4 ? "#6b6680" : "#4a4560") : null));
      const c = C[1], L = (a, b, d, e) => p.line(a, b, d, e, c, 2);
      if (k === 0) { [() => { p.disc(0, 0, 3.4, c); }, () => { L(3, -4, -3, 0); L(-3, 0, 3, 4); }, () => { p.disc(-3, 0, 2.2, c); p.disc(3, 0, 2.2, c); }, () => { L(-5, 0, 4, 0); L(0, -5, 0, 4); p.disc(0, 0, 1.4, "#4a4560"); },
        () => { L(-5, -4, 0, 4); L(5, -4, 0, 4); }, () => { p.disc(-2, 0, 3, c); p.disc(3, 0, 3, C[2]); p.disc(3, 0, 1.6, "#4a4560"); }, () => { for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; p.line(Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(a) * 6, Math.sin(a) * 6, c, 1); } }, () => { p.rect(-2, -3, 4, 9, c); p.disc(0, -4, 2.6, C[2]); }][v - 1](); }
      if (k === 1) { [() => p.disc(0, 0, 4.6, c), () => { L(-4, 0, 4, 0); L(0, -4, 0, 4); }, () => { for (let j = 0; j < 5; j++) { const a = (j / 5) * Math.PI * 2 - Math.PI / 2; L(0, 0, Math.cos(a) * 5, Math.sin(a) * 5); } }, () => { L(0, -5, 0, 5); },
        () => { p.line(-6, 5, 5, -5, c, 1); L(2, -5, 5, -5); L(5, -5, 5, -2); }, () => { p.disc(0, 1, 3, c); for (const [x, y] of [[0, -5], [-5, 1], [5, 1], [-3, 5], [3, 5]]) p.disc(x, y, 0.8, c); }, () => { for (const [x, y] of [[-4, -3], [0, -1], [4, -4], [-3, 3], [2, 4], [5, 1]]) p.disc(x, y, 1.1, c); }, () => { p.disc(0, 0, 5, c); p.disc(0, 0, 3, "#4a4560"); L(-4, 0, 4, 0); L(0, -4, 0, 4); }][v - 1](); }
      if (k === 2) { let q = null; for (let j = 0; j <= 20; j++) { const t = j / 20, s = -6 + 12 * t, a = [[s, 0], [s, 3 * Math.sin(t * 9)], [t * 5 * Math.cos(t * 11), t * 5 * Math.sin(t * 11)], [s, 3.4 * (Math.abs(((t * 2 + 0.25) % 1) * 4 - 2) - 1)], [s, 6 * t * t * t - 2], [6 * Math.cos(t * 5.4 + 0.5), 3 * Math.sin(t * 5.4 + 0.5)], [4.6 * Math.cos(t * 5.6), 4.6 * Math.sin(t * 5.6)], [s, 7 * Math.abs(((t * 2) % 1) - 0.5) - 1]][v - 1]; if (q) p.line(q[0], q[1], a[0], a[1], c, 1); q = a; } }
      if (k === 3 && id === 11) for (let j = 0; j < 3; j++) { const a = (j / 3) * Math.PI + 0.52, x = Math.cos(a) * 5.5, y = Math.sin(a) * 5.5; p.line(x, y, -x, -y, c, 1); p.disc(x * 0.7, y * 0.7, 1, C[2]); p.disc(-x * 0.7, -y * 0.7, 1, C[2]); }
      else if (k === 3 && id === 13) { p.disc(-1, 2, 4, c); p.disc(3, -1, 3, C[2]); p.disc(-3, 0, 1.6, C[2]); }
      else if (k === 3 && id === 14) { L(2, -6, -3, 0); L(-3, 0, 3, 0); L(3, 0, -2, 6); }
      else if (k === 3) { p.disc(0, 1, 4, c); p.disc(-1, 0, 1.6, C[2]); p.rect(0, -6, 1, 4, c); }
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
        gloves() { mitt(p, H, t); }, gauntlets() { mitt(p, S, t); }, wraps() { mitt(p, C, t); }, slippers() { boot(p, C, t); },
        circlet() { p.each((x, y) => { const d = Math.hypot(x * 0.8, (y - 1) * 1.7); return d < 7.4 && d > 5 ? (x < 0 ? "#ffe9a0" : "#e8b84a") : null; }); p.disc(0, 5, 2.6, t); p.set(-1, 4, "#ffffff"); },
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
    for (let y = Math.max(0, y0 - 1); y < Math.min(L.h, y1 + 4); y++) for (let x = Math.max(1, x0 - 2); x < Math.min(L.w - 1, x1 + 2); x++) {
      const k = L.kind[y * L.w + x];
      if (k === K.TREE) {
        const deep = [1, -1].every((d) => (L.kind[y * L.w + x + d] || 1) === K.TREE && (L.kind[(y + d) * L.w + x] === K.TREE || y + d < 0 || y + d >= L.h));
        if (deep && (x + y) % 2) continue;
        const s = hash(x, y), r = (deep ? 15 : 11) + Math.floor(s * 4), dx = (hash(y, x) - 0.5) * 0.4;
        see(x + 0.5 + dx, y + 0.75, (u, v) => { const hide = Math.abs(u - h.x) < 1.1 && h.y < v && h.y > v - 2.1; const Z = lookAt(L, y * L.w + x), seed = 1 + Math.floor(s * 5.9); put(s > 0.9 && !deep ? Scene.rock(1 + (x % 4), 9, Z.rock) : Z.tree ? plant(Z.tree, seed, r) : Scene.tree(seed, r), u, v, hide ? 0.45 : 1); });
      } else if ((k === K.ROCK || k === K.PEAK) && L.zone) { // growth on the mountains
        const s = hash(x * 3, y * 5), Z = lookAt(L, y * L.w + x);
        if (s < 0.07 && Z.tree !== "cactus" && [1, -1].every((d) => L.kind[y * L.w + x + d] === k) && L.kind[(y + 1) * L.w + x] === k && L.kind[(y + 2) * L.w + x] === k) see(x + 0.5, y + 0.7, (u, v) => put(s < 0.02 || Z.tree === "burnt" || Z.tree === "dead" ? Scene.rock(1 + (x % 4), 6 + (y % 3), Z.rock) : Z.tree === "bare" ? plant("bare", 1 + (x % 5), 9) : plant("pine", 1 + (x % 5), 8 + (y % 3)), u, v, 1));
      } else if (k === K.RAIL) see(x + 0.5, y + 0.5, (u, v) => put(rail(L.kind[y * L.w + x + 1] === K.RAIL, L.kind[(y + 1) * L.w + x] === K.RAIL, L.kind[y * L.w + x - 1] === K.RAIL, L.kind[(y - 1) * L.w + x] === K.RAIL), u, v, 1));
      else if (k === K.FENCE) see(x + 0.5, y + 0.55, (u, v) => put(stakes((x * 3 + y) % 4), u, v, 1));
    }
    const near = (q, m) => q.x > x0 - m && q.x < x1 + m && q.y > y0 - m && q.y < y1 + m;
    for (const q of L.houses) if (q.x < x1 + 2 && q.x + q.w > x0 - 2 && q.y < y1 + 5 && q.y + q.h > y0 - 1) see(q.x + q.w / 2, q.y + q.h, (u, v) => { const hide = h.x > q.x && h.x < q.x + q.w && h.y < q.y + 0.2 && h.y > q.y - 2; put(house(q), u, v, hide ? 0.55 : 1); });
    for (const q of L.props) if (near(q, 6)) {
      const Z = L.zone || L.look ? lookAt(L, Math.floor(q.y) * L.w + Math.floor(q.x)) : PLAIN, high = HIGH[q.type], hide = high && Math.abs(q.x - h.x) < high[0] && h.y < q.y - 0.2 && h.y > q.y - high[1];
      see(q.x, FLAT.has(q.type) ? q.y - 9 : q.y + 0.2, (u) => put(PROPS[q.type](Z, 1 + Math.floor(hash(q.x * 2, q.y * 2) * 3.99)), u, q.y, hide ? 0.45 : 1));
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
