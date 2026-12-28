// Everything that moves: the two knights, their swords, the spells and what they leave behind.
// Knights are modelled as simple round forms and shaded per pixel, so they can face any way.
(function () {
  const Spell = window.Spell, { PPU, sprite, flat, hash, path } = Spell.Pixels;
  const { MOVES, BODY_R } = Spell, INK = Spell.Scene.INK, TAU = Math.PI * 2;

  const KNIGHTS = [
    { // steel helm, long red plume running front to back
      cloth: ["#7d1a2e", "#b3283a", "#dc4540", "#f47a5c"], metal: ["#5d6379", "#8d95a8", "#c3cad4", "#f3f5f2"],
      plume: ["#8c1c30", "#d63a3c", "#ff7d5e"], trim: "#e8b84a", mark: "#fbeecb", fan: false, slash: "#ffd3c4", rim: "#d8433f",
    },
    { // dark iron helm with brass, a blue fan standing from ear to ear
      cloth: ["#1b2f6e", "#27509f", "#3f82d8", "#7db9f2"], metal: ["#2b3046", "#434b66", "#667191", "#a3b0c9"],
      plume: ["#23479a", "#3f8ae6", "#9adcff"], trim: "#f0c65a", mark: "#f0c65a", fan: true, slash: "#c4e6ff", rim: "#2f6fd0",
    },
  ];
  // dark, main, light, spark
  const EL = {
    0: ["#4a4560", "#f6f0dc", "#b9b2c8", "#ffffff"],
    1: ["#1f3f94", "#3f8ae6", "#a9e0ff", "#ffffff"],
    2: ["#8c1f1c", "#f0692a", "#ffd257", "#fff6c9"],
    3: ["#1f4d33", "#3fa045", "#b8ee6a", "#f4ffd0"],
    4: ["#5a2f96", "#f7d93a", "#fff7b0", "#ffffff"],
  };

  // ---- knights ----
  const TILT = 0.62, sT = Math.sin(TILT), cT = Math.cos(TILT); // the camera looks down at this angle
  const DIRS = 32;
  const dirOf = (fx, fy) => ((Math.round((Math.atan2(fy, fx) / TAU) * DIRS) % DIRS) + DIRS) % DIRS;
  const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // Colours one round form: fn gets the angle away from the front, the height angle and the light.
  function ball(p, cx, cy, rx, ry, facing, fn) {
    p.ellipse(cx, cy, rx, ry, (u, v) => {
      const w = Math.sqrt(Math.max(0, 1 - u * u - v * v)), gy = v * sT + w * cT, up = -v * cT + w * sT;
      const light = 0.5 - u * 0.38 - v * 0.5 + w * 0.18;
      return fn(turned(Math.atan2(gy, u) - facing), Math.asin(Math.max(-1, Math.min(1, up))), Math.max(0, Math.min(3, Math.floor(light * 4))), u, v);
    });
  }

  // step: 0 standing, 1 to 4 walking. Feet stand on the sprite's own spot.
  const knightKey = (who, dir, step) => `k${who}|${dir}|${step}`;
  function knight(who, dir, step) {
    return sprite(knightKey(who, dir, step), 44, 46, (p) => {
      const K = KNIGHTS[who], a = (dir / DIRS) * TAU, fx = Math.cos(a), fy = Math.sin(a);
      const swing = [0, 1, 0, -1, 0][step], bob = step === 2 || step === 4 ? -1 : 0;
      for (const s of [-1, 1]) { // boots
        const x = -fy * 3 * s + fx * 2.6 * swing * s, y = 4 + fx * 1.2 * s + fy * 2 * swing * s;
        p.rect(Math.round(x) - 2, Math.round(y) - 3, 4, 5, K.metal[1]); p.rect(Math.round(x) - 2, Math.round(y), 4, 2, "#4a2f26");
      }
      const by = -3 + bob;
      ball(p, 0, by, 6.6, 6.4, a, (d, e, l, u, v) => {
        const side = Math.abs(d);
        if (v > 0.42 && v < 0.62) return side < 0.25 ? K.trim : "#5a3a28";
        if (side < 0.2 && v < 0.42 || (side < 0.55 && v > -0.12 && v < 0.12)) return K.mark;
        if (side > 1.15 && side < 2 && v < 0.35) return K.metal[l];
        return K.cloth[l];
      });
      p.disc(-fy * 6.5, by - 2 + fx * 2.4, 2.4, (u, v) => K.metal[v < 0 ? 3 : 1]); // shoulders
      p.disc(fy * 6.5, by - 2 - fx * 2.4, 2.4, (u, v) => K.metal[v < 0 ? 2 : 1]);

      const hy = -13 + bob, r = 7.4;
      const at = (d, e, k) => { // a spot on the helm, or k times as far out
        const gx = Math.cos(e) * Math.cos(a + d), gy = Math.cos(e) * Math.sin(a + d), up = Math.sin(e);
        return [gx * r * k, hy + (gy * sT - up * cT) * r * k, gy * cT + up * sT];
      };
      const plume = [];
      if (K.fan) for (let j = -7; j <= 7; j++) plume.push([...at(Math.PI / 2, Math.PI / 2 - j * 0.19, 1.34), 2.1, j]);
      else for (let j = -3; j <= 10; j++) plume.push([...at(0, Math.PI / 2 + j * 0.2, 1.24 + Math.max(0, j - 5) * 0.06), j > 7 ? 1.6 : 2.3, j]);
      const feathers = (front) => { for (const [x, y, z, q, j] of plume) if ((z > -0.1) === front) p.disc(x, y, q, (u, v) => K.plume[v + u * 0.6 < -0.35 ? 2 : (j & 1 && v > 0.1) || v > 0.6 ? 0 : 1]); };
      feathers(false);
      ball(p, 0, hy, r, r, a, (d, e, l) => {
        const side = Math.abs(d);
        if (K.fan) {
          if (side < 0.95 && side > 0.13 && e > -0.12 && e < 0.2) return "#120f1f";
          if (side < 0.13 && e < 0.45) return K.trim;
          if (side < 1.15 && e > 0.2 && e < 0.4) return K.trim;
        } else {
          if (side < 0.92 && e > -0.05 && e < 0.24) return "#1a1526";
          if (side < 0.1 && e < 0) return "#1a1526";
          if (side < 0.5 && side > 0.28 && e < -0.3 && e > -0.5) return "#3a3550";
          if (e > 0.24 && e < 0.42) return K.trim;
        }
        return K.metal[l];
      });
      feathers(true);
      p.outline(INK);
    }, 22, 34);
  }

  // The cape hangs behind and streams out when moving. (tx, ty) is where its end is, in pixels.
  function cape(who, tx, ty) {
    tx = Math.round(tx); ty = Math.round(ty);
    return sprite(`cape${who}|${tx}|${ty}`, 56, 56, (p) => {
      const C = KNIGHTS[who].cloth, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l;
      for (let i = 0; i <= 24; i++) {
        const k = i / 24, w = 4.5 + k * 2.5, x = tx * k, y = ty * k;
        for (let j = -w; j <= w; j += 0.5) {
          if (k > 0.86 && Math.floor((j + 20) / 2.5) % 2) continue; // ragged hem
          p.set(x + nx * j, y + ny * j * 0.8, C[Math.floor((j + 20) / 3) % 2 ? 1 : k < 0.25 ? 0 : 2]);
        }
      }
      p.outline(INK);
    });
  }

  const SWORD_DIRS = 64;
  function sword(ang) {
    const k = ((Math.round((ang / TAU) * SWORD_DIRS) % SWORD_DIRS) + SWORD_DIRS) % SWORD_DIRS;
    return sprite("sword" + k, 56, 56, (p) => {
      const a = (k / SWORD_DIRS) * TAU, c = Math.cos(a), s = Math.sin(a);
      p.each((x, y) => {
        const u = x * c + y * s, v = -x * s + y * c, w = u > 17 ? Math.max(0.4, (21.5 - u) * 0.45) : 1.7;
        if (u > 3 && u < 21.5 && Math.abs(v) <= w) return v * (c > 0 ? 1 : -1) < -0.5 ? "#ffffff" : v * (c > 0 ? 1 : -1) < 0.6 ? "#d5dfe8" : "#8d9bb3";
        if (u >= 1 && u <= 3 && Math.abs(v) < 4.2) return "#e8b84a";
        if (u > -4 && u < 1 && Math.abs(v) < 1.2) return "#7a4a2b";
        if (Math.hypot(u + 4.5, v) < 1.6) return "#e8b84a";
        return null;
      });
      p.outline(INK);
    });
  }
  const glove = (who) => sprite("glove" + who, 9, 9, (p) => { p.disc(0, 0, 2.2, (u, v) => KNIGHTS[who].metal[v < 0 ? 3 : 1]); p.outline(INK); });
  const shadow = (rx, ry) => sprite(`sh${rx}|${ry}`, rx * 2 + 1, ry * 2 + 1, (p) => p.ellipse(0, 0, rx + 0.3, ry + 0.3, "#26304a"));

  // ---- blows ----
  function slashPath(m, a) { // fills the area that hits; a runs from 1 (fresh) to 0
    return path((g) => {
      if (m.shape === "stab") {
        const x0 = BODY_R, x1 = BODY_R + m.len, w = (m.wid / 2) * (0.35 + 0.65 * a);
        g.moveTo(x0, 0);
        g.quadraticCurveTo(x0 + m.len * 0.55, -w * 1.8, x1, 0);
        g.quadraticCurveTo(x0 + m.len * 0.55, w * 1.8, x0, 0);
      } else if (m.shape === "spin") {
        const r = BODY_R + m.len;
        g.arc(0, 0, r, 0, TAU);
        g.closePath();
        g.moveTo(r - 0.75 * a, 0);
        g.arc(0, 0, r - 0.75 * a, TAU, 0, true);
      } else if (m.shape === "side") {
        const h = Spell.box(m), s = m.off, far = s < 0 ? h.y0 : h.y1, near = s < 0 ? h.y1 : h.y0, x = h.x1;
        g.moveTo(0.35, near);
        g.bezierCurveTo(x * 1.35, near + s * 0.1, x * 1.3, far, 0, far);
        g.bezierCurveTo(x * (1.2 - 0.6 * a), far - s * 0.45, x * (1.25 - 0.6 * a), near + s * 0.6, 0.35, near);
      } else {
        const y = m.wid / 2, x = BODY_R + m.len;
        g.moveTo(BODY_R * 0.6, -y);
        g.bezierCurveTo(x * 1.267, -y * 0.75, x * 1.267, y * 0.75, BODY_R * 0.6, y);
        g.bezierCurveTo(x * (1.2 - 0.55 * a), y * 0.5, x * (1.2 - 0.55 * a), -y * 0.5, BODY_R * 0.6, -y);
      }
    });
  }
  const FINE = 96, fine = (a) => ((Math.round((a / TAU) * FINE) % FINE) + FINE) % FINE;
  const size = (m) => Math.ceil((m.shape === "side" ? 2.7 : BODY_R + m.len + 0.4) * PPU) * 2 + 4;
  function slash(who, name, ang, life) {
    const m = MOVES[name], d = fine(ang), k = Math.max(1, Math.ceil(life * 4)), w = size(m);
    return sprite(`sl${who}|${name}|${d}|${k}`, w, w, (p) => {
      const rot = (d / FINE) * TAU, K = KNIGHTS[who];
      p.path(slashPath(m, k / 4), rot, m.heavy ? K.slash : "#ffffff"); // heavies are two-toned
      if (m.heavy) p.path(slashPath(m, (k / 4) * 0.6), rot, "#ffffff");
      p.outline(k > 1 ? K.rim : K.slash);
    });
  }
  function warning(who, name, ang) { // where a blow is about to land
    const m = MOVES[name], d = fine(ang), w = size(m);
    return sprite(`wn${who}|${name}|${d}`, w, w, (p) => {
      p.path(slashPath(m, 1), (d / FINE) * TAU, (x, y) => ((x + y) & 1 ? KNIGHTS[who].rim : KNIGHTS[who].slash));
      p.outline(KNIGHTS[who].rim);
    });
  }

  // ---- spells ----
  function shape(kind, k) {
    return path((c) => {
      if (kind === 1) c.arc(0, 0, 0.82 * k, 0, TAU);
      if (kind === 2) { const a = 0.97 * k, b = 0.27 * k; [[a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b], [-b, -a], [b, -a], [b, -b], [a, -b]].forEach(([x, y]) => c.lineTo(x, y)); }
      if (kind === 3) for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.48 : 1.08) * k, a = (i / 10) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      if (kind === 4) { const w = 0.34 * k, h = 2.1 - (1 - k) * 0.5; c.moveTo(-0.5, -h); c.quadraticCurveTo(0.35 + w * 1.6, 0, -0.5, h); c.quadraticCurveTo(0.3 - w * 1.6, 0, -0.5, -h); }
      if (kind === 5) for (const [x, y] of [[0.62, 0], [0, 0.3], [-0.62, 0], [0, -0.3]]) c.lineTo(x * k, y * k);
      if (kind === 6) for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.24 : 0.55) * k, a = (i / 10) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath();
    });
  }
  function bolt(kind, el, ang, beat) {
    const d = fine(ang);
    return sprite(`bo${kind}|${el}|${d}|${beat}`, kind === 4 ? 78 : 64, kind === 4 ? 78 : 64, (p) => {
      const rot = (d / FINE) * TAU, C = EL[el], thin = kind === 4 ? 0.55 : 0.6;
      p.path(shape(kind, 1), rot, (x, y) => (hash(x + beat * 31, y) < 0.16 ? C[2] : C[1]));
      p.path(shape(kind, thin), rot, C[2]);
      p.path(shape(kind, thin * 0.5), rot, C[3]);
      p.outline(C[0]);
      p.outline(INK);
    });
  }

  const blast = (el, step) => sprite(`bl${el}|${step}`, 88, 88, (p) => {
    const C = EL[el], R = Spell.BURST_R * PPU, hole = [0, 0.3, 0.55, 0.72, 0.84, 0.92][step] * R, out = [0.72, 0.9, 1, 1, 1, 1][step] * R;
    p.each((x, y) => {
      const d = Math.hypot(x, y) + (hash(x >> 2, y >> 2) - 0.5) * 7;
      if (d > out || d < hole) return null;
      if (step > 2 && hash(x, y + step) < (step - 2) * 0.2) return null;
      return d > out - 4 ? C[1] : d > (out + hole) / 2 ? C[2] : C[3];
    });
  });

  // The circle under a caster. Origin is the ring, shape the figure, path the line, element the colour.
  function sigil(runes) {
    return sprite("sg" + runes.join(""), 60, 60, (p) => {
      const [o, sh, way, el] = runes, C = EL[el || 0], R = 1.3;
      const ring = (r, w) => p.each((x, y) => (Math.abs(Math.hypot(x, y) - r) < w ? C[1] : null));
      if (o) ring(R * PPU, 1.1);
      if (o === 1) ring(R * PPU - 4, 0.6);
      if (o === 2) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; for (let k = -2; k <= 2; k++) p.disc(Math.cos(a + k * 0.07) * (R * PPU + 5 - Math.abs(k) * 2), Math.sin(a + k * 0.07) * (R * PPU + 5 - Math.abs(k) * 2), 0.8, C[1]); }
      if (o === 3) for (const x of [-R * PPU, R * PPU]) { p.disc(x, 0, 4, C[1]); p.disc(x, 0, 2, C[0]); }
      if (o === 4) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; p.line(Math.cos(a) * 16, Math.sin(a) * 16, Math.cos(a) * 25, Math.sin(a) * 25, C[1], 2); }
      if (sh) p.path(shape(sh, sh === 4 ? 0.7 : 0.95), sh === 3 ? -TAU / 4 : 0, (x, y) => (el || (x + y) & 1 ? C[1] : C[2]));
      if (way) {
        const line = path((c) => {
          for (let i = 0; i <= 48; i++) {
            const k = i / 48, x = -1.1 + 2.2 * k;
            if (way === 1) c.lineTo(x, 0);
            if (way === 2) c.lineTo(x, 0.34 * Math.sin(k * TAU * 1.5));
            if (way === 3) c.lineTo(1.05 * k * Math.cos(k * TAU * 2), 1.05 * k * Math.sin(k * TAU * 2));
            if (way === 4) c.lineTo(x, 0.36 * (Math.abs(((k * 3 + 0.25) % 1) * 4 - 2) - 1));
          }
        });
        p.path(line, 0, C[0], 0.3);
        p.path(line, 0, C[3], 0.13);
      }
      p.outline(C[0]);
    });
  }

  // ---- marks on the floor: [edge, body, fleck] ----
  const GROUND = {
    1: ["#e6f7ff", "#3f8ae6", "#7cc0f5"], 2: ["#3a1c1c", "#8a3a1e", "#c2561f"], 3: ["#173b2c", "#1f6b3f", "#2f8a4a"],
    4: ["#3a1f63", "#6b3fa8", "#8a5fc9"], 5: ["#fff7b0", "#3569c9", "#6fa8f0"],
  };
  const pool = (el, r, inner) => sprite(`po${el}|${r}|${inner}`, r * 2 + 5, r * 2 + 5, (p) => p.each((x, y) => {
    const d = Math.hypot(x, y);
    if (d > r + (inner ? 0.3 : 1.6)) return null;
    return inner ? (hash(x * 3 + r, y * 5) < 0.12 ? GROUND[el][2] : GROUND[el][1]) : GROUND[el][0];
  }));
  const flame = (f) => sprite("fire" + f, 14, 20, (p) => {
    const lean = [0, 1, 0, -1][f], tall = [11, 13, 12, 14][f];
    for (let y = 0; y < tall; y++) {
      const k = y / tall, w = 4.6 * Math.sqrt(1 - k) * (0.75 + 0.35 * Math.sin(k * 5 + f)), x = lean * k * 2.5;
      for (let i = -w; i <= w; i++) p.set(x + i, 4 - y, Math.abs(i) < w * 0.35 && k < 0.6 ? "#fff6c9" : Math.abs(i) < w * 0.7 && k < 0.8 ? "#ffd257" : "#f0692a");
    }
    p.outline("#a3241c");
  }, 7, 14);
  const bramble = (k) => sprite("br" + k, 24, 22, (p) => {
    const a = k * 1.9;
    for (let i = 0; i < 26; i++) { const q = a + i * 0.2, r = 8 - i * 0.18; p.rect(Math.round(Math.cos(q) * r), Math.round(Math.sin(q) * r * 0.85), 2, 2, i % 5 < 3 ? "#4fbf52" : "#96e069"); }
    for (let i = 0; i < 4; i++) { const q = a + i * 1.4, r = 8 - i * 1.1, x = Math.round(Math.cos(q) * r), y = Math.round(Math.sin(q) * r * 0.85) - 2; p.rect(x, y, 3, 2, "#b8ee6a"); }
    p.outline("#123024");
    if (k % 3 === 0) { p.rect(-2, -2, 4, 4, "#e25aa0"); p.rect(-1, -1, 2, 2, "#ffd6e8"); }
  });
  const spark = (k) => sprite("sp" + k, 26, 26, (p) => {
    let x = -9, y = Math.round((hash(k, 1) - 0.5) * 14);
    for (let i = 1; i <= 5; i++) { const nx = -9 + i * 4, ny = Math.round((hash(k, i + 1) - 0.5) * 18); p.line(x, y, nx, ny, "#fff27a", 2); x = nx; y = ny; }
    p.outline("#a86a1c");
  });
  const glint = (k) => sprite("gl" + k, 14, 6, (p) => { p.rect(-5 + k, -1, 7 - k, 1, "#d4f1ff"); p.rect(-2, 1, 5 - (k >> 1), 1, "#a9e0ff"); });
  const logs = (k) => sprite("log" + k, 26, 40, (p) => { // hardened vines: a clump of thick stakes
    for (const [x, y, h] of [[-6, -3, 14], [4, -4, 17], [-1, 1, 15 + (k % 3)], [-8, 4, 11], [7, 4, 13]]) {
      p.rect(x - 2, y - h, 6, h + 3, "#8f5a2f"); p.rect(x - 2, y - h, 2, h + 3, "#bd8246"); p.rect(x + 2, y - h, 2, h + 3, "#5e3722");
      p.rect(x - 1, y - h - 2, 4, 2, "#e6bf7c"); p.rect(x, y - h - 3, 2, 1, "#f6dea6");
      for (let j = -h; j < 3; j++) { p.set(x - 3, y + j, INK); p.set(x + 4, y + j, INK); }
    }
    p.rect(-9, -5, 18, 2, "#4f9440"); p.rect(-6, -4, 4, 2, "#96e069"); p.rect(2, -6, 5, 2, "#96e069"); p.rect(-9, 1, 17, 2, "#357038");
    p.outline(INK);
  }, 13, 28);
  const puff = (r, layer) => sprite(`pf${r}|${layer}`, r * 2 + 6, r * 2 + 6, (p) => {
    if (!layer) p.disc(0, 0, r + 1.6, "#6f7f9c");
    if (layer === 1) p.ellipse(0, 0, r, r, (u, v) => (v > 0.45 ? "#b4c4d8" : "#dbe6f0"));
    if (layer === 2) p.disc(-r * 0.15, -r * 0.25, r * 0.62, "#ffffff");
  });
  const star = (k) => sprite("star" + k, 9, 9, (p) => { p.rect(-1, -3, 2, 7, "#ffe06a"); p.rect(-3, -1, 7, 2, "#ffe06a"); p.rect(-1, -1, 2, 2, "#ffffff"); p.outline("#8c4a16"); });
  const ring = (r, c) => sprite(`ri${r}|${c}`, r * 2 + 6, r * 2 + 6, (p) => p.each((x, y) => (Math.abs(Math.hypot(x, y) - r) < 1 ? c : null)));
  const crack = (a) => { const d = fine(a); return sprite("cr" + d, 64, 64, (p) => {
    for (let j = -2; j <= 2; j++) { const q = (d / FINE) * TAU + j * 0.5, n = 26 - Math.abs(j) * 5; let x = 0, y = 0; for (let i = 1; i <= 4; i++) { const nx = Math.cos(q + (hash(i, j + 5) - 0.5) * 0.5) * (n * i) / 4, ny = Math.sin(q + (hash(i, j + 5) - 0.5) * 0.5) * (n * i) / 4; p.line(x, y, nx, ny, INK, i < 3 ? 2 : 1); x = nx; y = ny; } }
  }); };

  Spell.Art = { blast, KNIGHTS, EL, DIRS, dirOf, knight, knightKey, cape, sword, glove, shadow, slash, warning, bolt, sigil, pool, flame, bramble, spark, glint, logs, puff, star, ring, crack, flat };
})();
