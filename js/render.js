// Draws a fight in pixel art. It reads the simulation and its events and never changes them.
// The world is drawn small, one art pixel per real pixel, and then enlarged to fit the camera.
(function () {
  const Spell = window.Spell;
  const { ARENA_R, BODY_R, MOVES } = Spell, { PPU } = Spell.Pixels, Art = Spell.Art, Scene = Spell.Scene;
  const TAU = Math.PI * 2, { EL, KNIGHTS } = Art;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // screen is what people see; g draws on low, the small picture; big is the step between them.
  let cv, screen, W = 0, H = 0, dpr = 1, ground = null, groundKey = "", arena = Spell.ARENAS[0];
  const low = document.createElement("canvas"), big = document.createElement("canvas");
  const g = low.getContext("2d"), bg = big.getContext("2d");
  let left = 0, top = 0; // the arena pixel at the small picture's top left corner

  // U is screen pixels per unit now, U0 the same with the whole arena in view.
  // (cx, cy) is the middle of the play area on screen, cam the spot in the arena shown there.
  let U = 40, U0 = 40, cx = 0, cy = 0, gx = 1, gy = 1;
  const ZOOM_MAX = 1.9;
  const cam = { x: 0, y: 0, z: 1, set: false };
  let seenAt = [null, null];
  let shake = 0, kickX = 0, kickY = 0;
  let bits = [], words = [], pollen = [], ghosts = [], cracks = [], blasts = [];
  const look = [fresh(), fresh()];
  const lookOf = (i) => look[i] || (look[i] = fresh());
  const side = (i) => (i ? 1 : 0);
  let world = null; // the adventure being played, or nothing during a duel
  const view = { hitboxes: false };
  let skin = [0, 1]; // the look of each player: side + 2 * hero
  let padL = 0, padR = 0; // room beside the arena for thumbs, on a phone held sideways

  function fresh() { return { flash: 0, trailX: 0, trailY: 0, walk: 0, trail: 0, trailMove: null, ang: 0, tx: 0, ty: 0 }; }

  function init(canvas) {
    cv = canvas;
    screen = cv.getContext("2d");
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    for (let i = 0; i < (calm ? 0 : 26); i++) pollen.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.9 });
  }

  function resize() {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = w; H = h;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const hud = document.getElementById("hud");
    const above = view.hud ? hud.offsetHeight + 8 : 12;
    const thumbs = view.hud && document.body.classList.contains("touch") && innerWidth > innerHeight;
    padL = thumbs ? 120 : 0; padR = thumbs ? 216 : 0;
    U0 = Math.min(w - padL - padR - 16, h - above - 12) / (ARENA_R * 2 + 2.6);
    U = U0 * cam.z;
    cx = padL + (w - padL - padR) / 2;
    cy = above + (h - above - 12) / 2;
    view.playH = h - above - 12;
    gx = Math.ceil(Math.max(cx, W - cx) / U0 + 1.5); gy = Math.ceil(Math.max(cy, H - cy) / U0 + 1.5); // half the painted ground, in units
    const key = gx + "|" + gy + "|" + arena.name;
    if (!world && key !== groundKey) { ground = Scene.paint(gx * 2 * PPU, gy * 2 * PPU, arena); groundKey = key; }
    low.width = Math.ceil((W / U0) * PPU) + 6;
    low.height = Math.ceil((H / U0) * PPU) + 6;
  }

  const toScreen = (x, y) => ({ x: cx + (x - cam.x) * U, y: cy + (y - cam.y) * U });

  // Keeps both fighters in view, as close as possible, and widens for spells in the air
  // and for the spot where one is about to appear.
  function follow(s, pos, gone, dt) {
    if (world) { // stays with the adventurer, a little towards whoever they face
      const h = pos[0], t = s.players[0].target, q = t && pos[t] && !s.players[t].off ? pos[t] : h, k = cam.set ? 1 - Math.exp(-6 * dt) : 1;
      cam.z = W < 520 ? 1.75 : 1.6; U = U0 * cam.z;
      cam.x += (h.x + (q.x - h.x) * 0.2 - cam.x) * k; cam.y += (h.y + (q.y - h.y) * 0.2 - cam.y) * k;
      cam.set = true;
      const { w, h: high } = world.map, top = cy - view.playH / 2;
      cam.x = W > w * U ? w / 2 : Math.max(cx / U, Math.min(w - (W - cx) / U, cam.x));
      cam.y = view.playH > high * U ? high / 2 : Math.max((cy - top) / U, Math.min(high - (H - cy) / U, cam.y));
      return;
    }
    s.players.forEach((p, i) => { if (!gone[i] || !seenAt[i]) seenAt[i] = pos[i]; }); // steam hides you from the camera too
    const all = seenAt.map((q) => [q.x, q.y, 1]);
    for (const q of s.spells) if (q.x * q.x + q.y * q.y < ARENA_R * ARENA_R) all.push([q.x, q.y, 0.4]);
    s.players.forEach((p, i) => { if (p.state === "cast" && p.t < Spell.CAST_FRAMES && !(gone[i] && p.runes[0] === 1)) { const o = Spell.spellStart(s, i); all.push([o.x, o.y, 0.4]); } });
    const box = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [99, 99, -99, -99]);
    const [x0, y0, x1, y1] = box(all);
    const halfW = (W - padL - padR) / 2, up = cy - (view.hud ? cy - view.playH / 2 : 0), down = H - cy;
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
    const west = -gx + cx / U + 0.6, east = gx - (W - cx) / U - 0.6, top = -gy + cy / U + 0.6, bottom = gy - (H - cy) / U - 0.6;
    cam.x = west > east ? 0 : Math.max(west, Math.min(east, cam.x));
    cam.y = top > bottom ? 0 : Math.max(top, Math.min(bottom, cam.y));
  }

  // Puts a sprite with its standing point on a spot in the arena, always on whole pixels.
  function put(s, x, y, dx, dy) {
    g.drawImage(s, Math.round(x * PPU) - left - s.ox + (dx || 0), Math.round(y * PPU) - top - s.oy + (dy || 0));
  }
  function dot(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x * PPU) - left, Math.round(y * PPU) - top, w, h); }

  // ---- reactions to what happened ----
  function burst(x, y, n, speed, cols, size, nx, ny) {
    for (let i = 0; i < n; i++) {
      const a = nx === undefined ? Math.random() * TAU : Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.5;
      const v = speed * (0.3 + Math.random() * 0.9);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: 0.03 + Math.random() * 0.045, col: cols[i % cols.length], size: Math.random() < 0.4 ? size + 1 : size });
    }
  }
  const wave = (x, y, size, fade, col) => bits.push({ ring: true, x, y, life: 1, fade, size, col: col || "#ffffff", vx: 0, vy: 0 });
  const say = (x, y, text) => words.push({ x, y, text, life: 1 });
  const DUST = ["#d9c58a", "#b99c5e", "#eadfae"], STEEL = ["#ffffff", "#fff3b0", "#ffd257"], CHIPS = ["#a3a1a9", "#dedbd2", "#7f7d8c"];

  // Numbers over whoever lost health, a small trickle such as fire counted together.
  function numbers(s) {
    s.players.forEach((p, i) => {
      const L = lookOf(i);
      if (L.hp === undefined || p.off || p.hp > L.hp) { L.hp = p.hp; L.owed = 0; return; }
      L.owed = (L.owed || 0) + L.hp - p.hp; L.hp = p.hp;
      if (L.owed >= 5 || (L.owed >= 1 && p.sinceHit < 2)) { words.push({ x: p.x + (Math.random() - 0.5) * 0.8, y: p.y, text: String(Math.round(L.owed)), life: 1, small: true, col: i ? "#fff6dc" : "#ff9a7a" }); L.owed = 0; }
    });
  }

  function react(s) {
    if (s.adv) numbers(s);
    const jolt = (n, e, k) => { shake = Math.max(shake, n); if (k) { kickX = e.nx * k; kickY = e.ny * k; } };
    for (const e of s.events) {
      const p = s.players[e.who];
      if (e.type === "slain") { burst(e.x, e.y, 34, 9, (KNIGHTS[Art.LOOKS[Spell.World.MONSTERS[e.monster].look]].skin || (e.monster === "orc" || e.monster === "brute" ? ["#4a7f35", "#9ccb62", "#2f5a2c"] : ["#e6dcc0", "#fffbea", "#8d8068"])).slice(0, 3), 3); wave(e.x, e.y, 1.6, 0.05); words.push({ x: e.x, y: e.y - 0.6, text: `+${e.xp} xp`, life: 1.4, small: true, col: "#ffd257" }); }
      if (e.type === "shield") { wave(e.x, e.y, e.gone ? 1.7 : 0.95, 0.09, "#a9ccff"); if (e.gone) burst(e.x, e.y, 18, 8, ["#cfe6ff", "#6f9fe8", "#ffffff"], 2); }
      if (e.type === "evade") words.push({ x: e.x, y: e.y, text: "Evaded", life: 1, small: true, col: "#c4e6ff" });
      if (e.type === "crit") words.push({ x: e.x, y: e.y - 0.5, text: "Critical", life: 1, small: true, col: "#ffd257" });
      if (e.type === "wake") say(p.x, p.y, "!");
      if (e.type === "level") { const h = s.players[0]; wave(h.x, h.y, 3, 0.03, "#ffd257"); burst(h.x, h.y, 50, 9, STEEL, 2); say(h.x, h.y, `Level ${e.level}`); }
      if (e.type === "chest") burst(e.x, e.y, 30, 7, STEEL, 2);
      if (e.type === "drink") { burst(p.x, p.y, 20, 5, ["#ff7d5e", "#ffd3c4", "#ffffff"], 2); wave(p.x, p.y, 1.4, 0.05, "#ff7d5e"); }
      if (e.type === "locked") say(p.x, p.y, `No rune in slot ${e.value}`);
      if (e.type === "attack") lookOf(e.who).trail = 0;
      if (e.type === "hit") {
        lookOf(e.target).flash = 1;
        burst(e.x, e.y, e.heavy ? 26 : 10, e.heavy ? 14 : 8, STEEL, e.heavy ? 2 : 1, e.nx, e.ny);
        wave(e.x, e.y, e.heavy ? 1.7 : 0.8, e.heavy ? 0.06 : 0.1);
        jolt(e.heavy ? 0.32 : 0.1, e, e.heavy ? 0.4 : 0.12);
      }
      if (e.type === "counter") {
        lookOf(e.target).flash = 1;
        burst(e.x, e.y, 28, 13, STEEL, 2, e.nx, e.ny);
        wave(e.x, e.y, 2, 0.05, "#fff3b0");
        say(p.x, p.y, "Counter"); jolt(0.3, e, 0.35);
      }
      if (e.type === "parry") { burst(e.x, e.y, 22, 11, STEEL, 1); wave(e.x, e.y, 1.8, 0.05, "#fff3b0"); say(p.x, p.y, "Parry"); jolt(0.14); }
      if (e.type === "perfect") { say(e.x, e.y, "Perfect dodge"); wave(e.x, e.y, 1.2, 0.05); }
      if (e.type === "wall") {
        burst(e.x, e.y, 20, 7, CHIPS, 2, -e.nx, -e.ny);
        jolt(e.stunned ? 0.55 : 0.25);
        if (e.stunned) {
          cracks.push({ x: e.x, y: e.y, a: Math.atan2(-e.ny, -e.nx), life: 1 });
          burst(e.x, e.y, 20, 11, CHIPS, 3, -e.nx, -e.ny);
          wave(e.x, e.y, 3, 0.04);
          say(p.x, p.y, "Stunned"); lookOf(e.who).flash = 1;
        }
      }
      if (e.type === "fall") { say(e.x, e.y, "Falls"); burst(e.x, e.y, 14, 6, CHIPS, 2); jolt(0.25); }
      if (e.type === "climb") { wave(e.x, e.y, 1.8, 0.05, "#fff3b0"); burst(e.x, e.y, 14, 5, STEEL, 1); }
      if (e.type === "vent") { burst(e.x, e.y, 26, 11, EL[2].slice(1), 3); wave(e.x, e.y, e.r + 0.4, 0.05, EL[2][2]); }
      if (e.type === "rune") { wave(p.x, p.y, 1.5, 0.06); say(p.x, p.y, Spell.runeName(e.slot, e.value)); }
      if (e.type === "release") { burst(e.x, e.y, 16, 7, EL[e.skin || e.el].slice(1), 2); wave(e.x, e.y, 1.6, 0.06, EL[e.skin || e.el][2]); }
      if (e.type === "spellHit") {
        lookOf(e.target).flash = 1;
        burst(e.x, e.y, e.small ? 14 : 40, e.small ? 9 : 13, EL[e.skin || e.el].slice(1), 2);
        wave(e.x, e.y, e.small ? 1.1 : 2.2, e.small ? 0.08 : 0.045, EL[e.skin || e.el][2]);
        jolt(e.small ? 0.14 : 0.4, e, e.small ? 0.12 : 0.4);
      }
      if (e.type === "burst") {
        blasts.push({ x: e.x, y: e.y, r: e.r, el: e.skin || e.el, life: 1 });
        burst(e.x, e.y, 46, 15, EL[e.skin || e.el].slice(1), 3);
        wave(e.x, e.y, e.r + 0.5, 0.05, EL[e.skin || e.el][2]); jolt(0.3);
      }
      if (e.type === "split") { burst(e.x, e.y, 18, 9, EL[e.skin || e.el].slice(1), 2); wave(e.x, e.y, 1.2, 0.08, EL[e.skin || e.el][2]); }
      if (e.type === "arc") { const n = Math.ceil(Math.hypot(e.tx - e.x, e.ty - e.y) * 6); for (let j = 0; j <= n; j++) bits.push({ x: e.x + ((e.tx - e.x) * j) / n + (Math.random() - 0.5) * 0.4, y: e.y + ((e.ty - e.y) * j) / n + (Math.random() - 0.5) * 0.4, vx: 0, vy: 0, life: 1, fade: 0.07, col: EL[14][1 + (j % 3)], size: 2 }); burst(e.tx, e.ty, 10, 7, EL[14].slice(1), 2); }
      if (e.type === "crack") { burst(e.x, e.y, 22, 9, ["#8f5a2f", "#bd8246", "#e6bf7c"], 2); jolt(0.15); }
      if (e.type === "clank") burst(e.x, e.y, 8, 7, ["#e6bf7c", "#bd8246"], 1);
      if (e.type === "react") burst(e.x, e.y, 10, 5, { 2: ["#ffd257"], 5: ["#fff7b0"], 6: ["#ffffff"], 7: ["#b8ee6a"] }[e.el], 2);
      if (e.type === "shock") { lookOf(e.who).flash = 0.8; burst(e.x, e.y, 14, 8, ["#fff27a", "#ffffff"], 1); }
      if (e.type === "dash") burst(p.x, p.y + 0.3, 8, 3, DUST, 2);
    }
  }

  const ease = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
  const clamp = (v) => Math.max(0, Math.min(1, v));

  // Where the sword is: angle from the facing, how far the hand is out, and body lean.
  function pose(s, p, t) {
    const rest = { ang: 0.75, out: 0.38, lean: 0, spin: 0 };
    if (p.state === "parry") return t < Spell.parryTime(s, p) ? { ang: 1.75, out: 0.55, lean: 0, spin: 0 } : { ang: 1.2, out: 0.3, lean: -0.05, spin: 0 };
    if (p.state === "stun") return { ang: 2.1, out: 0.3, lean: -0.14, spin: 0 };
    if (p.state === "dash") return { ang: 2.5, out: 0.35, lean: 0.1, spin: 0 };
    if (p.state === "drink") return { ang: 2.3, out: 0.2, lean: -0.08, spin: 0 };
    if (p.state === "rune") return { ang: 1.45, out: 0.5, lean: 0, spin: 0 };
    if (p.state === "cast") return t < Spell.CAST_FRAMES ? { ang: 1.5, out: 0.2, lean: -0.1, spin: 0 } : { ang: 0, out: 0.8, lean: 0.15, spin: 0 };
    if (p.state !== "attack") return rest;
    const m = Spell.moveOf(p), rec = Spell.recovery(s, m);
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

  // ---- the floor ----
  function marks(s) {
    // In passes, so marks that overlap melt into one puddle, thicket or fire.
    const T = s.frame, r = (m) => Math.max(1, Math.round(m.r * Math.min(1, m.t / 30) * PPU));
    const flatOnes = s.marks.filter((m) => m.el <= 5);
    for (const inner of [0, 1]) for (const m of flatOnes) put(Art.pool(m.el, r(m), inner), m.x, m.y);
    for (const m of flatOnes) {
      const h = (m.id * 2.399) % TAU, q = m.r * 0.4, x = m.x + Math.cos(h) * q, y = m.y + Math.sin(h) * q;
      if (m.t < 24 && T % 4 < 2) continue; // flickers just before it goes
      if (m.el === 1 || m.el === 5) put(Art.glint(((T >> 4) + m.id) % 4), x, y);
      if (m.el === 2) { put(Art.flame(((T >> 3) + m.id) % 4), x, y); if (m.id % 2) put(Art.flame(((T >> 3) + m.id + 2) % 4), m.x - Math.cos(h) * q, m.y - Math.sin(h) * q); }
      if (m.el === 3) put(Art.bramble(m.id % 9), m.x, m.y);
      if (m.el === 4 || (m.el === 5 && (m.id + (T >> 3)) % 3 === 0)) put(Art.spark(((T >> 2) + m.id * 5) % 16), x, y);
    }
  }

  function steam(s) { // drawn over the fighters, which it hides
    const S = s.marks.filter((m) => m.el === 6), T = calm ? 0 : s.frame;
    for (const k of [0, 1, 2]) for (const m of S) {
      if (k === 2 && m.id % 2) continue;
      const a = m.id * 1.7 + T * 0.015;
      put(Art.puff(Math.max(2, Math.round((m.r * Math.min(1, m.t / 40)) * PPU)), k), m.x + Math.cos(a) * 0.12, m.y + Math.sin(a) * 0.12);
    }
  }

  // Frozen for a while: a rim of ice at the feet. Echoes to come glow where they will start.
  function chilled(p, x, y) { put(Art.ring(Math.round(0.75 * PPU), EL[11][p.chill % 20 < 10 ? 1 : 2]), x, y + 0.1); if (!calm && p.chill % 6 === 0) bits.push({ x: x + Math.random() - 0.5, y: y + Math.random() - 0.5, vx: 0, vy: -1, life: 1, fade: 0.04, col: EL[11][2], size: 2 }); }
  function echoes(s) { for (const w of s.later || []) if (!w.totem) put(Art.ring(Math.round((0.5 + w.t * 0.02) * PPU), EL[w.spell.extra.skin][1]), w.o.x, w.o.y); }
  function under(s, i, x, y, gone) { // rune circle, clone and the warning where a spell will appear
    const p = s.players[i];
    if (p.clone) {
      const q = p.clone, d = Art.dirOf(p.fx, p.fy), key = Art.knightKey(skin[i], d, 0), body = Art.knight(skin[i], d, 0);
      put(Art.ring(11, KNIGHTS[side(i)].slash), q.x, q.y);
      const edge = Art.flat(body, key, KNIGHTS[side(i)].slash), px = 1 / PPU;
      put(edge, q.x - px, q.y); put(edge, q.x + px, q.y); put(edge, q.x, q.y - px); put(edge, q.x, q.y + px);
      g.globalAlpha = calm || (s.frame >> 3) % 2 ? 0.7 : 0.55;
      put(body, q.x, q.y);
      g.globalAlpha = 1;
    }
    if (p.runes.length && !gone) put(Art.sigil(p.runes), x, y);
    if (p.state === "rune" && !gone) {
      const n = 28, k = clamp(p.t / Spell.runeTime(s, p)) * n;
      for (let j = 0; j < n; j++) {
        const a = -TAU / 4 + (j / n) * TAU, qx = x + Math.cos(a) * 1.85, qy = y + Math.sin(a) * 1.85;
        dot(qx - 0.1, qy - 0.1, 4, 4, "#2b2233");
        dot(qx - 0.04, qy - 0.04, 2, 2, j < k ? "#fff3b0" : "#6b6680");
      }
    }
    if (p.state === "cast" && p.t < Spell.CAST_FRAMES) {
      const o = Spell.spellStart(s, i), k = p.t / Spell.CAST_FRAMES, el = p.runes[3];
      put(Art.ring(Math.round((2.3 - 1.2 * k) * PPU), EL[el][0]), o.x, o.y, 1, 1);
      put(Art.ring(Math.round((2.3 - 1.2 * k) * PPU), EL[el][2]), o.x, o.y);
      if (k > 0.6 || p.t % 4 < 2) { g.globalAlpha = 0.45 + 0.5 * k; put(Art.bolt(p.runes[1], el, Math.atan2(o.dy, o.dx), 0), o.x, o.y); g.globalAlpha = 1; }
    }
  }

  function spells(s, a) {
    for (const q of s.spells) {
      if (q.hold > 0) continue; // still to come
      const el = q.skin || q.el, x = q.x + q.sx * a, y = q.y + q.sy * a, C = EL[el], star = q.shape === 3 || q.shape === 12 || q.shape === 14;
      const ang = star ? s.frame * (q.rest ? 0.02 : q.shape === 14 ? 0.16 : 0.3) + q.id : Math.atan2(q.hy, q.hx), kind = q.shape === 3 ? 6 : q.shape, b = Art.bolt(kind, el, ang, (s.frame >> 2) % 3), key = `bo${kind}|${el}|${(((ang % TAU) + TAU) % TAU).toFixed(1)}|0`;
      g.globalAlpha = 0.3; put(Art.flat(Art.bolt(kind, el, Math.round((((ang % TAU) + TAU) % TAU) * 10) / 10, 0), key, "#26304a"), x, y + 0.35);
      g.globalAlpha = 1; put(b, x, y - 0.1);
      if (q.rest) { if (!calm && s.frame % 40 < 20) put(Art.ring(Math.round((0.7 + (s.frame % 40) * 0.05) * PPU), C[2]), x, y); continue; }
      if (q.shape === 1 && !calm) put(Art.ring(Math.round((0.95 + 0.08 * Math.sin(s.frame * 0.4)) * PPU), C[2]), x, y - 0.1);
      if (s.freeze <= 0) for (let j = 0; j < (q.shape === 3 || q.shape === 5 || q.shape === 13 ? 1 : 2); j++) {
        const w = q.shape === 4 ? (Math.random() - 0.5) * 3.6 : (Math.random() - 0.5);
        bits.push({ x: x - q.hy * w, y: y + q.hx * w, vx: -q.hx * 3 + (Math.random() - 0.5) * 3, vy: -q.hy * 3 + (Math.random() - 0.5) * 3, life: 1, fade: 0.06, col: C[1 + (j + s.frame) % 3], size: 2 });
      }
    }
  }

  // ---- a knight ----
  // Over the edge: smaller and smaller, until there is nothing left to see.
  function falling(p, i, x, y, t) {
    const k = clamp(t / Spell.FALL_FRAMES), go = ease(k), size = 1 - 0.85 * k, dir = calm ? 0 : Math.floor(t / 5) % 4;
    g.save();
    g.globalAlpha = 1 - clamp((k - 0.6) / 0.4);
    g.translate(Math.round((x + (p.ox - x) * go) * PPU) - left, Math.round((y + (p.oy - y) * go + k * k * 1.2) * PPU) - top);
    g.scale(size, size);
    const body = Art.knight(skin[i], dir, 0);
    g.drawImage(body, -body.ox, -body.oy);
    g.restore();
  }

  // Grates: they glow brighter before the fire comes, with a ring that closes in.
  function vents(s, standing) {
    for (const v of arena.vents) {
      const heat = Spell.ventState(s, v), on = heat === 2;
      put(Scene.grate(v[2], on ? 3 : heat > 0.6 ? 2 : heat > 0 ? 1 : 0), v[0], v[1]);
      if (heat > 0 && !on) put(Art.ring(Math.round(v[2] * PPU * (1.5 - 0.5 * heat)), "#ffd257"), v[0], v[1]);
      if (on) for (let k = 0; k < 12; k++) {
        const a = k * 2.4, d = Math.sqrt((k + 0.5) / 12) * (v[2] - 0.2), y = v[1] + Math.sin(a) * d;
        standing.push({ y, show: () => put(Art.flame(calm ? 0 : ((s.frame >> 2) + k) % 4), v[0] + Math.cos(a) * d, y) });
      }
    }
  }

  function fighter(s, p, i, x, y, t) {
    if (p.state === "fall") return falling(p, i, x, y, t);
    if (p.safe > 0 && !calm && s.frame % 8 < 3) return; // just climbed back: nothing can touch you yet
    const L = lookOf(i), ps = pose(s, p, t), stage = Spell.stage(p), stunned = p.state === "stun";
    if (stunned && s.freeze > 0 && !calm) x += Math.sin(s.freeze * 2.6) * 0.09;
    const lat = ps.lat || 0, fx = p.fx, fy = p.fy;
    const bx = x + fx * ps.lean - fy * lat, by = y + fy * ps.lean + fx * lat;
    const facing = Math.atan2(fy, fx), flip = ps.flip < 0 ? -1 : 1;

    if (stage === "start" && Spell.moveOf(p).shape !== "counter") {
      const k = clamp(t / Spell.moveOf(p).su);
      g.globalAlpha = 0.25 + 0.4 * k;
      put(Art.warning(side(i), p.move, facing), x, y);
      g.globalAlpha = 1;
      if (Spell.moveOf(p).heavy) put(Art.ring(Math.round((1.35 - 0.6 * k) * PPU), "#ffffff"), x, y);
    }
    if (Spell.guards(s, p)) { put(Art.ring(13, "#8c5a16"), x, y, 1, 1); put(Art.ring(13, "#ffe06a"), x, y); put(Art.ring(11, "#fff6c9"), x, y); }

    g.globalAlpha = 0.32; { const z = KNIGHTS[skin[i]].size || 1; put(Art.shadow(Math.round(8 * z), Math.round(4 * z)), x, y + 0.34); } g.globalAlpha = 1;

    const turn = facing + ps.spin, dir = Art.dirOf(Math.cos(turn), Math.sin(turn)), sin = Math.sin(turn), cos = Math.cos(turn);
    const moving = p.state !== "stun" && Math.hypot(p.vx, p.vy) > 0.8;
    const step = moving ? 1 + (Math.floor(L.walk) % 4) : 0;
    const rock = stunned && !calm ? Math.round(Math.sin(s.frame * 0.35)) : 0;
    const body = Art.knight(skin[i], dir, step), bodyKey = Art.knightKey(skin[i], dir, step);
    const flutter = calm ? 0 : Math.sin(s.frame * 0.13 + i * 2);
    const caped = KNIGHTS[skin[i]].caped, cape = caped && Art.cape(skin[i], -cos * 8 - L.trailX * PPU * 1.15 + flutter, 8 - sin * 7 - L.trailY * PPU);

    // the hand, chest high, and the blade
    const hx = ps.out * 1.05, hy = (0.42 * (1 - clamp(ps.out - 0.45))) * flip, blade = turn + ps.ang * flip;
    const handX = bx + cos * hx - sin * hy, handY = by + sin * hx + cos * hy, behind = handY < by - 0.12;
    const hold = () => { if (KNIGHTS[skin[i]].bare) return; const b = Art.sword(blade, skin[i]); put(b, handX, handY - 0.2, rock); put(Art.glove(skin[i]), handX, handY - 0.2, rock); };

    if (behind) hold();
    if (caped && sin >= -0.1) put(cape, bx, by - 0.4, rock);
    put(body, bx, by, rock);
    if (caped && sin < -0.1) put(cape, bx, by - 0.35, rock);
    if (!behind) hold();
    if (L.flash > 0.25) { g.globalAlpha = Math.min(1, L.flash * 1.2); put(Art.flat(body, bodyKey, "#ffffff"), bx, by, rock); g.globalAlpha = 1; }

    if (stunned && p.walled) for (let j = 0; j < 4; j++) { // stars going round the head
      const q = (calm ? 0 : s.frame * 0.13) + (j / 4) * TAU;
      put(Art.star(0), bx + Math.cos(q) * 0.75, by - 1.25 + Math.sin(q) * 0.28);
    }
    if (p.state === "drink") { const up = clamp(p.t / 14); dot(x - 0.12, y - 0.55 - up * 0.35, 4, 6, "#2b2233"); dot(x - 0.06, y - 0.42 - up * 0.35, 2, 3, "#ff5a36"); }
    if (world && i && p.hp < p.kit.hp) { // health of a monster that has been hurt
      const T = world.mobs[i].T, big = T.boss, w = big ? 34 : 22, up = 0.35 + 1.5 * tall(i);
      dot(x - w / 32, y - up, w, 5, "#2b2233"); dot(x - w / 32 + 1 / 16, y - up + 1 / 16, w - 2, 3, "#5a4a5e");
      dot(x - w / 32 + 1 / 16, y - up + 1 / 16, Math.max(1, Math.round((w - 2) * clamp(p.hp / p.kit.hp))), 3, "#dc4540");
    }
    const strain = 1 - p.posture / 100; // posture, shown as a bar that fills up
    if (strain > 0.005) {
      dot(x - 0.69, y + 0.66, 22, 5, "#2b2233");
      dot(x - 0.62, y + 0.72, 20, 3, "#5a4a5e");
      dot(x - 0.62, y + 0.72, Math.max(1, Math.round(20 * strain)), 3, strain > 0.7 ? "#ff5a36" : "#ffd257");
    }
  }

  // How high above its feet a creature reaches, next to an ordinary fighter.
  const tall = (i) => Math.max(1, KNIGHTS[skin[i]].size || 1);

  function boxes(p, x, y) {
    screen.save();
    screen.translate(x, y);
    screen.lineWidth = 0.05;
    screen.strokeStyle = p.state === "dash" && p.t < Spell.DASH_SAFE ? "#7dffb0" : "#fff";
    screen.beginPath(); screen.arc(0, 0, BODY_R, 0, TAU); screen.stroke();
    const st = Spell.stage(p);
    if (st) {
      const m = Spell.moveOf(p);
      screen.rotate(Math.atan2(p.fy, p.fx));
      screen.strokeStyle = st === "active" ? "#ff2a2a" : st === "start" ? "#ffd23d" : "rgba(20,24,34,.5)";
      screen.beginPath();
      if (m.shape === "spin") screen.arc(0, 0, BODY_R + m.len, 0, TAU);
      else if (m.shape !== "counter") { const h = Spell.box(m); screen.rect(h.x0, h.y0, h.x1 - h.x0, h.y1 - h.y0); }
      screen.stroke();
      if (st === "active") { screen.fillStyle = "rgba(255,42,42,.25)"; screen.fill(); }
    }
    screen.restore();
  }

  function dressed(H) {
    const base = (k) => (H.gear[k] ? H.gear[k].base : "");
    return Art.dress(H.gear.weapon ? Spell.World.GEAR[base("weapon")].look : 0, base("head"), base("body"), base("feet"));
  }

  // In a cave you see as far as your own light reaches; it flickers a little.
  function darkness(pos, vw, vh, frame) {
    const x = Math.round(pos.x * PPU) - left, y = Math.round(pos.y * PPU) - top, r = 8.4 * PPU + (calm ? 0 : Math.sin(frame * 0.11) * 3 + Math.sin(frame * 0.037) * 3);
    const d = g.createRadialGradient(x, y, r * 0.3, x, y, r);
    d.addColorStop(0, "rgba(16,10,26,0)"); d.addColorStop(0.55, "rgba(16,10,26,.32)"); d.addColorStop(1, "rgba(16,10,26,.86)");
    g.fillStyle = d; g.fillRect(0, 0, vw, vh);
  }

  // prev holds last step's positions; a is how far we are towards the next step.
  function draw(s, prev, a, dt) {
    if (world !== (s.adv || null)) { const was = !!world; world = s.adv || null; if (was !== !!world) { groundKey = ""; resize(); } }
    if (arena !== Spell.ARENAS[s.arena]) { arena = Spell.ARENAS[s.arena]; resize(); }
    skin = s.players.map((p, i) => (!world ? i + 2 * Math.max(0, p.hero) : i ? Art.LOOKS[Spell.World.MONSTERS[world.mobs[i].type].look] : dressed(world.H)));
    const f = Math.min(3, dt * 60), stopped = s.freeze > 0;
    let sx = 0, sy = 0;
    if (!calm) {
      sx = (kickX + (Math.random() - 0.5) * shake) * U * 0.6;
      sy = (kickY + (Math.random() - 0.5) * shake) * U * 0.6;
    }
    shake *= Math.pow(0.86, f); kickX *= Math.pow(0.8, f); kickY *= Math.pow(0.8, f);
    const pos = s.players.map((p, i) => ({ x: prev[i].x + (p.x - prev[i].x) * a, y: prev[i].y + (p.y - prev[i].y) * a }));
    const gone = s.players.map((p) => Spell.hidden(s, p));
    follow(s, pos, gone, dt);

    // The part of the arena in view, from a whole pixel; the rest of the way is moved when enlarging.
    const realLeft = (cam.x - (cx + sx) / U) * PPU, realTop = (cam.y - (cy + sy) / U) * PPU;
    left = Math.floor(realLeft); top = Math.floor(realTop);
    const vw = Math.min(low.width, Math.ceil((W / U) * PPU) + 2), vh = Math.min(low.height, Math.ceil((H / U) * PPU) + 2);
    g.fillStyle = Spell.Pixels.muted("#7fa648"); g.fillRect(0, 0, vw, vh);
    if (world) Spell.WorldArt.ground(g, world.map, left, top, vw, vh);
    else g.drawImage(ground, -gx * PPU - left, -gy * PPU - top);

    s.players.forEach((p, i) => {
      if (p.off) return;
      const L = lookOf(i), vx = (p.x - prev[i].x) * 60, vy = (p.y - prev[i].y) * 60;
      L.flash = Math.max(0, L.flash - 0.14 * f); // also during the impact freeze, so the knight stays readable
      if (!stopped) {
        const k = 1 - Math.pow(0.8, f), sp = Math.hypot(vx, vy), cap = Math.min(1, 9 / (sp || 1)) * 0.075;
        L.trailX += (vx * cap - L.trailX) * k; L.trailY += (vy * cap - L.trailY) * k;
        L.trail = Math.max(0, L.trail - 0.085 * f);
        L.walk += (sp / 60) * f * 1.7;
        if (p.state === "dash" || (p.state === "attack" && Spell.moveOf(p).shape === "counter" && p.t < 9) || Math.hypot(p.kx, p.ky) > 11) ghosts.push({ i, d: Art.dirOf(p.fx, p.fy), x: pos[i].x, y: pos[i].y, life: 1 });
      }
      if (Spell.stage(p) === "active") Object.assign(L, { trail: 1, trailMove: p.move, ang: Math.atan2(p.fy, p.fx), tx: pos[i].x, ty: pos[i].y });
    });

    for (const c of cracks) { // the wall and floor split where somebody was thrown in
      g.globalAlpha = Math.min(1, c.life * 2); put(Art.crack(c.a), c.x, c.y); g.globalAlpha = 1;
      if (!stopped) c.life -= 0.006 * f;
    }
    cracks = cracks.filter((c) => c.life > 0);
    const standing = [];
    if (!world) vents(s, standing);
    marks(s);
    s.players.forEach((p, i) => !p.off && under(s, i, pos[i].x, pos[i].y, gone[i]));
    for (const q of ghosts) {
      if (!gone[q.i]) { g.globalAlpha = q.life * 0.4; put(Art.flat(Art.knight(skin[q.i], q.d, 0), Art.knightKey(skin[q.i], q.d, 0), KNIGHTS[side(q.i)].slash), q.x, q.y); }
      if (!stopped) q.life -= 0.11 * f;
    }
    g.globalAlpha = 1;
    ghosts = ghosts.filter((q) => q.life > 0);

    // Knights and barriers stand up, so whatever is lower on the screen is in front.
    echoes(s);
    s.players.forEach((p, i) => { if (p.chill > 0 && !p.off && !gone[i]) chilled(p, pos[i].x, pos[i].y); });
    for (const w of s.later || []) if (w.totem) standing.push({ y: w.y, show: () => put(Art.totem(w.spell.extra.skin, w.t < 14 ? 1 : 0), w.x, w.y - 0.3) });
    for (const m of s.marks) if (m.el === 7) standing.push({ y: m.y + 0.2, show: () => put(Art.logs(m.id % 3), m.x, m.y + 0.2, m.t < 30 && m.t % 4 < 2 ? 1 : 0) });
    const stand = (spr, x, y, alpha) => { if (alpha !== 1) g.globalAlpha = Math.max(0, alpha); put(spr, x, y); g.globalAlpha = 1; };
    if (world) Spell.WorldArt.standing(world, standing, stand, [Math.floor(left / PPU), Math.floor(top / PPU), Math.ceil((left + vw) / PPU), Math.ceil((top + vh) / PPU)], s.frame, calm);
    else for (const w of arena.solids) standing.push({ y: w[2], show: () => put(Scene.solid(w), (w[0] + w[1]) / 2, w[2]) });
    s.players.forEach((p, i) => { if (!gone[i] && !p.off) standing.push({ y: pos[i].y, show: () => fighter(s, p, i, pos[i].x, pos[i].y, p.t + (stopped ? 0 : a)) }); });
    standing.sort((p, q) => p.y - q.y).forEach((q) => q.show());
    steam(s);
    look.forEach((L, i) => { if (L.trail > 0.02 && L.trailMove && MOVES[L.trailMove].shape !== "counter") put(Art.slash(side(i), L.trailMove, L.ang, L.trail), L.tx, L.ty); });
    for (const q of blasts) { // where an orb burst: a disc that thins out from the middle
      put(Art.blast(q.el, Math.min(5, Math.floor((1 - q.life) * 6))), q.x, q.y);
      q.life -= 0.055 * f;
    }
    blasts = blasts.filter((q) => q.life > 0);
    spells(s, stopped ? 0 : a);

    for (const b of bits) {
      if (b.ring) { g.globalAlpha = Math.min(1, b.life * 1.6); put(Art.ring(Math.max(1, Math.round(b.size * (1.15 - b.life * 0.85) * PPU)), b.col), b.x, b.y); g.globalAlpha = 1; }
      else dot(b.x, b.y, b.life < 0.35 ? 1 : b.size, b.life < 0.35 ? 1 : b.size, b.col);
      b.x += (b.vx / 60) * f; b.y += (b.vy / 60) * f; b.vx *= Math.pow(0.9, f); b.vy *= Math.pow(0.9, f); b.life -= b.fade * f;
    }
    bits = bits.filter((b) => b.life > 0);
    if (world && world.map.dark) darkness(pos[0], vw, vh, s.frame);
    if (!world) Scene.torches.forEach((q, i) => put(Art.flame(calm ? 0 : ((s.frame >> 3) + i) % 4), q.x, q.y));
    if (!world || world.map.id === "world") for (const k of pollen) {
      k.x += 0.0006 * k.s * f; k.y += Math.sin(k.x * 30 + k.s * 9) * 0.0006 * f;
      if (k.x > 1) { k.x = 0; k.y = Math.random(); }
      g.fillStyle = "rgba(255,255,225,.8)"; g.fillRect(Math.round(k.x * vw), Math.round(k.y * vh), 1, 1);
    }

    // Enlarge in two steps: first by a whole number, keeping hard square pixels, then the
    // small remainder smoothly. Every pixel stays the same size at any zoom.
    const scale = (U * dpr) / PPU, n = Math.max(1, Math.ceil(scale - 0.01));
    if (big.width < vw * n || big.height < vh * n) { big.width = Math.max(big.width, vw * n); big.height = Math.max(big.height, vh * n); }
    bg.imageSmoothingEnabled = false;
    bg.drawImage(low, 0, 0, vw, vh, 0, 0, vw * n, vh * n);
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.imageSmoothingEnabled = true;
    screen.imageSmoothingQuality = "medium";
    screen.drawImage(big, 0, 0, vw * n, vh * n, (left - realLeft) * scale, (top - realTop) * scale, vw * scale, vh * scale);

    if (view.hitboxes) {
      screen.setTransform(dpr * U, 0, 0, dpr * U, (cx + sx - cam.x * U) * dpr, (cy + sy - cam.y * U) * dpr);
      s.players.forEach((p, i) => { if (!gone[i] && !p.off) boxes(p, pos[i].x, pos[i].y); });
      for (const q of s.spells) {
        screen.save(); screen.translate(q.x, q.y); screen.rotate(Math.atan2(q.hy, q.hx)); screen.lineCap = "round"; screen.strokeStyle = "rgba(255,42,42,.55)"; screen.lineWidth = Spell.SHAPES[q.shape].rad * 2;
        screen.beginPath(); for (const [x0, y0, x1, y1] of Spell.SHAPES[q.shape].segs) { screen.moveTo(x0, y0); screen.lineTo(x1 + 0.001, y1); } screen.stroke(); screen.restore();
      }
    }

    screen.setTransform(dpr, 0, 0, dpr, 0, 0);
    screen.textAlign = "center";
    screen.font = `400 ${Math.max(20, Math.round(U * 0.6))}px "Jersey 20", monospace`;
    const foe = world && s.players[0].target;
    if (foe && !s.players[foe].off) { // who you are up against
      const T = world.mobs[foe].T, q = toScreen(pos[foe].x, pos[foe].y), x = Math.round(q.x), y = Math.round(q.y - U * (0.55 + 1.5 * tall(foe))), risky = T.level > world.H.level + 3, label = `${T.name}, level ${T.level}`;
      screen.font = `400 ${Math.max(15, Math.round(U * 0.42))}px "Jersey 20", monospace`; screen.lineWidth = 5; screen.strokeStyle = "#2b2233"; screen.fillStyle = risky ? "#ff9a7a" : T.boss ? "#ffd257" : "#fff6dc";
      screen.strokeText(label, x, y); screen.fillText(label, x, y);
      const weak = T.res ? Math.min(...T.res) : 0; // what to bring against it
      if (weak < -0.1) { const e = T.res.indexOf(weak), t = `weak to ${Spell.RUNES[3].options[e - 1].toLowerCase()}`; screen.font = `400 ${Math.max(14, Math.round(U * 0.34))}px "Jersey 20", monospace`; screen.fillStyle = ["", "#a9e0ff", "#ffb37a", "#b8ee6a", "#fff27a"][e]; screen.strokeText(t, x, y + Math.round(U * 0.36)); screen.fillText(t, x, y + Math.round(U * 0.36)); }
    }
    for (const w of words) {
      screen.font = `400 ${w.small ? Math.max(17, Math.round(U * 0.5)) : Math.max(20, Math.round(U * 0.6))}px "Jersey 20", monospace`;
      const q = toScreen(w.x, w.y), y = Math.round(q.y - U * (1.75 + (1 - w.life) * 0.6)), x = Math.round(q.x);
      screen.globalAlpha = Math.min(1, w.life * 2);
      screen.lineWidth = 6; screen.lineJoin = "miter"; screen.strokeStyle = "#2b2233"; screen.fillStyle = w.col || "#fff6dc";
      screen.strokeText(w.text, x, y); screen.fillText(w.text, x, y);
      w.life -= 0.022 * f;
    }
    screen.globalAlpha = 1;
    words = words.filter((w) => w.life > 0);
  }

  function reset() { bits = []; blasts = []; words = []; ghosts = []; cracks = []; shake = 0; look.length = 0; look.push(fresh(), fresh()); cam.set = false; seenAt = [null, null]; }

  Spell.View = { cam, init, resize, draw, react, reset, toScreen, view };
})();
