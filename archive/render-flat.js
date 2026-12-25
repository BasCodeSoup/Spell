// Draws a fight. It reads the simulation and its events and never changes them.
(function () {
  const Spell = window.Spell;
  const { ARENA_R, BODY_R, MOVES } = Spell;
  const TAU = Math.PI * 2;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const LOOKS = [
    { cloak: "#c8322b", dark: "#8e1d1c", hat: "#ecd9a8", hatDark: "#bd9f66", band: "#c8322b", trail: "255,226,214" },
    { cloak: "#17707c", dark: "#0c464f", hat: "#3a3f49", hatDark: "#23262d", band: "#5fc4cc", trail: "208,246,248" },
  ];

  // The colours of the elements: dark, main, light. Plain flat colours, one place to change them.
  const EL = {
    0: ["#4b535e", "#f4f7f9", "#9aa9b8"], // before the element rune is cast
    1: ["#1d4f8f", "#3f93dd", "#c4e7ff"],
    2: ["#a5290f", "#f4742a", "#ffe08a"],
    3: ["#2a5a20", "#62a83a", "#cdeb8b"],
    4: ["#6a4aa8", "#f6df3c", "#fffbd0"],
  };

  let cv, g, W = 0, H = 0, dpr = 1, ground = null;
  // U is pixels per unit now, U0 is pixels per unit with the whole arena in view.
  // (cx, cy) is the middle of the play area on screen, cam the spot in the arena shown there.
  let U = 40, U0 = 40, cx = 0, cy = 0, gx = 1, gy = 1, GS = 40;
  const ZOOM_MAX = 1.9;
  const cam = { x: 0, y: 0, z: 1, set: false };
  let seenAt = [null, null];
  let shake = 0, kickX = 0, kickY = 0;
  let bits = [], words = [], flakes = [], ghosts = [], cracks = [];
  const look = [fresh(), fresh()];
  const view = { hitboxes: false };

  function fresh() { return { flash: 0, trailX: 0, trailY: 0, px: 0, py: 0, walk: 0, trail: 0, trailMove: null, trailSide: 1, fx: 1, fy: 0, ready: false }; }

  function init(canvas) {
    cv = canvas;
    g = cv.getContext("2d");
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    for (let i = 0; i < (calm ? 0 : 60); i++) flakes.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.9 });
  }

  function resize() {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = w; H = h;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const hud = document.getElementById("hud");
    const top = view.hud ? hud.offsetHeight + 8 : 12;
    U0 = Math.min(w - 16, h - top - 12) / (ARENA_R * 2 + 1.3);
    U = U0 * cam.z;
    cx = w / 2;
    cy = top + (h - top - 12) / 2;
    view.playH = h - top - 12;
    paintGround();
  }

  const toScreen = (x, y) => ({ x: cx + (x - cam.x) * U, y: cy + (y - cam.y) * U });

  // Keeps both fighters in view, as close as possible, and widens for spells in the air
  // and for the spot where one is about to appear.
  function follow(s, pos, gone, dt) {
    s.players.forEach((p, i) => { if (!gone[i] || !seenAt[i]) seenAt[i] = pos[i]; }); // steam hides you from the camera too
    const all = seenAt.map((q) => [q.x, q.y, 1]);
    for (const q of s.spells) if (q.x * q.x + q.y * q.y < ARENA_R * ARENA_R) all.push([q.x, q.y, 0.4]);
    s.players.forEach((p, i) => { if (p.state === "cast" && p.t < Spell.CAST_FRAMES && !(gone[i] && p.runes[0] === 1)) { const o = Spell.spellStart(s, i); all.push([o.x, o.y, 0.4]); } });
    const box = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [99, 99, -99, -99]);
    const [x0, y0, x1, y1] = box(all);
    const halfW = W / 2, up = cy - (view.hud ? cy - view.playH / 2 : 0), down = H - cy;
    const fit = Math.min(halfW / ((x1 - x0) / 2 + 4), Math.min(up, down) / ((y1 - y0) / 2 + 3.4)) / U0;
    const want = Math.max(1, Math.min(ZOOM_MAX, fit));
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    const k = cam.set ? ease(5) : 1;
    cam.z += (want - cam.z) * (cam.set ? ease(want < cam.z ? 9 : 2.2) : 1); // out quickly, in slowly
    cam.x += ((x0 + x1) / 2 - cam.x) * k;
    cam.y += ((y0 + y1) / 2 - cam.y) * k;
    cam.set = true;
    // However fast somebody flies, nobody leaves the picture.
    for (const q of seenAt) {
      const need = Math.min(halfW / (Math.abs(q.x - cam.x) + 1.3), Math.min(up, down) / (Math.abs(q.y - cam.y) + 1.3)) / U0;
      if (need < cam.z) cam.z = Math.max(1, need);
    }
    U = U0 * cam.z;
    // Never look past the edge of the painted ground.
    const mx = Math.max(0, gx - W / 2 / U - 0.6), top = -gy + cy / U + 0.6, bottom = gy - (H - cy) / U - 0.6;
    cam.x = Math.max(-mx, Math.min(mx, cam.x));
    cam.y = top > bottom ? 0 : Math.max(top, Math.min(bottom, cam.y));
  }

  // ---- the courtyard, painted once per size ----
  function paintGround() {
    ground = document.createElement("canvas");
    gx = W / 2 / U0 + 1.5; gy = Math.max(cy, H - cy) / U0 + 1.5; // half its size, in units
    GS = Math.min(U0 * dpr * 1.6, 2000 / Math.max(gx, gy)); // its pixels per unit, sharp when zoomed in
    ground.width = Math.round(gx * 2 * GS); ground.height = Math.round(gy * 2 * GS);
    const c = ground.getContext("2d");
    let r = 7;
    const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
    c.fillStyle = "#dfe8ee";
    c.fillRect(0, 0, ground.width, ground.height);
    c.translate(ground.width / 2, ground.height / 2);
    c.scale(GS, GS);
    const hw = gx + 1, hh = gy + 1;
    // drifts
    for (let i = 0; i < 40; i++) {
      c.fillStyle = i % 2 ? "#ebf2f6" : "#d0dde6";
      c.beginPath();
      c.ellipse((rnd() * 2 - 1) * hw, (rnd() * 2 - 1) * hh, 1 + rnd() * 3, 0.5 + rnd() * 1.2, -0.4, 0, TAU);
      c.fill();
    }
    // pines seen from above, thicker away from the arena
    const pines = [];
    for (let i = 0; i < 900 && pines.length < 260; i++) {
      const x = (rnd() * 2 - 1) * hw, y = (rnd() * 2 - 1) * hh, d = Math.hypot(x, y), s = 0.7 + rnd() * 1.1;
      if (d < ARENA_R + 1 + s || pines.some((p) => Math.hypot(p.x - x, p.y - y) < (p.s + s) * 0.62)) continue;
      pines.push({ x, y, s, a: rnd() * TAU });
    }
    for (const p of pines) { c.fillStyle = "#a9bccb"; c.beginPath(); c.arc(p.x + p.s * 0.35, p.y + p.s * 0.45, p.s, 0, TAU); c.fill(); }
    for (const p of pines) pine(c, p);
    // wall: shadow, timber, snow on top
    disc(c, 0.3, 0.4, ARENA_R + 0.55, "#a9bccb");
    disc(c, 0, 0, ARENA_R + 0.55, "#3b2f33");
    disc(c, 0, 0, ARENA_R + 0.05, "#241d21");
    // floor
    const f = c.createRadialGradient(-2.5, -3, 1, 0, 0, ARENA_R);
    f.addColorStop(0, "#a5adb3");
    f.addColorStop(1, "#7f8991");
    disc(c, 0, 0, ARENA_R, f);
    c.save();
    c.beginPath(); c.arc(0, 0, ARENA_R, 0, TAU); c.clip();
    const rings = [1.9, 3.5, 5.2, 6.9, 8.6, 10.3, ARENA_R];
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1], b = rings[k], n = Math.round(b * 4.2), off = rnd();
      for (let i = 0; i < n; i++) {
        const t0 = ((i + off) / n) * TAU, t1 = ((i + 1 + off) / n) * TAU, v = rnd();
        c.fillStyle = v < 0.5 ? `rgba(255,255,255,${0.02 + v * 0.16})` : `rgba(30,40,55,${(v - 0.5) * 0.2})`;
        c.beginPath(); c.arc(0, 0, b, t0, t1); c.arc(0, 0, a, t1, t0, true); c.fill();
        c.strokeStyle = "rgba(48,58,70,.42)"; c.lineWidth = 0.045; c.stroke();
      }
    }
    // the worn mark in the middle: four rings and four ticks
    c.strokeStyle = "rgba(48,58,70,.5)"; c.lineWidth = 0.07;
    for (const q of [1.9, 1.55, 0.55]) { c.beginPath(); c.arc(0, 0, q, 0, TAU); c.stroke(); }
    c.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; c.moveTo(Math.cos(a) * 0.55, Math.sin(a) * 0.55); c.lineTo(Math.cos(a) * 1.55, Math.sin(a) * 1.55); }
    c.rect(-0.78, -0.78, 1.56, 1.56);
    c.stroke();
    // snow blown in against the wall, and the wall's shadow
    for (let i = 0; i < 64; i++) {
      const a = rnd() * TAU, d = ARENA_R - rnd() * 0.25;
      c.fillStyle = "rgba(231,240,245,.85)";
      c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.15 + rnd() * 0.3, 0.3 + rnd() * 0.8, a, 0, TAU); c.fill();
    }
    c.strokeStyle = "rgba(28,34,48,.28)"; c.lineWidth = 0.7;
    c.beginPath(); c.arc(0.3, 0.4, ARENA_R + 0.2, 0, TAU); c.stroke();
    c.restore();
    // snow caps and posts on the wall
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU + 0.06;
      c.strokeStyle = "#f3f8fa"; c.lineWidth = 0.34; c.lineCap = "round";
      c.beginPath(); c.arc(-0.03, -0.04, ARENA_R + 0.3, a, a + 0.1); c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, x = Math.cos(a) * (ARENA_R + 0.3), y = Math.sin(a) * (ARENA_R + 0.3);
      disc(c, x + 0.08, y + 0.1, 0.34, "#1d171a");
      disc(c, x, y, 0.32, "#57444a");
      disc(c, x - 0.04, y - 0.05, 0.2, "#f3f8fa");
    }
  }
  function disc(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function pine(c, p) {
    c.save();
    c.translate(p.x, p.y);
    [["#1f3f3d", 1], ["#2c5650", 0.74], ["#e9f1f4", 0.56], ["#2c5650", 0.4], ["#f7fbfc", 0.24]].forEach(([col, k], j) => {
      c.fillStyle = col;
      c.beginPath();
      const n = 9;
      for (let i = 0; i < n * 2; i++) {
        const a = p.a + j * 0.35 + (i / (n * 2)) * TAU, q = p.s * k * (i % 2 ? 0.72 : 1);
        c.lineTo(Math.cos(a) * q - j * 0.03 * p.s, Math.sin(a) * q - j * 0.04 * p.s);
      }
      c.fill();
    });
    c.restore();
  }

  // ---- reactions to what happened ----
  function burst(x, y, n, speed, col, size, nx, ny) {
    for (let i = 0; i < n; i++) {
      const a = nx === undefined ? Math.random() * TAU : Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.5;
      const v = speed * (0.3 + Math.random() * 0.9);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: 0.035 + Math.random() * 0.05, col, size: size * (0.5 + Math.random()) });
    }
  }
  const say = (x, y, text) => words.push({ x, y, text, life: 1 });

  function react(s) {
    for (const e of s.events) {
      const p = s.players[e.who];
      if (e.type === "attack") look[e.who].trail = 0;
      if (e.type === "hit") {
        look[e.target].flash = 1;
        burst(e.x, e.y, e.heavy ? 26 : 10, e.heavy ? 14 : 8, "#fff", e.heavy ? 0.13 : 0.09, e.nx, e.ny);
        bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: e.heavy ? 0.06 : 0.1, size: e.heavy ? 1.7 : 0.8, vx: 0, vy: 0 });
        shake = Math.max(shake, e.heavy ? 0.32 : 0.1);
        kickX = e.nx * (e.heavy ? 0.4 : 0.12); kickY = e.ny * (e.heavy ? 0.4 : 0.12);
      }
      if (e.type === "counter") {
        look[e.target].flash = 1;
        burst(e.x, e.y, 26, 13, "#fff3c4", 0.12, e.nx, e.ny);
        bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: 0.05, size: 2, vx: 0, vy: 0 });
        say(p.x, p.y, "Counter"); shake = Math.max(shake, 0.3); kickX = e.nx * 0.35; kickY = e.ny * 0.35;
      }
      if (e.type === "parry") {
        burst(e.x, e.y, 22, 11, "#fff3c4", 0.09);
        bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: 0.05, size: 1.8, vx: 0, vy: 0 });
        say(p.x, p.y, "Parry"); shake = Math.max(shake, 0.14);
      }
      if (e.type === "perfect") { say(e.x, e.y, "Perfect dodge"); bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: 0.05, size: 1.2, vx: 0, vy: 0 }); }
      if (e.type === "wall") { burst(e.x, e.y, 24, 7, "#f3f8fa", 0.2, -e.x, -e.y); shake = Math.max(shake, e.stunned ? 0.55 : 0.25);
        if (e.stunned) {
          cracks.push({ x: e.x, y: e.y, a: Math.atan2(-e.y, -e.x), life: 1 });
          burst(e.x, e.y, 22, 11, "#6b5a5f", 0.16, -e.x, -e.y);
          bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: 0.04, size: 3, vx: 0, vy: 0 });
          say(p.x, p.y, "Stunned"); look[e.who].flash = 1;
        }
      }
      if (e.type === "rune") {
        bits.push({ ring: true, x: p.x, y: p.y, life: 1, fade: 0.06, size: 1.5, vx: 0, vy: 0 });
        say(p.x, p.y, Spell.RUNES[e.slot].options[e.value - 1]);
      }
      if (e.type === "release") { burst(e.x, e.y, 16, 7, EL[e.el][1], 0.16); bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: 0.06, size: 1.6, vx: 0, vy: 0 }); }
      if (e.type === "spellHit") {
        look[e.target].flash = 1;
        burst(e.x, e.y, 34, 13, EL[e.el][1], 0.22);
        burst(e.x, e.y, 14, 9, EL[e.el][2], 0.16);
        bits.push({ ring: true, x: e.x, y: e.y, life: 1, fade: 0.045, size: 2.4, vx: 0, vy: 0 });
        shake = Math.max(shake, 0.4); kickX = e.nx * 0.4; kickY = e.ny * 0.4;
      }
      if (e.type === "crack") { burst(e.x, e.y, 20, 9, "#a9793f", 0.18); shake = Math.max(shake, 0.15); }
      if (e.type === "clank") burst(e.x, e.y, 8, 7, "#e0b878", 0.1);
      if (e.type === "react") burst(e.x, e.y, 10, 5, { 2: "#ffe08a", 5: "#fffbd0", 6: "#ffffff", 7: "#cdeb8b" }[e.el], 0.14);
      if (e.type === "shock") { look[e.who].flash = 0.8; burst(e.x, e.y, 12, 8, EL[4][1], 0.1); }
      if (e.type === "dash") burst(p.x, p.y, 7, 3, "#eaf1f4", 0.16);
    }
  }

  const ease = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
  const clamp = (v) => Math.max(0, Math.min(1, v));

  // Where the sword is: angle from the facing, how far the hand is out, and body lean.
  function pose(s, p, t) {
    const rest = { ang: 0.75, out: 0.38, lean: 0, spin: 0 };
    if (p.state === "parry") return t < s.cfg.parry ? { ang: 1.75, out: 0.55, lean: 0, spin: 0 } : { ang: 1.2, out: 0.3, lean: -0.05, spin: 0 };
    if (p.state === "stun") return { ang: 2.1, out: 0.3, lean: -0.14, spin: 0 };
    if (p.state === "dash") return { ang: 2.5, out: 0.35, lean: 0.1, spin: 0 };
    if (p.state === "rune") return { ang: 1.45, out: 0.5, lean: 0, spin: 0 };
    if (p.state === "cast") return t < Spell.CAST_FRAMES ? { ang: 1.5, out: 0.2, lean: -0.1, spin: 0 } : { ang: 0, out: 0.8, lean: 0.15, spin: 0 };
    if (p.state !== "attack") return rest;
    const m = MOVES[p.move], rec = Spell.recovery(s, m);
    const up = ease(clamp(t / (m.su * 0.75))), go = ease(clamp((t - m.su + 1) / (m.ac + 1))), back = clamp((t - m.su - m.ac - rec * s.cfg.escape) / (rec * (1 - s.cfg.escape) || 1));
    const mix = (a, b, k) => a + (b - a) * k;
    if (m.shape === "stab") {
      const a = mix(0.75, 0.12, up), out = mix(mix(0.38, -0.25, up), 1.25, go);
      return { ang: mix(mix(a, 0, go), 0.75, back), out: mix(out, 0.38, back), lean: mix(mix(-0.12 * up, 0.35, go), 0, back), spin: 0 };
    }
    // Side swings: the blade is held far out on the opposite side, the body leans that way.
    if (m.shape === "side") {
      const lat = mix(mix(-0.2 * up, 0.28, go), 0, back);
      return { ang: mix(mix(mix(0.75, 1.75, up), -1.75, go), 0.75, back), out: mix(mix(0.38, 0.5, up), 0.3, back), lean: 0, spin: 0, lat: lat * m.off, flip: -m.off };
    }
    // Counters: the blade is held across the body, then drops as the chance passes.
    if (m.shape === "counter") return t < m.su ? { ang: 1.75, out: 0.62, lean: -0.1, spin: 0 } : { ang: 1.75 + 0.9 * (1 - back), out: 0.3, lean: -0.16 * (1 - back), spin: 0 };
    if (m.shape === "spin") return { ang: mix(1.6, 1.3, go), out: mix(0.38, 0.5, up), lean: 0, spin: go * TAU + (m.heavy ? -0.5 * up * (1 - go) : 0) };
    const wind = m.heavy ? 3 : 2.6; // straight swings start from behind the back
    return { ang: mix(mix(mix(0.75, wind, up), -1.35, go), 0.75, back), out: mix(0.38, 0.45, up), lean: mix(mix(-0.08 * up, 0.18, go), 0, back), spin: 0, flip: p.side };
  }

  // ---- spells ----
  function shapePath(c, shape, k) { // the outline of a spell shape, k = scale
    c.beginPath();
    if (shape === 1) c.arc(0, 0, 0.71 * k, 0, TAU);
    if (shape === 2) { const a = 0.97 * k, b = 0.25 * k; [[a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b], [-b, -a], [b, -a], [b, -b], [a, -b]].forEach(([x, y]) => c.lineTo(x, y)); }
    if (shape === 3) for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.46 : 1.06) * k, a = (i / 10) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    if (shape === 4) c.rect(-0.25 * k, -1.6 * k, 0.5 * k, 3.2 * k);
    c.closePath();
  }

  // The circle under a caster. Each finished rune adds its part:
  // origin the outer ring, shape the figure, element the colour, path the line through it.
  function sigil(c, runes, turn, R) {
    const [o, sh, path, el] = runes, col = EL[el || 0];
    const ink = (w) => { c.strokeStyle = col[0]; c.lineWidth = w + 0.07; c.stroke(); c.strokeStyle = col[1]; c.lineWidth = w; c.stroke(); };
    c.save();
    c.scale(R, R);
    c.lineJoin = "round"; c.lineCap = "round";
    if (o) {
      c.save(); c.rotate(turn);
      c.beginPath(); c.arc(0, 0, 1, 0, TAU); ink(0.06);
      if (o === 1) { c.beginPath(); c.arc(0, 0, 0.86, 0, TAU); ink(0.03); }
      if (o === 2) { c.beginPath(); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, q = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; c.moveTo(...q(1.2, -0.16)); c.lineTo(...q(1.02, 0)); c.lineTo(...q(1.2, 0.16)); } ink(0.06); }
      if (o === 3) for (const a of [0, Math.PI]) { c.beginPath(); c.arc(Math.cos(a), Math.sin(a), 0.17, 0, TAU); c.fillStyle = col[1]; c.fill(); ink(0.05); }
      if (o === 4) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; c.moveTo(Math.cos(a) * 0.8, Math.sin(a) * 0.8); c.lineTo(Math.cos(a) * 1.2, Math.sin(a) * 1.2); } ink(0.07); }
      c.restore();
    }
    if (sh) {
      shapePath(c, sh, sh === 4 ? 0.5 : 0.68);
      if (el) { c.globalAlpha = 0.55; c.fillStyle = col[1]; c.fill(); c.globalAlpha = 1; }
      ink(0.06);
    }
    if (path) {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const k = i / 40, x = -0.8 + 1.6 * k;
        if (path === 1) c.lineTo(x, 0);
        if (path === 2) c.lineTo(x, 0.24 * Math.sin(k * TAU * 1.5));
        if (path === 3) c.lineTo(0.76 * k * Math.cos(k * TAU * 2), 0.76 * k * Math.sin(k * TAU * 2));
        if (path === 4) c.lineTo(x, 0.24 * (Math.abs(((k * 3 + 0.25) % 1) * 4 - 2) - 1));
      }
      c.strokeStyle = col[0]; c.lineWidth = 0.15; c.stroke();
      c.strokeStyle = col[2]; c.lineWidth = 0.075; c.stroke();
    }
    c.restore();
  }

  function marks(s) {
    // Drawn in passes, so overlapping marks melt into one puddle, bed or fire.
    const T = s.frame;
    const edge = (m) => m.r * Math.min(1, m.t / 30);
    for (const [k, grow] of [[0, 0.07], [1, 0]]) for (const m of s.marks) {
      if (m.el > 5) continue;
      const c = m.el === 1 || m.el === 5 ? ["#3a6f9e", "#5b9bca"] : m.el === 2 ? ["#5d2a1e", "#8a3216"] : m.el === 3 ? ["#2f5a2a", "#477a37"] : ["#51447c", "#6d5fa3"];
      disc(g, m.x, m.y, edge(m) + grow, c[k]);
    }
    for (const m of s.marks) {
      const r = edge(m), h = (m.id * 2.399) % TAU;
      if (m.el === 1 || m.el === 5) { g.strokeStyle = "#c4e7ff"; g.lineWidth = 0.05; g.beginPath(); g.arc(m.x, m.y, r * (0.3 + 0.35 * ((T / 90 + m.id * 0.37) % 1)), h, h + 1.5); g.stroke(); }
      if (m.el === 2) for (let j = 0; j < 2; j++) {
        const a = h + j * 3, x = m.x + Math.cos(a) * r * 0.45, y = m.y + Math.sin(a) * r * 0.45, f = r * (0.75 + 0.25 * Math.sin(T * 0.35 + m.id + j * 2));
        for (const [col, z] of [["#f4742a", 1], ["#ffe08a", 0.5]]) { g.fillStyle = col; g.beginPath(); g.moveTo(x - 0.24 * z, y); g.quadraticCurveTo(x - 0.2 * z, y - f * 0.5 * z, x + 0.03, y - f * z); g.quadraticCurveTo(x + 0.26 * z, y - f * 0.4 * z, x + 0.24 * z, y); g.arc(x, y, 0.24 * z, 0, Math.PI); g.fill(); }
      }
      if (m.el === 3) {
        g.strokeStyle = "#8cc65a"; g.lineWidth = 0.08; g.lineCap = "round";
        g.beginPath(); g.arc(m.x + Math.cos(h) * r * 0.3, m.y + Math.sin(h) * r * 0.3, r * 0.5, h, h + 3.6); g.stroke();
        for (let j = 0; j < 3; j++) { const a = h + j * 1.3; disc(g, m.x + Math.cos(h) * r * 0.3 + Math.cos(a) * r * 0.5, m.y + Math.sin(h) * r * 0.3 + Math.sin(a) * r * 0.5, 0.1, "#cdeb8b"); }
      }
      if (m.el === 4 || (m.el === 5 && (m.id + Math.floor(T / 9)) % 3 === 0)) {
        const n = Math.floor(T / 5) + m.id;
        g.strokeStyle = n % 3 ? "#f6df3c" : "#fffbd0"; g.lineWidth = 0.07; g.lineJoin = "miter";
        g.beginPath();
        for (let j = 0; j < 5; j++) { const a = n * 2.1 + j * 0.5, q = r * (j % 2 ? 0.45 : 0.85); g.lineTo(m.x + Math.cos(a) * q, m.y + Math.sin(a) * q); }
        g.stroke();
      }
    }
  }

  function barriers(s) { // hardened vines: stout, knotted, casting a shadow like the outer wall
    const B = s.marks.filter((m) => m.el === 7), size = (m) => Spell.barrierSize(m) * Math.min(1, 0.6 + m.t / 40);
    for (const m of B) disc(g, m.x + 0.2, m.y + 0.28, size(m) + 0.05, "rgba(28,34,48,.35)");
    for (const m of B) disc(g, m.x, m.y, size(m) + 0.06, "#2f2015");
    for (const m of B) disc(g, m.x, m.y, size(m), "#6f4a26");
    for (const m of B) {
      const r = size(m), h = (m.id * 2.399) % TAU;
      disc(g, m.x - 0.05, m.y - 0.07, r * 0.76, "#a9793f");
      g.strokeStyle = "#6f4a26"; g.lineWidth = 0.06; g.lineCap = "round";
      for (const k of [0.52, 0.28]) { g.beginPath(); g.arc(m.x - 0.05, m.y - 0.07, r * k, h, h + 4.6); g.stroke(); }
      for (let j = 0; j < 3; j++) { const a = h + j * 2.1; disc(g, m.x + Math.cos(a) * r * 0.86, m.y + Math.sin(a) * r * 0.86, 0.12, "#62a83a"); }
    }
  }

  function steam(s) { // drawn over the fighters, which it hides
    const S = s.marks.filter((m) => m.el === 6), T = calm ? 0 : s.frame;
    if (!S.length) return;
    const puff = (m, k) => { const a = m.id * 1.7 + T * 0.012; return [m.x + Math.cos(a) * 0.18 * k, m.y + Math.sin(a) * 0.18 * k, m.r * Math.min(1, m.t / 40) * (1 - 0.18 * k)]; };
    ["#aebcc7", "#d3dde4", "#f1f6f8"].forEach((col, k) => {
      for (const m of S) if (k < 2 || m.id % 2) { const [x, y, r] = puff(m, k); disc(g, x - k * 0.06, y - k * 0.1, k === 2 ? r * 0.55 : r, col); }
    });
  }

  function under(s, i, x, y, gone) { // rune circle, clone and the warning where a spell will appear
    const p = s.players[i], turn = calm ? 0 : s.frame * 0.012;
    if (p.clone) {
      const q = p.clone, c = LOOKS[i];
      g.globalAlpha = 0.5 + 0.12 * Math.sin(s.frame * 0.1);
      disc(g, q.x, q.y, 0.62, "#e6f6ff"); disc(g, q.x, q.y, 0.5, c.cloak); disc(g, q.x, q.y, 0.36, "#e6f6ff"); disc(g, q.x, q.y, 0.14, c.cloak);
      g.globalAlpha = 1;
    }
    if (p.runes.length && !gone) { g.save(); g.translate(x, y); sigil(g, p.runes, turn, 1.25); g.restore(); }
    if (p.state === "rune" && !gone) {
      const k = clamp(p.t / s.cfg.rune);
      g.lineCap = "butt";
      g.strokeStyle = "rgba(30,36,48,.55)"; g.lineWidth = 0.2; g.beginPath(); g.arc(x, y, 1.75, 0, TAU); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 0.12; g.beginPath(); g.arc(x, y, 1.75, -TAU / 4, -TAU / 4 + TAU * k); g.stroke();
    }
    if (p.state === "cast" && p.t < Spell.CAST_FRAMES) {
      const o = Spell.spellStart(s, i), k = p.t / Spell.CAST_FRAMES, c = EL[p.runes[3]];
      g.save(); g.translate(o.x, o.y); g.rotate(Math.atan2(o.dy, o.dx));
      g.globalAlpha = 0.35 + 0.6 * k;
      shapePath(g, p.runes[1], 0.3 + 0.7 * k); g.fillStyle = c[1]; g.fill(); g.strokeStyle = c[0]; g.lineWidth = 0.08; g.stroke();
      g.beginPath(); g.arc(0, 0, 2.2 - 1.2 * k, 0, TAU); g.strokeStyle = c[2]; g.lineWidth = 0.1; g.stroke();
      g.restore();
    }
  }

  function spells(s, a) {
    for (const q of s.spells) {
      const v = (Spell.SHAPES[q.shape].speed / 60) * a, c = EL[q.el], wob = 1 + 0.05 * Math.sin(s.frame * 0.6);
      const x = q.x + q.hx * v, y = q.y + q.hy * v, turn = Math.atan2(q.hy, q.hx);
      const put = (ox, oy, k, col, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(x + ox, y + oy); g.rotate(turn); shapePath(g, q.shape, k); g.fillStyle = col; g.fill(); g.restore(); };
      put(0.2, 0.3, 1, "#1c2230", 0.3);
      put(-q.hx * 0.45, -q.hy * 0.45, 0.85, c[1], 0.4);
      put(0, 0, 1.08, c[0], 1);
      put(0, 0, wob * 0.96, c[1], 1);
      put(-0.03, -0.05, 0.55, c[2], 1);
      if (view.hitboxes) {
        g.save(); g.translate(q.x, q.y); g.rotate(turn); g.lineCap = "round"; g.strokeStyle = "rgba(255,42,42,.55)"; g.lineWidth = Spell.SHAPES[q.shape].rad * 2;
        g.beginPath(); for (const [x0, y0, x1, y1] of Spell.SHAPES[q.shape].segs) { g.moveTo(x0, y0); g.lineTo(x1 + 0.001, y1); } g.stroke(); g.restore();
      }
      if (s.freeze <= 0 && Math.random() < 0.5) bits.push({ x, y, vx: -q.hx * 2 + (Math.random() - 0.5) * 3, vy: -q.hy * 2 + (Math.random() - 0.5) * 3, life: 1, fade: 0.05, col: c[2], size: 0.12 });
    }
  }

  function trail(L) { // the mark an attack leaves
    const m = MOVES[L.trailMove], a = L.trail;
    if (!m || a <= 0) return;
    g.save();
    g.translate(L.tx, L.ty);
    g.rotate(Math.atan2(L.fy, L.fx));
    g.fillStyle = `rgba(${L.look.trail},${(m.heavy ? 0.95 : 0.8) * a})`;
    slash(m, a);
    g.fill();
    g.restore();
  }

  // The same area, faint and filling up, while the blow is still being wound up.
  function warning(p, x, y, t, col) {
    const m = MOVES[p.move], k = clamp(t / m.su);
    if (m.shape === "counter") return;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(p.fy, p.fx));
    slash(m, 1);
    g.fillStyle = `rgba(${col},${0.1 + 0.22 * k})`; g.fill();
    g.strokeStyle = `rgba(${col},${0.25 + 0.5 * k})`; g.lineWidth = 0.05; g.stroke();
    g.restore();
  }

  // The outline of a blow; it fills the area that hits. a runs from 1 (fresh) to 0.
  function slash(m, a) {
    g.beginPath();
    if (m.shape === "stab") {
      const x0 = BODY_R, x1 = BODY_R + m.len, w = (m.wid / 2) * (0.35 + 0.65 * a);
      g.moveTo(x0, 0);
      g.quadraticCurveTo(x0 + m.len * 0.55, -w * 1.5, x1, 0);
      g.quadraticCurveTo(x0 + m.len * 0.55, w * 1.5, x0, 0);
    } else if (m.shape === "spin") {
      const r = BODY_R + m.len;
      g.arc(0, 0, r, 0, TAU);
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
  }

  function fighter(s, p, i, x, y, t, dt) {
    const L = look[i], K = LOOKS[i];
    const ps = pose(s, p, t), ang = Math.atan2(p.fy, p.fx);
    if (p.state === "stun" && s.freeze > 0 && !calm) x += Math.sin(s.freeze * 2.6) * 0.09;
    const lat = ps.lat || 0, bx = x + p.fx * ps.lean - p.fy * lat, by = y + p.fy * ps.lean + p.fx * lat;
    const flip = ps.flip < 0 ? -1 : 1;
    if (Spell.stage(p) === "start") warning(p, x, y, t, K.trail);

    // cloak: hangs behind and lags the movement
    const tx = -p.fx * 0.42 - L.trailX, ty = -p.fy * 0.42 - L.trailY;
    const tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
    const cloak = (ox, oy, k, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(bx + ox + nx * 0.44 * k, by + oy + ny * 0.44 * k);
      g.quadraticCurveTo(bx + ox + tx * 0.9 + nx * 0.5 * k, by + oy + ty * 0.9 + ny * 0.5 * k, bx + ox + tx * 1.5 + nx * 0.2, by + oy + ty * 1.5 + ny * 0.2);
      g.quadraticCurveTo(bx + ox + tx * 1.25, by + oy + ty * 1.25, bx + ox + tx * 1.5 - nx * 0.2, by + oy + ty * 1.5 - ny * 0.2);
      g.quadraticCurveTo(bx + ox + tx * 0.9 - nx * 0.5 * k, by + oy + ty * 0.9 - ny * 0.5 * k, bx + ox - nx * 0.44 * k, by + oy - ny * 0.44 * k);
      g.arc(bx + ox, by + oy, 0.44 * k, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
      g.fill();
    };
    cloak(0.14, 0.2, 1, "rgba(28,34,48,.3)");
    cloak(0, 0, 1, K.dark);
    cloak(-0.03, -0.05, 0.82, K.cloak);

    // sword arm
    g.save();
    g.translate(bx, by);
    g.rotate(ang + ps.spin);
    g.scale(1, flip);
    const hx = ps.out, hy = 0.34 * (1 - clamp(ps.out - 0.45));
    const sword = (ox, oy, shadow) => {
      g.save();
      g.translate(hx + ox, hy + oy);
      g.rotate(ps.ang);
      if (shadow) { g.fillStyle = "rgba(28,34,48,.28)"; g.fillRect(-0.2, -0.05, 1.45, 0.1); }
      else {
        g.fillStyle = "#2a2226"; g.fillRect(-0.28, -0.055, 0.34, 0.11);
        g.fillStyle = "#d9b45b"; g.fillRect(0.04, -0.14, 0.07, 0.28);
        g.fillStyle = "#f7fafb"; g.beginPath(); g.moveTo(0.11, -0.065); g.lineTo(1.1, -0.065); g.lineTo(1.28, 0.05); g.lineTo(0.11, 0.065); g.fill();
        g.fillStyle = "#97a4ad"; g.fillRect(0.11, 0.0, 1.05, 0.05);
      }
      g.restore();
    };
    sword(0.1, 0.16, true);
    g.strokeStyle = K.dark; g.lineWidth = 0.2; g.lineCap = "round";
    g.beginPath(); g.moveTo(0.05, 0.3); g.lineTo(hx, hy); g.stroke();
    sword(0, 0, false);
    disc(g, hx, hy, 0.1, "#e8c3a0");
    g.restore();

    // hat
    const hatX = bx + p.fx * 0.07, hatY = by + p.fy * 0.07;
    g.save();
    g.translate(hatX, hatY);
    disc(g, 0, 0, 0.45, K.hatDark);
    disc(g, -0.025, -0.035, 0.415, K.hat);
    g.rotate(ang);
    g.strokeStyle = K.hatDark; g.lineWidth = 0.022;
    g.beginPath();
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; g.moveTo(Math.cos(a) * 0.17, Math.sin(a) * 0.17); g.lineTo(Math.cos(a) * 0.41, Math.sin(a) * 0.41); }
    g.stroke();
    g.strokeStyle = K.band; g.lineWidth = 0.075;
    g.beginPath(); g.arc(0, 0, 0.18, 0, TAU); g.stroke();
    g.lineWidth = 0.06;
    g.beginPath(); g.moveTo(-0.18, 0.04); g.quadraticCurveTo(-0.45, 0.14, -0.62 - Math.hypot(L.trailX, L.trailY) * 0.5, 0.05); g.moveTo(-0.18, -0.04); g.quadraticCurveTo(-0.42, -0.02, -0.55 - Math.hypot(L.trailX, L.trailY) * 0.4, -0.12); g.stroke();
    disc(g, 0, 0, 0.06, K.hatDark);
    // front peak, so the facing is readable at a glance
    g.fillStyle = K.band;
    g.beginPath(); g.moveTo(0.46, 0); g.lineTo(0.3, -0.12); g.lineTo(0.3, 0.12); g.fill();
    g.restore();

    if (L.flash > 0) { g.globalAlpha = L.flash; disc(g, bx, by, 0.52, "#fff"); g.globalAlpha = 1; }

    // wind-up glint on heavies, open parry
    if (Spell.stage(p) === "start" && MOVES[p.move].heavy && MOVES[p.move].shape !== "counter") {
      const k = clamp(t / MOVES[p.move].su);
      g.strokeStyle = `rgba(255,255,255,${0.35 + 0.6 * k})`; g.lineWidth = 0.07;
      g.beginPath(); g.arc(bx, by, 1.25 - 0.65 * k, 0, TAU); g.stroke();
    }
    if (Spell.guards(s, p)) {
      g.strokeStyle = "rgba(255,243,196,.95)"; g.lineWidth = 0.1;
      g.beginPath(); g.arc(bx, by, 0.68, 0, TAU); g.stroke();
    }
    // posture, under the feet where the eyes already are
    const strain = 1 - p.posture / 100; // shown as a bar that fills up
    if (strain > 0.005) {
      g.fillStyle = "rgba(24,28,38,.65)"; g.fillRect(x - 0.6, y + 0.78, 1.2, 0.15);
      g.fillStyle = strain > 0.7 ? "#ff6a3d" : "#f4d067"; g.fillRect(x - 0.57, y + 0.81, 1.14 * strain, 0.09);
    }
    if (p.state === "stun" && p.walled) { // stars going round the head
      for (let j = 0; j < 4; j++) {
        const q = (calm ? 0 : s.frame * 0.13) + (j / 4) * TAU;
        g.save(); g.translate(bx + Math.cos(q) * 0.72, by - 0.25 + Math.sin(q) * 0.32); g.rotate(q); g.scale(0.17, 0.17);
        shapePath(g, 3, 1); g.fillStyle = "#ffe08a"; g.fill(); g.strokeStyle = "#5a4310"; g.lineWidth = 0.3; g.stroke(); g.restore();
      }
    }
    if (view.hitboxes) boxes(p, x, y);
  }

  function boxes(p, x, y) {
    g.save();
    g.translate(x, y);
    g.lineWidth = 0.05;
    g.strokeStyle = p.state === "dash" && p.t < Spell.DASH_SAFE ? "#7dffb0" : "#fff";
    g.beginPath(); g.arc(0, 0, BODY_R, 0, TAU); g.stroke();
    const st = Spell.stage(p);
    if (st) {
      const m = MOVES[p.move];
      g.rotate(Math.atan2(p.fy, p.fx));
      g.strokeStyle = st === "active" ? "#ff2a2a" : st === "start" ? "#ffd23d" : "rgba(20,24,34,.5)";
      g.beginPath();
      if (m.shape === "spin") g.arc(0, 0, BODY_R + m.len, 0, TAU);
      else if (m.shape !== "counter") { const h = Spell.box(m); g.rect(h.x0, h.y0, h.x1 - h.x0, h.y1 - h.y0); }
      g.stroke();
      if (st === "active") { g.fillStyle = "rgba(255,42,42,.25)"; g.fill(); }
    }
    g.restore();
  }

  // prev holds last step's positions; a is how far we are towards the next step.
  function draw(s, prev, a, dt) {
    const f = Math.min(3, dt * 60), stopped = s.freeze > 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    let sx = 0, sy = 0;
    if (!calm) {
      sx = (kickX + (Math.random() - 0.5) * shake) * U * 0.6;
      sy = (kickY + (Math.random() - 0.5) * shake) * U * 0.6;
    }
    shake *= Math.pow(0.86, f); kickX *= Math.pow(0.8, f); kickY *= Math.pow(0.8, f);
    const pos = s.players.map((p, i) => ({ x: prev[i].x + (p.x - prev[i].x) * a, y: prev[i].y + (p.y - prev[i].y) * a }));
    const gone = s.players.map((p) => Spell.hidden(s, p));
    follow(s, pos, gone, dt);
    g.fillStyle = "#dfe8ee"; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(dpr * U, 0, 0, dpr * U, (cx + sx - cam.x * U) * dpr, (cy + sy - cam.y * U) * dpr);
    g.drawImage(ground, -gx, -gy, gx * 2, gy * 2);

    s.players.forEach((p, i) => {
      const L = look[i];
      L.look = LOOKS[i];
      const vx = (p.x - prev[i].x) * 60, vy = (p.y - prev[i].y) * 60;
      if (!stopped) {
        const k = 1 - Math.pow(0.8, f), sp = Math.hypot(vx, vy), cap = Math.min(1, 9 / (sp || 1)) * 0.075;
        L.trailX += (vx * cap - L.trailX) * k; L.trailY += (vy * cap - L.trailY) * k;
        L.flash = Math.max(0, L.flash - 0.14 * f);
        L.trail = Math.max(0, L.trail - 0.09 * f);
      }
      if (Spell.stage(p) === "active") Object.assign(L, { trail: 1, trailMove: p.move, fx: p.fx, fy: p.fy, tx: pos[i].x, ty: pos[i].y });
      if (!stopped && (p.state === "dash" || (p.state === "attack" && MOVES[p.move].shape === "counter" && p.t < 9) || Math.hypot(p.kx, p.ky) > 11)) ghosts.push({ i, x: pos[i].x, y: pos[i].y, life: 1 });
    });

    for (const c of cracks) { // the wall and floor split where somebody was thrown in
      g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.globalAlpha = Math.min(1, c.life * 2);
      g.strokeStyle = "#241d21"; g.lineWidth = 0.1; g.lineJoin = "miter"; g.beginPath();
      for (let j = -2; j <= 2; j++) { const q = j * 0.5, r = 1.7 - Math.abs(j) * 0.3; g.moveTo(-0.3, 0); g.lineTo(Math.cos(q) * r * 0.45, Math.sin(q) * r * 0.45 + 0.1); g.lineTo(Math.cos(q + 0.12) * r * 0.7, Math.sin(q + 0.12) * r * 0.7); g.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
      g.stroke(); g.restore();
      if (!stopped) c.life -= 0.006 * f;
    }
    cracks = cracks.filter((c) => c.life > 0);
    marks(s);
    s.players.forEach((p, i) => under(s, i, pos[i].x, pos[i].y, gone[i]));
    barriers(s);

    for (const q of ghosts) if (!gone[q.i]) { g.globalAlpha = q.life * 0.3; disc(g, q.x, q.y, 0.45, LOOKS[q.i].cloak); q.life -= 0.09 * f; }
    g.globalAlpha = 1;
    ghosts = ghosts.filter((q) => q.life > 0);

    // whoever is attacking is drawn on top
    const order = Spell.stage(s.players[0]) ? [1, 0] : [0, 1];
    for (const i of order) if (!gone[i]) fighter(s, s.players[i], i, pos[i].x, pos[i].y, s.players[i].t + (stopped ? 0 : a), dt);
    steam(s);
    for (const i of order) trail(look[i]);
    spells(s, stopped ? 0 : a);

    for (const b of bits) {
      if (b.ring) {
        g.strokeStyle = `rgba(255,255,255,${b.life})`; g.lineWidth = 0.16 * b.life;
        g.beginPath(); g.arc(b.x, b.y, b.size * (1.15 - b.life * 0.85), 0, TAU); g.stroke();
      } else {
        g.globalAlpha = Math.min(1, b.life * 1.4);
        g.strokeStyle = b.col; g.lineWidth = b.size; g.lineCap = "round";
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); g.stroke();
        g.globalAlpha = 1;
      }
      b.x += (b.vx / 60) * f; b.y += (b.vy / 60) * f; b.vx *= Math.pow(0.9, f); b.vy *= Math.pow(0.9, f); b.life -= b.fade * f;
    }
    bits = bits.filter((b) => b.life > 0);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = "center";
    g.font = `700 ${Math.max(15, U * 0.5)}px "Zen Kaku Gothic New", sans-serif`;
    for (const w of words) {
      const q = toScreen(w.x, w.y);
      g.globalAlpha = Math.min(1, w.life * 2);
      g.lineWidth = 5; g.lineJoin = "round"; g.strokeStyle = "#232a36"; g.fillStyle = "#fff";
      const ty = q.y - U * (0.9 + (1 - w.life) * 0.6);
      g.strokeText(w.text, q.x, ty); g.fillText(w.text, q.x, ty);
      w.life -= 0.022 * f;
    }
    g.globalAlpha = 1;
    words = words.filter((w) => w.life > 0);

    g.fillStyle = "rgba(255,255,255,.85)";
    for (const k of flakes) {
      k.y += 0.0011 * k.s * f; k.x += 0.0005 * k.s * f;
      if (k.y > 1) { k.y = 0; k.x = Math.random(); }
      if (k.x > 1) k.x = 0;
      g.beginPath(); g.arc(k.x * W, k.y * H, k.s * 1.9, 0, TAU); g.fill();
    }
  }

  function reset() { bits = []; words = []; ghosts = []; cracks = []; shake = 0; look[0] = fresh(); look[1] = fresh(); cam.set = false; seenAt = [null, null]; }

  Spell.View = { cam, init, resize, draw, react, reset, toScreen, view };
})();
