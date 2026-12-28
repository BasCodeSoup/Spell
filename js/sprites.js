// Everything that moves: the fighters, their weapons, the spells and what they leave behind.
// Fighters are modelled as simple round forms and shaded per pixel, so they can face any way.
(function () {
  const Spell = window.Spell, { PPU, sprite, flat, hash, path } = Spell.Pixels;
  const { MOVES, BODY_R } = Spell, INK = Spell.Scene.INK, TAU = Math.PI * 2;

  // The two sides: red and blue. Cloth is always in the colour of the side.
  const SIDES = [
    { // steel helm, long red plume running front to back
      cloth: ["#7d1a2e", "#b3283a", "#dc4540", "#f47a5c"], metal: ["#5d6379", "#8d95a8", "#c3cad4", "#f3f5f2"],
      plume: ["#8c1c30", "#d63a3c", "#ff7d5e"], trim: "#e8b84a", mark: "#fbeecb", fan: false, slash: "#ffd3c4", rim: "#d8433f",
    },
    { // dark iron helm with brass, a blue fan standing from ear to ear
      cloth: ["#1b2f6e", "#27509f", "#3f82d8", "#7db9f2"], metal: ["#2b3046", "#434b66", "#667191", "#a3b0c9"],
      plume: ["#23479a", "#3f8ae6", "#9adcff"], trim: "#f0c65a", mark: "#f0c65a", fan: true, slash: "#c4e6ff", rim: "#2f6fd0",
    },
  ];
  // A look is a side and a hero together: side + 2 * hero, in the order of Spell.HEROES.
  const KNIGHTS = [0, 1, 2, 3, 4].flatMap((hero) => SIDES.map((c) => Object.assign({ hero }, c, hero ? { fan: false } : null)));
  KNIGHTS.forEach((K) => { K.weapon = K.hero; K.caped = K.hero !== 3; });
  const SKIN = ["#a5603f", "#cf8a5c", "#efb886", "#ffd9ae"], WOOD = ["#4a2f26", "#7a4a2b", "#a86f3f", "#d09a5c"];
  const DARK = ["#2d2440", "#3b3052", "#52446e", "#6d5d8c"];
  const FUR = ["#3f2b2a", "#664436", "#8f6446", "#b98b62"], GINGER = ["#7c2f16", "#b34d1c", "#dc7a2c", "#f5a94e"], WHITE = ["#8f8ca0", "#c4c3cf", "#ecebea", "#ffffff"];
  // dark, main, light, spark
  const EL = {
    0: ["#4a4560", "#f6f0dc", "#b9b2c8", "#ffffff"],
    1: ["#1f3f94", "#3f8ae6", "#a9e0ff", "#ffffff"],
    2: ["#8c1f1c", "#f0692a", "#ffd257", "#fff6c9"],
    3: ["#1f4d33", "#3fa045", "#b8ee6a", "#f4ffd0"],
    4: ["#5a2f96", "#f7d93a", "#fff7b0", "#ffffff"],
    // frost, blood, stone and storm
    11: ["#3f7391", "#9fd8e8", "#e2f7fb", "#ffffff"], 12: ["#4a0f24", "#b3223f", "#e8657a", "#ffd3d3"],
    13: ["#46372c", "#94795a", "#c9b08a", "#efe2c4"], 14: ["#27306e", "#6f86e8", "#c0d0ff", "#ffffff"],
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
    const [w, h, ox, oy] = KNIGHTS[who].box || [72, 80, 36, 62], own = Spell.Skins && Spell.Skins.frame(KNIGHTS[who].name, dir, step);
    if (own) return own;
    if (KNIGHTS[who].paint) return sprite(knightKey(who, dir, step), w, h, (p) => { // adventurer and monsters
      const a = (dir / DIRS) * TAU;
      KNIGHTS[who].paint(p, KNIGHTS[who], a, Math.cos(a), Math.sin(a), [0, 1, 0, -1, 0][step], step === 2 || step === 4 ? -1 : 0);
      p.outline(INK);
    }, ox, oy);
    return sprite(knightKey(who, dir, step), 44, 52, (p) => {
      const K = KNIGHTS[who], a = (dir / DIRS) * TAU, fx = Math.cos(a), fy = Math.sin(a);
      const swing = [0, 1, 0, -1, 0][step], bob = step === 2 || step === 4 ? -1 : 0;
      if (K.hero) return other(p, K, a, fx, fy, swing, bob);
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
    }, 22, 40);
  }

  // The others share the way a knight stands and walks, and differ in body, head and outline.
  function other(p, K, a, fx, fy, swing, bob) {
    const SORCERER = 1, TRICKSTER = 2, MONK = 3, hero = K.hero, wild = hero > MONK;
    const by = -3 + bob, hy = -13 + bob, r = hero === MONK ? 6.6 : 7;
    const at = (d, e, k) => { // a spot on the head, or k times as far out, and whether it is on the near side
      const gx = Math.cos(e) * Math.cos(a + d), gy = Math.cos(e) * Math.sin(a + d), up = Math.sin(e);
      return [gx * r * k, hy + (gy * sT - up * cT) * r * k, gy * cT + up * sT];
    };
    const lit = (C) => (u, v) => C[v + u * 0.6 < -0.4 ? 3 : v > 0.45 ? 1 : 2];
    // dots: [x, y, near, size, colours]; those behind the head are drawn before it
    const dots = [], show = (near) => { for (const [x, y, z, q, C] of dots) if ((z > -0.05) === near) p.disc(x, y, q, lit(C)); };

    if (hero === SORCERER) { // a robe down to the ground
      p.each((x, y) => {
        const k = (y + 4 - bob) / 10, w = 5.2 + k * 2.6 + (swing && k > 0.7 ? 0.6 : 0);
        if (k < 0 || k > 1 || Math.abs(x) > w) return null;
        return k > 0.84 ? K.trim : K.cloth[(x + 20 + swing) % 4 < 1 ? 0 : x < -2 ? 2 : 1];
      });
    } else for (const s of [-1, 1]) {
      const x = -fy * 3 * s + fx * 2.6 * swing * s, y = 4 + fx * 1.2 * s + fy * 2 * swing * s;
      p.rect(Math.round(x) - 2, Math.round(y) - 3, 4, 5, hero === MONK ? SKIN[1] : wild ? FUR[1] : hero === TRICKSTER ? K.cloth[s > 0 ? 0 : 2] : K.metal[1]);
      p.rect(Math.round(x) - 2, Math.round(y), 4, 2, hero === TRICKSTER ? K.trim : "#4a2f26");
    }
    const wide = wild ? 7.4 : hero === TRICKSTER ? 5.4 : 5.9;
    ball(p, 0, by, wide, 6.2, a, (d, e, l, u, v) => {
      const side = Math.abs(d);
      if (v > 0.42 && v < 0.64) return side < 0.25 ? K.trim : hero === MONK ? "#4a2f26" : "#5a3a28";
      if (hero === SORCERER) return side < 0.16 ? K.trim : K.cloth[l];
      if (hero === TRICKSTER) return d > 0 ? DARK[l] : K.cloth[l];
      if (hero === MONK) return d > 0.35 && d < 2.6 && v < 0.35 ? SKIN[l] : side < 0.5 && v > -0.15 && v < 0.08 ? WOOD[1] : K.cloth[l];
      if (v > 0.6) return FUR[l];
      return Math.abs(d - v * 0.9) < 0.2 ? K.cloth[2] : Math.abs(d + v * 0.9) < 0.2 ? K.cloth[1] : SKIN[l]; // crossed straps on a bare chest
    });
    for (const s of [-1, 1]) {
      const big = wild ? 3.6 : 2.3, C = wild ? FUR : hero === MONK ? (s > 0 ? SKIN : K.cloth) : hero === TRICKSTER ? (s > 0 ? DARK : K.cloth) : K.cloth;
      p.disc(-fy * (wide - 0.1) * s, by - 2 + fx * 2.4 * s, big, lit(C));
    }

    if (hero === TRICKSTER) { // a fool's cap: three floppy points with bells
      for (const [d, C] of [[1.45, DARK], [-1.45, K.cloth], [Math.PI, K.plume.concat(K.plume[2])]]) for (let j = 0; j <= 9; j++) {
        const k = j / 9, [x, y, z] = at(d, 1.05 - k * 0.95, 0.95 + k * 1.0);
        dots.push([x, y + k * k * 3, z, j === 9 ? 2.1 : 3.3 - k * 1.5, j === 9 ? ["#8a5a1c", "#e8b84a", "#ffd257", "#fff6c9"] : C]);
      }
    }
    if (hero === MONK) for (const s of [-0.22, 0.22]) for (let j = 0; j < 6; j++) { const [x, y, z] = at(Math.PI + s, 0.2 - j * 0.09, 1.05 + j * 0.2); dots.push([x, y + j * 0.5, z, 1.3, K.cloth]); }
    if (wild) for (const s of [-1, 1]) for (let j = 0; j <= 9; j++) { const k = j / 9, [x, y, z] = at((s * Math.PI) / 2, 0.35 + k * 0.62, 1 + Math.sin(k * 2.2) * 0.75); dots.push([x, y - k * k * 3, z + 0.02, 2.5 - k * 1.6, ["#8d7a5c", "#cbb88e", "#efe3bf", "#fffbe6"]]); }
    if (wild) for (let j = -4; j <= 4; j++) { const [x, y, z] = at(Math.PI + j * 0.3, -0.35, 1.08); dots.push([x, y + 1, z, 2.4, GINGER]); }
    show(false);
    ball(p, 0, hy, r, r, a, (d, e, l) => {
      const side = Math.abs(d), eye = side > 0.22 && side < 0.52 && e > -0.12 && e < 0.2;
      if (hero === SORCERER) return eye ? INK : side < 1.05 && e < -0.12 ? WHITE[l] : side < 1.2 ? SKIN[l] : WHITE[Math.max(0, l - 1)];
      if (hero === TRICKSTER) {
        if (e > 0.32 || side > 1.25) return d > 0 ? DARK[l] : K.cloth[l];
        return eye ? INK : e < -0.3 && e > -0.48 && side < 0.45 ? "#b3283a" : WHITE[Math.max(1, l)]; // a white mask that smiles
      }
      if (hero === MONK) return e > 0.24 && e < 0.52 ? K.cloth[Math.max(1, l)] : eye ? INK : SKIN[l];
      if (e > 0.3) return e < 0.48 ? K.trim : K.cloth[l];
      return eye ? INK : side < 1.1 && e > -0.2 ? SKIN[l] : GINGER[l];
    });
    show(true);
    if (wild) for (let j = 0; j < 5; j++) { const [x, y, z] = at(0, -0.55, 1.05 + j * 0.09); if (z > -0.4) p.disc(x, y + j * 0.9, 3 - j * 0.45, lit(GINGER)); }
    if (hero === SORCERER) {
      const [bx, , bz] = at(0, -0.5, 1);
      if (bz > -0.5) for (let j = 0; j < 6; j++) p.disc(bx * 0.8, hy + 3.4 + j * 1.2 + fy, 3.1 - j * 0.42, lit(WHITE)); // the beard
      p.ellipse(0, hy - 2.6, 11, 6, (u, v) => K.cloth[u * 0.5 + v > 0.35 ? 0 : u * 0.6 + v < -0.3 ? 3 : 1]); // the brim
      for (let j = 0; j <= 15; j++) { // the tall point, bent backwards
        const k = j / 15, q = 6.4 * (1 - k) + 0.7, x = -fx * k * k * 7, y = hy - 4 - k * 14 - fy * k * k * 3;
        p.ellipse(x, y, q, q * 0.62, (u, v) => (j > 1 && j < 4 ? K.trim : K.cloth[u < -0.35 ? 3 : u > 0.4 ? 0 : 2]));
      }
    }
    p.outline(INK);
  }

  // ---- the adventurer and the monsters ----
  const BONE = ["#8d8068", "#c2b594", "#e6dcc0", "#fffbea"], IRON = SIDES[1].metal, ORCS = ["#2f5a2c", "#4a7f35", "#6fa544", "#9ccb62"], HAIRS = ["#4a2a1c", "#6f4128", "#946038", "#b98550"];
  const FUR0 = FUR, DARK0 = DARK;
  const lit = (C) => (u, v) => C[v + u * 0.6 < -0.4 ? 3 : v > 0.45 ? 1 : 2];
  const spot = (a, hy, r) => (d, e, k) => { const gx = Math.cos(e) * Math.cos(a + d), gy = Math.cos(e) * Math.sin(a + d), up = Math.sin(e); return [gx * r * k, hy + (gy * sT - up * cT) * r * k, gy * cT + up * sT]; };
  function legs(p, z, fx, fy, swing, wide, main, shoe) {
    for (const s of [-1, 1]) {
      const x = -fy * 3 * z * s + fx * 2.6 * swing * s, y = 4 + fx * 1.2 * s + fy * 2 * swing * s, w = Math.round(wide * z);
      p.rect(Math.round(x - w / 2), Math.round(y) - Math.round(3 * z), w, Math.round(5 * z), main); p.rect(Math.round(x - w / 2), Math.round(y), w, 2, shoe);
    }
  }
  function traveller(p, K, a, fx, fy, swing, bob) {
    const HAIR = K.hair || HAIRS, { head, body, feet } = K.wear, by = -3 + bob, hy = -12.6 + bob, r = 6.8, C = K.cloth, robe = body === "robe";
    if (robe) p.each((x, y) => { const k = (y + 4 - bob) / 10, w = 5 + k * 2.6; return k < 0 || k > 1 || Math.abs(x) > w ? null : k > 0.84 ? K.trim : C[(x + 20 + swing) % 4 < 1 ? 0 : x < -2 ? 2 : 1]; });
    else legs(p, 1, fx, fy, swing, 4, feet === "greaves" ? K.metal[2] : "#6b4a33", feet ? "#3a2620" : "#4a2f26");
    ball(p, 0, by, 6, 6.2, a, (d, e, l, u, v) => {
      const side = Math.abs(d);
      if (v > 0.42 && v < 0.64) return side < 0.25 ? K.trim : "#5a3a28";
      if (body === "mail") return side < 0.5 ? C[l] : (Math.round(u * 6) + Math.round(v * 6)) & 1 ? K.metal[l] : K.metal[Math.max(0, l - 1)];
      if (body === "jerkin") return side < 0.12 ? "#3a2620" : WOOD[l];
      return side < 0.14 && !robe ? "#f2e3bd" : C[l];
    });
    for (const s of [-1, 1]) p.disc(-fy * 6 * s, by - 2 + fx * 2.4 * s, 2.3, lit(body === "mail" ? K.metal : body === "jerkin" ? WOOD : C));
    const at = spot(a, hy, r), back = at(Math.PI, 0.1, 0.75);
    if (!head && back[2] < 0) p.disc(back[0], back[1], 5, lit(HAIR));
    ball(p, 0, hy, r, r, a, (d, e, l) => {
      const side = Math.abs(d), eye = side > 0.22 && side < 0.5 && e > -0.12 && e < 0.2;
      if (head === "hood") return side < 1 && e < 0.42 ? (eye ? INK : K.mask && e < 0 ? K.mask[l] : e > 0.2 ? SKIN[0] : SKIN[l]) : side < 1.15 && e < 0.55 ? K.trim : C[l];
      if (head === "circlet" && e > 0.3 && e < 0.44) return side < 0.12 ? "#a9e0ff" : K.trim;
      if (head === "helm") return e > 0.28 || side > 1.35 || (side < 0.09 && e > -0.2) ? (e > 0.28 && e < 0.44 ? K.trim : K.metal[l]) : eye ? INK : SKIN[l];
      if (K.mask && e < -0.02 && side < 1.5) return K.mask[l]; // a cloth over mouth and nose
      return e > 0.42 || side > 1.3 ? HAIR[l] : eye ? INK : SKIN[l];
    });
    if (head === "hood") { const q = at(Math.PI, 0.7, 1.15); p.disc(q[0], q[1], 2.6, lit(C)); }
    if (!head) for (const j of [-0.5, 0, 0.5]) { const q = at(j, 0.85, 1.02); p.disc(q[0], q[1], 2.2, lit(HAIR)); }
    if (K.ears) { for (const s of [-1, 1]) for (let j = 0; j < 6; j++) { const [x, y] = at((s * Math.PI) / 2, 0.1 + j * 0.07, 0.95 + j * 0.13); p.disc(x, y, 1.7 - j * 0.24, lit(SKIN)); } if (K.crown) band(p, at, K.trim); return; }
    if (K.mask) { if (K.feathers) for (const s of [-1, 1]) for (let j = 0; j < 6; j++) { const [x, y] = [-fy * s * (6 + j) - fx * j * 0.6, by - 4 - Math.sin(j * 0.6) * 3 + j * 0.8]; p.disc(x, y, 2.6 - j * 0.25, lit(BLACK)); } if (K.crown) band(p, at, K.trim); return; }
    const sx = -fx * 3; p.ellipse(sx * 0.3, hy + 6.6, 5, 2, lit(["#7d1a2e", "#b3283a", "#dc4540", "#f47a5c"])); // the red scarf that marks you
  }
  const band = (p, at, c) => { for (let j = 0; j < 16; j++) { const [x, y, z] = at((j / 16) * TAU, 0.55, 1.05); if (z > -0.1) { p.rect(Math.round(x), Math.round(y) - 2, 2, 3, c); if (j % 2) p.set(x, y - 3, "#fff6c9"); } } }; // a crown
  function horned(p, K, at, z) { for (const s of [-1, 1]) for (let j = 0; j <= 10; j++) { const k = j / 10, [x, y] = at((s * Math.PI) / 2, 0.45 + k * 0.5, 0.95 + Math.sin(k * 2) * 0.85); p.disc(x, y - k * k * 6 * z, (2.5 - k * 1.7) * z, lit(K.horns)); } }
  function bones(p, K, a, fx, fy, swing, bob) {
    const z = K.size, by = -4 * z + bob, hy = -13.5 * z + bob, r = 6 * z, at = spot(a, hy, r), plate = K.plate;
    legs(p, z, fx, fy, swing, plate ? 4 : 2, plate ? IRON[1] : BONE[2], plate ? IRON[0] : BONE[1]);
    ball(p, 0, by, 5.6 * z, 6 * z, a, (d, e, l, u, v) => {
      const side = Math.abs(d);
      if (plate) return side < 0.2 ? K.trim : v > 0.4 && v < 0.6 ? "#3a2620" : K.cloth && side < 0.7 ? K.cloth[l] : IRON[l];
      if (v > 0.5) return "#5a3a28";
      return side < 0.12 || Math.floor((v + 1) * 4.2) % 2 ? BONE[l] : "#3a3040"; // ribs
    });
    for (const s of [-1, 1]) p.disc(-fy * 5.8 * z * s, by - 2 * z + fx * 2.2 * s, (plate ? 2.9 : 1.8) * z, lit(plate ? IRON : BONE));
    ball(p, 0, hy, r, r * 0.96, a, (d, e, l) => {
      const side = Math.abs(d);
      if (side > 0.17 && side < 0.68 && e > -0.12 && e < 0.32) return side > 0.32 && side < 0.52 && e > 0 && e < 0.2 ? K.eye : "#1d1422";
      if (side < 0.1 && e < -0.12 && e > -0.32) return "#1d1422";
      if (plate && (e > 0.36 || side > 1.2)) return e < 0.52 && e > 0.36 ? K.trim : IRON[l];
      if (e < -0.45 && side < 0.7) return Math.floor(d * 9 + 20) % 2 ? "#3a3040" : BONE[l]; // teeth
      return BONE[Math.max(1, l)];
    });
    if (K.horns) for (const s of [-1, 1]) for (let j = 0; j <= 9; j++) { const k = j / 9, [x, y] = at((s * Math.PI) / 2, 0.4 + k * 0.7, 1 + Math.sin(k * 2.2) * 0.8); p.disc(x, y - k * k * 4, 2.4 - k * 1.6, lit(IRON)); }
  }
  function orc(p, K, a, fx, fy, swing, bob) {
    const ORC = K.skin || ORCS, FUR = K.fur || FUR0, DARK = K.hair || DARK0;
    const z = K.size, by = -4 * z + bob, hy = -13 * z + bob, r = 6.4 * z, at = spot(a, hy, r);
    if (K.wings) for (const s of [-1, 1]) for (let j = 0; j <= 14; j++) { const k = j / 14, x = -fx * 6 * k * z - fy * s * (4 + k * 20) * z, y = by - 6 * z - fy * 5 * k * z + fx * s * 6 * k * z - Math.sin(k * 2.6) * 12 * z; for (let d = 0; d < (3 + (1 - Math.abs(k - 0.45)) * 11 - (j % 4) * 2) * z; d++) p.set(x, y + d, K.wings[d < 2 ? 2 : j % 4 === 0 ? 0 : 1]); }
    if (K.robe) p.each((x, y) => { const k = (y / z + 5) / 11, w = (5.6 + k * 2.6) * z; return k < 0 || k > 1 || Math.abs(x) > w ? null : k > 0.86 ? K.trim : K.robe[(x + 20 + swing) % 4 < 1 ? 0 : x < -2 ? 2 : 1]; });
    else legs(p, z, fx, fy, swing, 4.6, ORC[1], "#3a2620");
    ball(p, 0, by, 7.4 * z, 6.6 * z, a, (d, e, l, u, v) => {
      const side = Math.abs(d);
      if (K.robe) return side < 0.2 ? K.trim : K.robe[l];
      if (v > 0.35) return v < 0.52 ? "#3a2620" : FUR[l];
      return Math.abs(d - v * 0.9) < 0.22 ? "#5a3a28" : K.iron && side > 0.9 ? IRON[l] : ORC[l];
    });
    for (const s of [-1, 1]) p.disc(-fy * 7.2 * z * s, by - 2 * z + fx * 2.6 * s, 3.3 * z, lit(K.iron ? IRON : s > 0 ? FUR : ORC));
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const [x, y] = at((s * Math.PI) / 2, 0.1 + j * 0.06, 1 + j * 0.12); p.disc(x, y, 2.2 * z - j * 0.35, lit(ORC)); } // ears
    ball(p, 0, hy, r, r * 0.95, a, (d, e, l) => {
      const side = Math.abs(d);
      if (side > 0.2 && side < 0.5 && e > 0 && e < 0.2) return K.eye || "#ffd257";
      if (side < 0.62 && e >= 0.2 && e < 0.34) return ORC[0]; // a heavy brow
      if (!K.plain && side > 0.28 && side < 0.46 && e < -0.2 && e > -0.55) return "#fff6dc"; // tusks
      if (side < 0.5 && e < -0.28 && e > -0.42) return K.skin ? INK : "#23351f";
      if (K.iron && !K.skin && side > 0.55 && side < 0.8 && e < 0.1 && e > -0.4) return "#c8363a"; // war paint
      return K.iron && e > 0.45 ? IRON[l] : ORC[l];
    });
    if (K.snout) for (let j = 0; j < 4; j++) { const [x, y, w] = at(0, -0.32, 0.85 + j * 0.13); if (w > -0.3) { p.disc(x, y, (3.4 - j * 0.3) * z, lit(K.snout)); if (j === 3) { p.set(x - 1, y, INK); p.set(x + 1, y, INK); if (w > 0.4) p.rect(Math.round(x) - 1, Math.round(y) + 2, 3, 1, "#e8b84a"); } } }
    if (K.horns) horned(p, K, at, z);
    if (K.crown) band(p, at, K.trim);
    if (!K.iron && !K.bald) for (let j = 0; j < 5; j++) { const [x, y] = at(Math.PI, 1.3 - j * 0.3, 1.1 + j * 0.1); p.disc(x, y, 2.4 - j * 0.25, lit(DARK)); }
  }
  // A spider: eight legs, a round back behind and a small head in front.
  function spider(p, K, a, fx, fy, swing, bob) {
    const z = K.size, C = K.skin;
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
      const q = a + s * (0.55 + j * 0.62), step = swing * (j % 2 ? 1 : -1) * s * 1.6, kx = Math.cos(q) * 8.5 * z, ky = Math.sin(q) * 6 * z - 5 * z, x = Math.cos(q) * 14 * z + fx * step, y = Math.sin(q) * 10 * z + fy * step + 3;
      p.line(0, -3 * z, kx, ky - 1, C[1], z > 1.3 ? 3 : 2); p.line(kx, ky - 1, x, y, C[0], z > 1.3 ? 2 : 1); p.disc(kx, ky - 1, 1.1 * z, C[2]);
    }
    const back = () => p.ellipse(-fx * 7 * z, -5 * z - fy * 4.5 * z + bob, 7.6 * z, 6.8 * z, (u, v) => (Math.abs(u) < 0.16 + 0.1 * Math.sin(v * 9) && v < 0.5 ? K.mark : (Math.round(u * 5) + Math.round(v * 5)) % 5 === 0 ? C[0] : lit(C)(u, v)));
    const front = () => {
      const x = fx * 4 * z, y = -4 * z + fy * 3 * z + bob;
      p.ellipse(x, y, 4.8 * z, 4.2 * z, lit(C));
      if (K.crown) for (const j of [-3, 0, 3]) p.rect(Math.round(x + j * z), Math.round(y - 5 * z), 2, 3, K.trim);
      if (fy > -0.75) for (const [i, j] of [[-2, 0], [2, 0], [-1, -2], [1, -2]]) p.rect(Math.round(x + (i * -fy + 2.4 * fx) * z), Math.round(y + (j * 0.6 + 0.4) * z), z > 1.3 ? 2 : 1, z > 1.3 ? 2 : 1, K.eye);
    };
    if (fy > 0) { back(); front(); } else { front(); back(); }
  }
  // An animal on four legs: wolf, boar or bear. long: how stretched it is; snout: how far its nose reaches;
  // tail: its length; ruff: thick fur on neck and back; tusks.
  function beast(p, K, a, fx, fy, swing, bob) {
    const z = K.size, C = K.skin, at = (f, s, up) => [(fx * f - fy * s) * z, (fy * f + fx * s) * 0.66 * z - up * z + bob];
    const leg = (f, s, k) => { const [x, y] = at(f + swing * k * 1.7, s, 0); p.rect(Math.round(x - 1.4 * z), Math.round(y - 5 * z), Math.max(2, Math.round(2.8 * z)), Math.round(7 * z), C[1]); p.rect(Math.round(x - 1.6 * z), Math.round(y + 1 * z), Math.max(3, Math.round(3.4 * z)), 2, C[0]); };
    const back = [() => leg(-K.long * 0.8, -2.8, 1), () => leg(-K.long * 0.8, 2.8, -1)], fore = [() => leg(K.long * 0.7, -2.8, -1), () => leg(K.long * 0.7, 2.8, 1)];
    const tail = () => { for (let j = 0; j <= 8; j++) { const k = j / 8, [x, y] = at(-K.long - 2 - k * K.tail, swing * k * 0.8, 8 - k * 4); p.disc(x, y, (2.6 - k * 1.1) * z, lit(C)); } };
    const trunk = () => { for (let j = 0; j <= 8; j++) { const k = j / 8, [x, y] = at(-K.long + k * K.long * 2, 0, 7 + Math.sin(k * 3) * (K.hump || 0.6)); p.ellipse(x, y, (4.6 + k * 1.2) * z, (4.4 + k * 1.1) * z, (u, v) => (v > 0.45 && K.belly ? K.belly : lit(C)(u, v))); } };
    const mane = () => { if (K.ruff) for (let j = 0; j <= 6; j++) { const [x, y] = at(K.long * (0.95 - j * 0.24), 0, 11.6 - j * 0.35); p.disc(x, y, (2.6 - j * 0.18) * z, lit(K.ruff)); } };
    const head = () => {
      const [x, y] = at(K.long + 4.5, 0, 10);
      for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const [u, v] = at(K.long + 3, s * 3.2, 13 + j * (K.ears || 1.3)); p.disc(u, v, (1.9 - j * 0.35) * z, C[j < 2 ? 1 : 2]); }
      p.ellipse(x, y, 4.7 * z, 4.3 * z, lit(C));
      if (fy > -0.75) for (let j = 0; j <= 4; j++) { const k = j / 4, [u, v] = at(K.long + 7 + k * K.snout, 0, 8.6 - k * 0.6); p.disc(u, v, (2.9 - k * 0.9) * z, lit(K.muzzle || C)); if (j === 4) p.rect(Math.round(u) - 1, Math.round(v) - 1, 3, 2, INK); }
      if (fy > -0.6) for (const s of [-1, 1]) { const [u, v] = at(K.long + 7, s * 2.6, 11.4); if (fy > 0.35 || s * fx > 0 || Math.abs(fx) < 0.3) p.rect(Math.round(u) - 1, Math.round(v), 2, 2, K.eye); if (K.tusks) for (let j = 0; j < 4; j++) { const [q, r] = at(K.long + 9, s * (2.6 + j * 0.3), 6.6 + j); p.rect(Math.round(q), Math.round(r), 2, 2, "#efe7cc"); } }
    };
    back.forEach((f) => f()); fore.forEach((f) => f());
    if (fy > 0) { tail(); trunk(); mane(); head(); } else { head(); trunk(); mane(); tail(); }
  }
  // A dwarf: hardly taller than wide, with a beard down to the belt.
  function dwarf(p, K, a, fx, fy, swing, bob) {
    const z = K.size, by = -2.5 * z + bob, hy = -10.5 * z + bob, r = 6.3 * z, at = spot(a, hy, r), C = K.cloth, M = K.metal, B = K.hair;
    legs(p, z, fx, fy, swing, 4.4, M[1], "#3a2620");
    if (K.robe) p.each((x, y) => { const k = (y / z + 4) / 9, w = (6.6 + k * 2) * z; return k < 0 || k > 1 || Math.abs(x) > w ? null : k > 0.84 ? K.trim : C[x < -2 ? 2 : 1]; });
    ball(p, 0, by, 7.6 * z, 6 * z, a, (d, e, l, u, v) => { const side = Math.abs(d); if (v > 0.36 && v < 0.56) return side < 0.24 ? K.trim : "#4a2f26"; return K.robe || side < 0.55 ? C[l] : (Math.round(u * 7) + Math.round(v * 6)) & 1 ? M[l] : M[Math.max(0, l - 1)]; });
    for (const s of [-1, 1]) p.disc(-fy * 7 * z * s, by - 1.6 * z + fx * 2.4 * s, 3.2 * z, lit(K.robe ? C : M));
    const beard = () => { for (let j = 0; j < 7; j++) { const [x, y, w] = at(0, -0.42, 0.95 + j * 0.03); if (w > -0.35) p.ellipse(x, y + j * 1.35 * z, (5 - j * 0.55) * z, 2.4 * z, lit(B)); } };
    if (fy < -0.2) beard();
    ball(p, 0, hy, r, r * 0.94, a, (d, e, l) => { const side = Math.abs(d), eye = side > 0.2 && side < 0.5 && e > -0.06 && e < 0.2; if (e > 0.26) return e < 0.42 ? K.trim : K.robe ? C[l] : M[l]; return eye ? INK : side < 0.95 && e > -0.14 ? (side < 0.14 ? SKIN[3] : SKIN[l]) : B[l]; });
    if (fy >= -0.2) { beard(); if (K.crown) { const [x, y] = at(0, -0.42, 1); p.rect(Math.round(x) - 2, Math.round(y + 7 * z), 5, 2, K.trim); } }
    if (K.horns) horned(p, K, at, z); if (K.crown) band(p, at, K.trim);
  }
  // The dragon: a long body with wings, a neck reaching forward and a tail behind.
  function dragon(p, K, a, fx, fy, swing, bob) {
    const C = K.skin, w = K.wings, at = (f, s, up) => [fx * f - fy * s, (fy * f + fx * s) * 0.72 - up + bob];
    const tail = () => { for (let j = 0; j <= 22; j++) { const k = j / 22, [x, y] = at(-14 - k * 26, Math.sin(k * 3 + swing * 0.4) * 7, 10 - k * 7); p.disc(x, y, 6 * (1 - k) + 1.2, lit(C)); if (j % 4 === 0) p.disc(x, y - 6 * (1 - k) - 1, 1.6, K.trim); } };
    const wing = (s) => { for (let j = 0; j <= 44; j++) { const k = j / 44, [x, y] = at(-2 - k * (10 + 20 * Math.abs(fx)), s * (6 + k * 34), 20 + Math.sin(k * 2.7) * 17), long = (8 + 20 * Math.sin(k * 2.9)) * (1 - ((j % 11) / 11) * 0.3); for (let d = 0; d < long; d++) p.set(x, y + d, d < 3 ? C[2] : j % 11 < 1 ? C[0] : w[d < long * 0.5 ? 1 : 0]); } };
    const neck = () => {
      for (let j = 0; j <= 12; j++) { const k = j / 12, [x, y] = at(12 + k * 13, 0, 14 + Math.sin(k * 2.2) * 12); p.disc(x, y, 6.4 - k * 1.8, lit(C)); if (j % 3 === 0 && fy < 0.5) p.disc(x, y - 6 + k * 2, 1.7, K.trim); }
      const [x, y] = at(28, 0, 23), [u, v] = at(35, 0, 20);
      for (const s of [-1, 1]) for (let j = 0; j < 9; j++) { const [hx, hy] = at(26 - j * 1.5, s * (4 + j * 0.5), 28 + j * 1.4); p.disc(hx, hy, 2 - j * 0.16, K.trim); }
      p.disc(x, y, 6.6, lit(C)); p.ellipse(u, v, 4.6, 3.8, lit(C));
      for (const s of [-1, 1]) { const [ex, ey] = at(31, s * 4, 25.5), [nx, ny] = at(38.5, s * 1.8, 21); if (fy > -0.6) { p.rect(Math.round(ex) - 1, Math.round(ey), 2, 2, K.eye); p.set(nx, ny, INK); } }
    };
    const legsOf = () => { for (const [f, s] of [[9, -8], [9, 8], [-10, -9], [-10, 9]]) { const [x, y] = at(f + swing * Math.sign(s) * Math.sign(f) * 2, s, 0); p.rect(Math.round(x) - 3, Math.round(y) - 7, 7, 9, C[1]); p.rect(Math.round(x) - 4, Math.round(y) + 1, 9, 2, K.trim); } };
    const body = () => { p.ellipse(0, -11 + bob, 13 + Math.abs(fx) * 5, 11 + Math.abs(fy) * 3, (u, v) => (v > 0.35 && fy > -0.3 ? w[(Math.round(v * 12) & 1) + 1] : (Math.round(u * 9) + Math.round(v * 9)) % 4 === 0 ? C[1] : lit(C)(u, v))); };
    legsOf();
    if (fy > 0) { tail(); body(); wing(-1); wing(1); neck(); } else { neck(); body(); wing(-1); wing(1); tail(); }
  }
  const foe = (more) => KNIGHTS.push(Object.assign({}, SIDES[1], { hero: 0, caped: false, slash: "#ffe2c4", rim: "#d8433f" }, more)) - 1;
  const LOOKS = {
    skeleton: foe({ paint: bones, size: 1, weapon: 2, glove: BONE, eye: "#ff7a4a" }),
    guard: foe({ paint: bones, size: 1.05, plate: true, weapon: 0, glove: IRON, eye: "#ff7a4a", trim: "#a8743f", cloth: null }),
    grave: foe({ paint: bones, size: 1.3, plate: true, horns: true, weapon: 0, glove: IRON, eye: "#9adcff", trim: "#9adcff", cloth: ["#2d1d4a", "#43296b", "#5f3d91", "#8a63bd"], caped: true }),
    orc: foe({ paint: orc, size: 1, weapon: 4, glove: ORCS }),
    brute: foe({ paint: orc, size: 1.32, iron: true, weapon: 4, glove: ORCS }),
  };
  const MOSS = ["#35473a", "#4e6650", "#6d8763", "#97a97b"], RED = ["#5a1a20", "#8a2a2c", "#b8483a", "#de7a52"], HIDE = ["#3a241c", "#5d3a29", "#825539", "#a97a52"], PALE = ["#5c6358", "#828a78", "#a8ad96", "#cdcfb6"];
  const GOLD = ["#8a6a2a", "#b8923c", "#dcb95a", "#f4dd94"], HORN = ["#6b5b45", "#a3906c", "#d3c39a", "#f3e9c8"], WOODS = ["#2c4a32", "#3f6843", "#5c8652", "#8cad6a"], BLACK = ["#1f1a26", "#322a3a", "#4a4052", "#6d6176"];
  const elven = (more) => foe(Object.assign({ paint: traveller, wear: { head: "", body: "", feet: "boots" }, ears: true, hair: GOLD, glove: SKIN, cloth: WOODS, trim: "#d9c58a", weapon: 2 }, more));
  const ROUGHS = ["#3a2f26", "#5a4632", "#7a6144", "#9c8060"], NIGHTS = ["#1c1a22", "#2c2a34", "#43404c", "#625e6c"], PLATES = ["#3f434c", "#626874", "#8b929e", "#bcc2ca"], COPPERY = ["#5a2a16", "#8a4220", "#b8622e", "#dc8c4c"], ASHEN = ["#7c7870", "#a5a097", "#cbc6ba", "#eceadf"];
  const thug = (more) => foe(Object.assign({ paint: traveller, wear: { head: "hood", body: "jerkin", feet: "boots" }, mask: ["#4a1f20", "#6b2c2b", "#8a3b36", "#a85a4c"], glove: ROUGHS, cloth: ROUGHS, trim: "#4a2f26", weapon: 2 }, more));
  const animal = (more) => foe(Object.assign({ paint: beast, bare: true, size: 1, long: 6, tail: 7, snout: 4, eye: "#ffd257" }, more));
  const dwarven = (more) => foe(Object.assign({ paint: dwarf, size: 1, metal: PLATES, glove: PLATES, hair: COPPERY, cloth: ["#25384f", "#355372", "#4d7296", "#7a9dbd"], trim: "#d0a040", weapon: 4 }, more));
  Object.assign(LOOKS, {
    wolf: animal({ skin: ["#3d3d44", "#5b5c64", "#7d7e85", "#a6a7aa"], ruff: ["#33333a", "#4c4c55", "#686972", "#8a8b92"], belly: "#b9b6ac", muzzle: ["#5b5c64", "#7d7e85", "#a6a7aa", "#c9c7bf"] }),
    alpha: animal({ size: 1.3, skin: ["#232228", "#38363e", "#524f58", "#757079"], ruff: ["#6b6a70", "#8f8e92", "#b5b3b2", "#dad7d0"], eye: "#ff7a4a" }),
    boar: animal({ size: 1.05, long: 5, tail: 2, snout: 3.4, hump: 2.4, skin: ["#2f221d", "#4a352a", "#694c3b", "#8d6a52"], ruff: ["#211815", "#33251f", "#4a362c", "#67503f"], muzzle: ["#5a3f38", "#7d594d", "#a07868", "#c09a88"], tusks: true, ears: 0.8, eye: "#ff7a4a" }),
    bear: animal({ size: 1.62, long: 5.4, tail: 0.5, snout: 2.6, hump: 1.8, skin: ["#33241c", "#523a2b", "#75543c", "#9b7554"], muzzle: ["#7a5a40", "#9b7554", "#b9946e", "#d2b48e"], ears: 0.7, eye: "#1d1422" }),
    bandit: thug({}),
    bowman: thug({ cloth: ["#2c3a2a", "#42553a", "#5c7350", "#82986e"], weapon: 1, slash: "#c9b48c" }),
    chief: thug({ wear: { head: "", body: "mail", feet: "greaves" }, cloth: ["#4a1f20", "#6b2c2b", "#8a3b36", "#a85a4c"], metal: PLATES, hair: BLACK, weapon: 0, trim: "#c9a040", caped: true }),
    crowlord: thug({ wear: { head: "hood", body: "mail", feet: "greaves" }, cloth: NIGHTS, mask: NIGHTS, metal: NIGHTS, feathers: true, crown: true, trim: "#c9c2b0", weapon: 0, caped: true }),
    dwarf: dwarven({}),
    crossbow: dwarven({ cloth: ["#4f3a22", "#735433", "#987248", "#bd986a"], hair: ["#3a2a1c", "#5a402a", "#7c5a3a", "#a07a52"], weapon: 1, slash: "#e8d08a" }),
    runesmith: dwarven({ robe: true, hair: ASHEN, cloth: ["#5a2a20", "#7f3d2b", "#a5563a", "#c97f58"], weapon: 1, slash: "#ffb35a" }),
    forgeking: dwarven({ size: 1.5, box: [88, 84, 44, 60], hair: ASHEN, cloth: RED, metal: ["#4a3a22", "#7a5f30", "#ab8a44", "#dcbc6c"], glove: PLATES, crown: true, weapon: 7, caped: true, trim: "#ffd98a" }),
    ghoul: foe({ paint: orc, size: 0.95, skin: PALE, plain: true, bald: true, eye: "#ff5a36", weapon: 5, glove: PALE, fur: BLACK }),
    lich: foe({ paint: bones, size: 1.25, plate: true, horns: true, weapon: 1, glove: BONE, eye: "#b8ee6a", trim: "#b8ee6a", slash: "#d8ff9c", cloth: ["#1f2f2c", "#2f4a42", "#46685a", "#6f927a"], caped: true }),
    orcguard: foe({ paint: orc, size: 1.12, iron: true, weapon: 0, glove: IRON }),
    shaman: foe({ paint: orc, size: 0.95, weapon: 1, glove: ORCS, robe: HIDE, trim: "#c8363a", slash: "#ffd257" }),
    warlord: foe({ paint: orc, size: 1.5, iron: true, horns: HORN, weapon: 4, glove: IRON, cloth: RED, caped: true }),
    spider: foe({ paint: spider, size: 0.95, skin: ["#2b2530", "#43394a", "#5f5266", "#85778a"], mark: "#8a4a3a", eye: "#ff7a4a", bare: true }),
    spitter: foe({ paint: spider, size: 1.05, skin: ["#2f3a26", "#495a36", "#6b7f49", "#98a968"], mark: "#d3d68a", eye: "#e8ff9a", bare: true }),
    queen: foe({ paint: spider, size: 2, box: [104, 96, 52, 62], skin: ["#2a1c2c", "#472c42", "#6b415b", "#97647c"], mark: "#e0a04a", eye: "#ff5a36", trim: "#dcb95a", crown: true, bare: true }),
    troll: foe({ paint: orc, size: 1.42, skin: MOSS, snout: MOSS, weapon: 7, glove: MOSS, fur: HIDE, hair: ["#5a3a28", "#7a5236", "#a06e44", "#c4935e"] }),
    hag: foe({ paint: orc, size: 1.12, skin: MOSS, snout: MOSS, plain: true, weapon: 1, glove: MOSS, hair: WHITE, robe: ["#3a2f3f", "#54455a", "#75637a", "#9c899e"], trim: "#8a7a4a", slash: "#a9e0ff" }),
    trollking: foe({ paint: orc, size: 1.8, box: [92, 100, 46, 76], skin: MOSS, snout: MOSS, crown: true, trim: "#dcb95a", weapon: 7, glove: MOSS, fur: HIDE, cloth: ["#33402c", "#4c5a38", "#6d7a4a", "#969f66"], caped: true }),
    elf: elven({}), archer: elven({ weapon: 6, wear: { head: "hood", body: "jerkin", feet: "boots" } }),
    elflord: elven({ weapon: 0, crown: true, trim: "#ffd257", hair: WHITE, wear: { head: "", body: "mail", feet: "greaves" }, cloth: ["#4f3f1e", "#7a6430", "#a98d4a", "#d6bd78"], metal: GOLD, caped: true }),
    minotaur: foe({ paint: orc, size: 1.35, skin: HIDE, snout: HORN, horns: HORN, plain: true, bald: true, eye: "#ff7a4a", weapon: 4, glove: HIDE }),
    priest: foe({ paint: orc, size: 1.15, skin: HIDE, snout: HORN, horns: HORN, plain: true, bald: true, eye: "#ffd257", weapon: 1, glove: HIDE, robe: ["#6b2f22", "#944632", "#bb6a48", "#dc9a6c"], trim: "#e8c86a", slash: "#ffd257" }),
    asterion: foe({ paint: orc, size: 1.8, box: [96, 104, 48, 78], skin: BLACK, snout: HIDE, horns: GOLD, plain: true, bald: true, iron: true, eye: "#ffd257", weapon: 4, glove: GOLD, cloth: RED, caped: true }),
    imp: foe({ paint: orc, size: 0.72, skin: RED, horns: HORN, plain: true, bald: true, eye: "#fff0a0", weapon: 5, glove: RED, wings: RED }),
    demon: foe({ paint: orc, size: 1.4, box: [100, 92, 50, 70], skin: RED, horns: BLACK, plain: true, bald: true, eye: "#fff0a0", weapon: 0, glove: BLACK, fur: BLACK, wings: BLACK }),
    dragon: foe({ paint: dragon, size: 2.4, box: [130, 130, 65, 82], skin: ["#3a2028", "#5f2c30", "#8c4238", "#bd6c4a"], wings: ["#4a2a30", "#7a4438", "#c08a5a"], trim: "#e0c890", eye: "#ffe06a", bare: true }),
  });
  for (const k in LOOKS) KNIGHTS[LOOKS[k]].name = k;
  // What the adventurer wears decides the look; every combination is remembered under its own number.
  const wardrobe = {};
  function dress(weapon, head, body, feet) {
    const key = [weapon, head, body, feet].join("|");
    if (!wardrobe[key]) wardrobe[key] = KNIGHTS.push(Object.assign({}, SIDES[0], { hero: 0, caped: false, paint: traveller, weapon, glove: ["#4a2f26", "#7a4a2b", "#a86f3f", "#d09a5c"], cloth: ["#1f4a5c", "#2d6a7a", "#418e98", "#74bdb8"], wear: { head, body, feet } })) - 1;
    return wardrobe[key];
  }

  // The cape hangs behind and streams out when moving. (tx, ty) is where its end is, in pixels.
  function cape(who, tx, ty) {
    tx = Math.round(tx); ty = Math.round(ty);
    return sprite(`cape${who}|${tx}|${ty}`, 56, 56, (p) => {
      const { hero } = KNIGHTS[who], C = KNIGHTS[who].cloth, narrow = hero === 2 ? 0.45 : 1, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l;
      for (let i = 0; i <= 24; i++) {
        const k = i / 24, w = (4.5 + k * 2.5) * narrow, x = tx * k, y = ty * k;
        for (let j = -w; j <= w; j += 0.5) {
          if (k > 0.86 && Math.floor((j + 20) / 2.5) % 2) continue; // ragged hem
          p.set(x + nx * j, y + ny * j * 0.8, C[Math.floor((j + 20) / 3) % 2 ? 1 : k < 0.25 ? 0 : 2]);
        }
      }
      p.outline(INK);
    });
  }

  const SWORD_DIRS = 64;
  const STEEL = ["#8d9bb3", "#d5dfe8", "#ffffff"];
  // What each hero holds; u runs along the weapon, v across it. All of them reach equally far.
  const WEAPONS = [
    (u, v, lit) => { // sword
      const w = u > 17 ? Math.max(0.4, (21.5 - u) * 0.45) : 1.7;
      if (u > 3 && u < 21.5 && Math.abs(v) <= w) return STEEL[lit < -0.5 ? 2 : lit < 0.6 ? 1 : 0];
      if (u >= 1 && u <= 3 && Math.abs(v) < 4.2) return "#e8b84a";
      if (u > -4 && u < 1 && Math.abs(v) < 1.2) return "#7a4a2b";
      return Math.hypot(u + 4.5, v) < 1.6 ? "#e8b84a" : null;
    },
    (u, v, lit, K) => { // staff with a glowing stone
      if (Math.hypot(u - 18, v) < 2.6) return lit < -0.6 ? "#ffffff" : K.slash;
      if (u > 14 && u < 20 && Math.abs(Math.abs(v) - 3.2) < 0.9) return "#e8b84a";
      return u > -9 && u < 16 && Math.abs(v) < 1.2 ? WOOD[lit < 0 ? 2 : 1] : null;
    },
    (u, v, lit) => { // curved blade
      const c = v + ((u - 4) * (u - 4)) / 55 - 1.5, w = u > 15 ? Math.max(0.4, (21 - u) * 0.35) : 1.9;
      if (u > 3 && u < 21 && Math.abs(c) <= w) return STEEL[c < -0.5 ? 2 : c < 0.6 ? 1 : 0];
      if (u >= 1 && u <= 3 && Math.abs(v) < 3) return "#e8b84a";
      return u > -4 && u < 1 && Math.abs(v) < 1.2 ? DARK[2] : null;
    },
    (u, v, lit) => { // long wooden staff with brass ends
      if (u < -12 || u > 21.5 || Math.abs(v) > 1.4) return null;
      return u < -9 || u > 18 ? (lit < 0 ? "#ffd257" : "#e8b84a") : u > -2 && u < 2 ? "#5a3a28" : WOOD[lit < 0 ? 3 : 2];
    },
    (u, v, lit) => { // axe with two blades
      const h = Math.abs(v);
      if (u > 11 && u < 21.5 && h > 1.3 && h < 7.5 && Math.abs(u - 16.2) < 1.8 + h * 0.42) return h > 6 ? STEEL[2] : STEEL[lit < 0 ? 1 : 0];
      return u > -6 && u < 21 && h < 1.4 ? WOOD[lit < 0 ? 2 : 1] : null;
    },
    (u, v) => { // claws
      const w = Math.abs(((v + 7.5) % 3) - 1.5);
      return Math.abs(v) < 4.4 && u > 1 && u < 8 - Math.abs(v) * 0.5 && w < 0.9 - u * 0.04 ? (u > 5 ? "#fffbea" : "#c2b594") : null;
    },
    (u, v) => { // bow
      const d = Math.hypot(u + 5, v), q = Math.atan2(v, u + 5);
      if (Math.abs(q) < 1.05 && Math.abs(d - 13) < 1.2) return WOOD[Math.abs(q) < 0.2 ? 1 : 3];
      if (Math.abs(u - 1.4) < 0.5 && Math.abs(v) < 11) return "#efe3bf";
      return Math.abs(v) < 0.7 && u > 1 && u < 15 ? (u > 12 ? STEEL[2] : WOOD[2]) : null;
    },
    (u, v, lit) => { // club
      const w = 1.4 + Math.max(0, u - 5) * 0.26;
      if (u > 9 && u < 20 && Math.round(u) % 4 === 0 && Math.abs(Math.abs(v) - w - 0.6) < 0.9) return "#e6dcc0";
      return u > -6 && u < 21.5 && Math.abs(v) < Math.min(w, 5) ? WOOD[lit < -0.8 ? 3 : lit < 1 ? 2 : 1] : null;
    },
  ];
  function sword(ang, who) {
    const k = ((Math.round((ang / TAU) * SWORD_DIRS) % SWORD_DIRS) + SWORD_DIRS) % SWORD_DIRS;
    return sprite("sword" + who + "|" + k, 56, 56, (p) => {
      const a = (k / SWORD_DIRS) * TAU, c = Math.cos(a), s = Math.sin(a), K = KNIGHTS[who];
      p.each((x, y) => { const v = -x * s + y * c; return WEAPONS[K.weapon](x * c + y * s, v, v * (c > 0 ? 1 : -1), K); });
      p.outline(INK);
    });
  }
  const glove = (who) => sprite("glove" + who, 9, 9, (p) => { p.disc(0, 0, 2.2, (u, v) => (KNIGHTS[who].glove || [KNIGHTS[who].metal, KNIGHTS[who].cloth, DARK, SKIN, SKIN][KNIGHTS[who].hero])[v < 0 ? 3 : 1]); p.outline(INK); });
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
      if (kind === 2) { const a = 0.85 * k, b = 0.26 * k; [[a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b], [-b, -a], [b, -a], [b, -b], [a, -b]].forEach(([x, y]) => c.lineTo(x, y)); }
      if (kind === 3) for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.48 : 1.08) * k, a = (i / 10) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      if (kind === 4) { const w = 0.34 * k, h = 2.1 - (1 - k) * 0.5; c.moveTo(-0.5, -h); c.quadraticCurveTo(0.35 + w * 1.6, 0, -0.5, h); c.quadraticCurveTo(0.3 - w * 1.6, 0, -0.5, -h); }
      if (kind === 5) for (const [x, y] of [[0.62, 0], [0, 0.3], [-0.62, 0], [0, -0.3]]) c.lineTo(x * k, y * k);
      if (kind === 6) for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.24 : 0.55) * k, a = (i / 10) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      if (kind === 11) for (const [x, y] of [[1.45, 0], [0.7, 0.3], [0.5, 0.12], [-1.2, 0.17], [-1.45, 0], [-1.2, -0.17], [0.5, -0.12], [0.7, -0.3]]) c.lineTo(x * (0.6 + 0.4 * k), y * k);
      if (kind === 12) for (let i = 0; i < 16; i++) { const r = (i % 2 ? 0.44 : 0.74) * k, a = (i / 16) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      if (kind === 13) for (const [x, y] of [[0.42, 0], [0, 0.24], [-0.5, 0], [0, -0.24]]) c.lineTo(x * k, y * k);
      if (kind === 14) for (let i = 0; i < 24; i++) { const r = (i % 3 === 2 ? 0.82 : 1.06) * k, a = (i / 24) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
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
      if (kind === 14) for (let i = 0; i < 3; i++) { const a = rot + (i / 3) * Math.PI; p.line(Math.cos(a) * 13, Math.sin(a) * 13, -Math.cos(a) * 13, -Math.sin(a) * 13, C[0], 1); }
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

  // The totem of the totem rune: a carved post with a glowing head in the colour of the spell.
  const totem = (el, lit) => sprite(`to${el}|${lit}`, 30, 46, (p) => {
    const C = EL[el];
    p.rect(-4, -12, 8, 22, WOOD[1]); p.rect(-4, -12, 3, 22, WOOD[2]); p.rect(-6, 7, 12, 4, WOOD[0]);
    p.rect(-6, -14, 12, 3, WOOD[3]); p.rect(-3, -8, 2, 3, C[1]); p.rect(1, -8, 2, 3, C[1]); p.rect(-2, -2, 4, 1, C[1]);
    p.disc(0, -18, lit ? 5 : 4, C[1]); p.disc(-1, -19, lit ? 3 : 2, C[lit ? 3 : 2]);
    p.outline(INK);
  });

  // The circle under a caster. Origin is the ring, shape the figure, path the line, element the colour.
  function sigil(runes) {
    return sprite("sg" + runes.join("."), 60, 60, (p) => {
      const [o, sh, way, el] = runes, C = EL[el || 0], R = 1.3;
      const ring = (r, w) => p.each((x, y) => (Math.abs(Math.hypot(x, y) - r) < w ? C[1] : null));
      if (o) ring(R * PPU, 1.1);
      if (o === 1) ring(R * PPU - 4, 0.6);
      if (o === 2) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; for (let k = -2; k <= 2; k++) p.disc(Math.cos(a + k * 0.07) * (R * PPU + 5 - Math.abs(k) * 2), Math.sin(a + k * 0.07) * (R * PPU + 5 - Math.abs(k) * 2), 0.8, C[1]); }
      if (o === 3) for (const x of [-R * PPU, R * PPU]) { p.disc(x, 0, 4, C[1]); p.disc(x, 0, 2, C[0]); }
      if (o === 4) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; p.line(Math.cos(a) * 16, Math.sin(a) * 16, Math.cos(a) * 25, Math.sin(a) * 25, C[1], 2); }
      if (o === 11) for (const x of [-1, 1]) for (let k = -4; k <= 4; k++) p.disc(x * (R * PPU + 4 - Math.abs(k) * 0.5), k * 2, 0.9, C[1]);
      if (o === 12) ring(R * PPU + 4, 0.6);
      if (o === 13) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; p.line(Math.cos(a) * 21, Math.sin(a) * 21, Math.cos(a) * 27, Math.sin(a) * 27, C[1], 2); }
      if (o === 14) for (const y of [-R * PPU, R * PPU]) p.rect(-3, y - 3, 6, 6, C[1]);
      if (sh) p.path(shape(sh, sh === 4 ? 0.7 : 0.95), sh === 3 ? -TAU / 4 : 0, (x, y) => (el || (x + y) & 1 ? C[1] : C[2]));
      if (way) {
        const line = path((c) => {
          for (let i = 0; i <= 48; i++) {
            const k = i / 48, x = -1.1 + 2.2 * k;
            if (way === 1) c.lineTo(x, 0);
            if (way === 2) c.lineTo(x, 0.34 * Math.sin(k * TAU * 1.5));
            if (way === 3) c.lineTo(1.05 * k * Math.cos(k * TAU * 2), 1.05 * k * Math.sin(k * TAU * 2));
            if (way === 11) c.lineTo(x, 0.7 * k * k - 0.2);
            if (way === 12) c.lineTo(1.05 * Math.cos(k * TAU * 0.86 + 0.4), 0.45 * Math.sin(k * TAU * 0.86 + 0.4));
            if (way === 13) c.lineTo(0.72 * Math.cos(k * TAU * 0.92), 0.72 * Math.sin(k * TAU * 0.92));
            if (way === 14) c.lineTo(x, -0.5 + Math.abs(((k * 2) % 1) * 2 - 1));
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

  Spell.Art = { blast, totem, KNIGHTS, EL, DIRS, dirOf, knight, knightKey, cape, sword, glove, shadow, slash, warning, bolt, sigil, pool, flame, bramble, spark, glint, logs, puff, star, ring, crack, flat, LOOKS, dress, lit };
})();
