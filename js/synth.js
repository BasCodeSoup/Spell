// Makes every sound effect as plain samples: struck metal, stone and wood, moving air, fire, water.
// There are no recordings. Nothing here touches the browser's audio, so it also runs in the tests.
(function (root) {
  const RATE = 44100, TAU = Math.PI * 2;

  // ---- building blocks: each adds its sound to buffer b ----
  let rnd = Math.random;
  function seed(n) { let a = (n * 2654435761) >>> 0 || 1; rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const vary = (v, by) => v * (1 + (rnd() * 2 - 1) * by);
  const make = (sec) => new Float32Array(Math.ceil(sec * RATE));
  const fall = (len, att) => (t) => (t < (att || 0.002) ? t / (att || 0.002) : Math.exp((-6 * (t - (att || 0.002))) / len));
  const swell = (peak, up, down) => (t) => (t < peak ? Math.pow(t / peak, up) : Math.exp(-(t - peak) / down));

  // Filtered noise. freq and amp are numbers or functions of time; kind is "low", "band" or "high".
  function air(b, at, len, kind, freq, q, amp) {
    const n0 = Math.floor(at * RATE), n = Math.min(b.length - n0, Math.floor(len * RATE)), fq = typeof freq === "function";
    let lo = 0, bd = 0, g = Math.tan((Math.PI * (fq ? 0 : freq)) / RATE);
    const k = 1 / q;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      if (fq && i % 16 === 0) g = Math.tan((Math.PI * Math.min(16000, freq(t))) / RATE);
      const x = rnd() * 2 - 1, a = 1 / (1 + g * (g + k)), v3 = x - lo, v1 = a * bd + a * g * v3, v2 = lo + g * v1;
      bd = 2 * v1 - bd; lo = 2 * v2 - lo;
      b[n0 + i] += (kind === "low" ? v2 : kind === "band" ? v1 * k : x - k * v1 - v2) * amp(t) * Math.min(1, (n - i) / 200);
    }
  }
  // Something struck: a set of tones that each die away at their own speed. modes = [frequency, loudness, seconds]
  function strike(b, at, vol, modes, soft) {
    for (const [f, a, d] of modes) {
      if (f > 17000) continue;
      const n0 = Math.floor(at * RATE), w = (TAU * f) / RATE, r = Math.exp(-6.9 / (d * RATE)), c = 2 * r * Math.cos(w), n = Math.min(b.length - n0, Math.floor(d * RATE)), up = (soft || 0.0006) * RATE;
      let y1 = 0, y2 = -Math.sin(w) / r, p = vol * a;
      for (let i = 0; i < n; i++) { const y = c * y1 - r * r * y2; y2 = y1; y1 = y; b[n0 + i] += y * p * Math.min(1, i / up); }
    }
  }
  const body = (b, at, vol, f, len) => { // a weight landing: a low tone that sags a little, no more
    const n0 = Math.floor(at * RATE), n = Math.min(b.length - n0, Math.floor(len * RATE));
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / RATE; ph += (TAU * f * (1 + 0.35 * Math.exp(-t * 60))) / RATE; b[n0 + i] += Math.sin(ph) * vol * Math.exp((-6 * t) / len) * Math.min(1, i / 60); }
  };
  // Many tiny things: call(time, 0..1 random) for each. shape bends them towards the start.
  function many(n, from, len, shape, call) { for (let i = 0; i < n; i++) call(from + Math.pow(rnd(), shape) * len, rnd()); }
  function drive(b, k) { for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k); }

  // ---- materials ----
  const BAR = [1, 2.756, 5.404, 8.933, 13.34];
  function blade(b, at, vol, f, len) { // a sword blade rings like a free bar, with close pairs that beat
    const m = [];
    BAR.forEach((r, i) => { const q = f * vary(r, 0.012), a = [0.55, 1, 0.8, 0.5, 0.25][i], d = len * [1, 0.85, 0.6, 0.4, 0.25][i]; m.push([q, a, d], [q * vary(1.006, 0.003), a * 0.6, d * 0.8]); });
    strike(b, at, vol, m);
  }
  function plate(b, at, vol, size) { // a dented steel plate over padding: many tones, all choked
    const m = [];
    for (let i = 0; i < 11; i++) m.push([(340 / size) * Math.pow(1.31, i) * vary(1, 0.06), 1 / (1 + i * 0.28), (0.13 * size) / (1 + i * 0.12)]);
    strike(b, at, vol * 0.4, m);
  }
  const mail = (b, at, len, vol, n) => many(n, at, len, 1.4, (t, r) => strike(b, t, vol * (0.3 + r * 0.7), [[vary(4300, 0.3), 1, 0.03], [vary(7100, 0.25), 0.6, 0.02]]));
  const rubble = (b, at, len, vol, n) => many(n, at, len, 1.8, (t, r) => { const f = 500 + r * 1500; strike(b, t, vol * (1 - ((t - at) / len) * 0.7) * vary(0.6, 0.6), [[f, 1, 0.025], [f * 1.7, 0.6, 0.018], [f * 2.6, 0.4, 0.012]]); });
  const crackle = (b, at, len, vol, n) => many(n, at, len, 1.2, (t, r) => {
    air(b, t, 0.004 + r * 0.012, "band", 1000 + r * 2800, 1.5, (u) => vol * r * 1.6 * Math.exp(-u * 500));
    strike(b, t, vol * r * 0.8, [[700 + r * 2000, 1, 0.014]]);
  });
  const drops = (b, at, len, vol, n) => many(n, at, len, 1.1, (t, r) => { // air bubbles: each one rises slightly as it closes
    const n0 = Math.floor(t * RATE), f = 380 + r * r * 1300, d = 0.03 + (1 - r) * 0.05, c = Math.min(b.length - n0, d * RATE * 1.4);
    let ph = 0; for (let i = 0; i < c; i++) { const u = i / RATE; ph += (TAU * f * (1 + u * 3)) / RATE; b[n0 + i] += Math.sin(ph) * vol * (0.4 + r * 0.6) * Math.exp((-5 * u) / d) * Math.min(1, i / 50); }
  });
  function creak(b, at, len, vol, rate) { // wood fibres sticking and slipping
    let t = at;
    while (t < at + len) { const u = (t - at) / len; strike(b, t, vol * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) * vary(0.8, 0.3), [[vary(310, 0.03), 0.8, 0.03], [vary(720, 0.03), 1, 0.022], [vary(1240, 0.04), 0.6, 0.014], [vary(2300, 0.05), 0.25, 0.008]]); t += vary(1 / (rate * (1 + u * 0.7)), 0.25); }
  }
  const wood = (b, at, vol, f, len) => strike(b, at, vol, [[f, 1, len], [f * 2.4, 0.7, len * 0.6], [f * 4.3, 0.4, len * 0.35], [f * 6.1, 0.25, len * 0.2]]);
  function bowl(b, at, vol, f, len) { // a bronze bowl: slow, breathing overtones
    strike(b, at, vol, [[f, 1, len], [f * 1.004, 0.7, len], [f * 2.71, 0.5, len * 0.7], [f * 2.722, 0.35, len * 0.7], [f * 5.15, 0.2, len * 0.45], [f * 8.2, 0.08, len * 0.25]], 0.006);
  }
  const flame = (b, at, len, vol, peak) => { // a roar that flutters
    let g = 1, aim = 1; const e = swell(peak, 1.5, len / 3.2);
    air(b, at, len, "low", (t) => 260 + 900 * e(t), 0.8, (t) => { if (rnd() < 0.002) aim = 0.45 + rnd() * 0.75; g += (aim - g) * 0.004; return vol * e(t) * g; });
  };
  const thunder = (b, at, vol, len) => {
    many(9, at, 0.09, 1.6, (t, r) => air(b, t, 0.03, "high", 900 + r * 1500, 0.7, (u) => vol * (0.5 + r * 0.5) * Math.exp(-u * 160)));
    let g = 1, aim = 1;
    air(b, at, len, "low", (t) => 140 + 2400 * Math.exp(-t * 9), 0.7, (t) => { if (rnd() < 0.0012) aim = 0.25 + rnd(); g += (aim - g) * 0.003; return vol * 3 * g * Math.min(1, t / 0.004) * Math.exp((-4.5 * t) / len); });
  };
  const splash = (b, at, vol, len) => {
    air(b, at, len, "band", (t) => 500 + 900 * Math.exp(-t * 7), 0.7, (t) => vol * swell(0.03, 1, len / 4)(t));
    air(b, at, len * 0.8, "high", 3000, 0.7, (t) => vol * 0.2 * swell(0.05, 1, len / 6)(t));
    drops(b, at + 0.04, len * 0.8, vol * 0.3, 16);
  };
  const leaves = (b, at, len, vol) => many(26, at, len, 1, (t, r) => air(b, t, 0.05, "band", 2200 + r * 3200, 1.1, (u) => vol * (0.3 + r * 0.7) * Math.sin(Math.min(Math.PI, (u / 0.05) * Math.PI))));
  const drum = (b, at, vol) => { body(b, at, vol, 62, 0.7); strike(b, at, vol * 0.4, [[98, 1, 0.4], [141, 0.7, 0.3], [187, 0.5, 0.2]]); air(b, at, 0.05, "low", 900, 0.7, (t) => vol * 0.6 * Math.exp(-t * 90)); };
  function horn(b, at, len, f, vol) { // a blown ox horn: overtones open up as the breath grows
    const n0 = Math.floor(at * RATE), n = Math.min(b.length - n0, Math.floor(len * RATE)), H = 12, ph = new Float64Array(H);
    let drift = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE, breath = Math.min(1, t / 0.12) * Math.min(1, (len - t) / 0.35) * (0.94 + 0.06 * Math.sin(t * 31));
      drift += (rnd() - 0.5) * 0.0004; drift *= 0.9995;
      const fq = f * (1 + drift - 0.035 * Math.exp(-t * 22));
      let y = 0; for (let h = 0; h < H; h++) { ph[h] += (TAU * fq * (h + 1)) / RATE; y += (Math.sin(ph[h]) * Math.pow(breath, 1 + h * 0.55)) / Math.pow(h + 1, 1.05); }
      b[n0 + i] += y * vol;
    }
    air(b, at, len, "band", f * 5, 0.8, (t) => vol * 0.1 * Math.min(1, t / 0.05) * Math.max(0, 1 - t / len));
  }
  // The whispering breath under magic. from and to are the brightness.
  const breath = (b, at, len, vol, from, to, peak) => { for (const k of [1, 2.3]) air(b, at, len, "band", (t) => (from + ((to - from) * t) / len) * k * (1 + 0.06 * Math.sin(t * 23)), 3.5, (t) => (vol / k) * swell(peak, 1.6, (len - peak) / 3)(t)); };
  function hum(b, at, len, vol, notes, peak) { // held low voices, slightly out of tune with each other
    for (const f of notes) for (const d of [0.997, 1.003]) {
      let ph = rnd() * TAU; const n0 = Math.floor(at * RATE), n = Math.min(b.length - n0, len * RATE), w = (TAU * f * d) / RATE;
      for (let i = 0; i < n; i++) { const t = i / RATE, e = (t < peak ? Math.pow(t / peak, 1.3) : 1) * Math.min(1, (len - t) / 0.12); ph += w; b[n0 + i] += (Math.sin(ph) + 0.35 * Math.sin(ph * 2) * e + 0.18 * Math.sin(ph * 3) * e) * vol * e; }
    }
  }
  const whoosh = (b, peak, low, high, vol, wide) => { // air parted by a blade; loudest at `peak` seconds
    const e = swell(peak, 2.6, wide), f = (t) => low + (high - low) * Math.exp(-Math.pow((t - peak) / (wide * 1.6), 2));
    air(b, 0, b.length / RATE, "band", f, 1.3, (t) => vol * e(t));
    air(b, 0, b.length / RATE, "band", (t) => f(t) * 3.1, 2.2, (t) => vol * 0.28 * Math.pow(e(t), 1.6));
    air(b, 0, b.length / RATE, "low", low * 0.8, 0.7, (t) => vol * 0.5 * e(t));
  };

  // ---- the sounds: [seconds, loudness, versions, recipe] ----
  // The loudness is what the ear gets: every sound is brought to it after it is made.
  const D = 73.42;
  const ELEMENT = {
    1: (b, at, v) => splash(b, at, v, 0.7),
    2: (b, at, v) => { flame(b, at, 0.8, v * 1.3, 0.07); crackle(b, at + 0.08, 0.6, v * 0.8, 34); },
    3: (b, at, v) => { creak(b, at, 0.32, v * 0.9, 46); leaves(b, at, 0.45, v * 0.9); wood(b, at + 0.02, v * 0.6, 170, 0.16); },
    4: (b, at, v) => thunder(b, at, v * 0.9, 0.85),
  };
  const RECIPES = {
    gripLight: [0.16, 0.05, 3, (b) => { mail(b, 0, 0.09, 0.5, 7); air(b, 0, 0.12, "band", 900, 0.8, swell(0.03, 1, 0.03)); }],
    gripHeavy: [0.34, 0.11, 3, (b) => { mail(b, 0, 0.2, 0.6, 14); air(b, 0, 0.26, "band", (t) => 2600 + t * 5200, 7, (t) => 0.9 * swell(0.12, 1.2, 0.05)(t)); air(b, 0, 0.2, "band", 600, 0.8, swell(0.05, 1, 0.05)); }],
    swingLight: [0.3, 0.115, 4, (b) => whoosh(b, 0.1, vary(380, 0.1), vary(1150, 0.1), 1, 0.045)],
    stabLight: [0.26, 0.11, 4, (b) => { whoosh(b, 0.1, vary(600, 0.1), vary(1700, 0.1), 1, 0.03); }],
    swingHeavy: [0.5, 0.15, 4, (b) => whoosh(b, 0.18, vary(210, 0.1), vary(720, 0.1), 1, 0.085)],
    stabHeavy: [0.42, 0.145, 4, (b) => whoosh(b, 0.16, vary(300, 0.1), vary(1050, 0.1), 1, 0.055)],
    dash: [0.32, 0.1, 4, (b) => { air(b, 0, 0.3, "band", (t) => 700 - t * 900, 0.8, swell(0.05, 1, 0.06)); body(b, 0.005, 0.35, 85, 0.09); mail(b, 0.01, 0.14, 0.22, 9); leaves(b, 0, 0.12, 0.25); }],
    guard: [0.3, 0.08, 3, (b) => { air(b, 0, 0.14, "band", (t) => 3000 + t * 14000, 9, (t) => 1.4 * swell(0.07, 1, 0.03)(t)); blade(b, 0.05, 0.12, vary(930, 0.04), 0.24); mail(b, 0, 0.06, 0.2, 4); }],
    hitLight: [0.28, 0.22, 4, (b) => { body(b, 0, 0.42, vary(130, 0.06), 0.12); plate(b, 0, 1.3, vary(1.05, 0.08)); air(b, 0, 0.07, "low", 2400, 0.7, fall(0.06, 0.001)); mail(b, 0.02, 0.08, 0.14, 6); }],
    hitHeavy: [0.55, 0.33, 4, (b) => { body(b, 0, 0.62, vary(84, 0.05), 0.28); plate(b, 0, 1.7, vary(1.5, 0.08)); plate(b, 0.018, 0.9, vary(1.05, 0.08)); air(b, 0, 0.2, "low", (t) => 3000 * Math.exp(-t * 14) + 300, 0.7, (t) => 1.3 * fall(0.18, 0.001)(t)); mail(b, 0.05, 0.22, 0.16, 12); drive(b, 1.1); }],
    parry: [1.6, 0.3, 4, (b) => { blade(b, 0, 0.55, vary(610, 0.04), 1.7); blade(b, 0.004, 0.45, vary(835, 0.04), 1.3); plate(b, 0, 0.3, 0.7); air(b, 0, 0.03, "high", 2500, 0.7, fall(0.025, 0.0005)); air(b, 0.03, 0.22, "band", (t) => 5200 - t * 6000, 6, (t) => 0.35 * Math.exp(-t * 14)); }],
    perfect: [0.8, 0.15, 3, (b) => { air(b, 0, 0.4, "band", (t) => 500 + t * 1500, 1.2, swell(0.16, 2, 0.06)); bowl(b, 0.12, 0.35, 587.3, 0.65); blade(b, 0.12, 0.05, 1500, 0.4); }],
    wall: [0.7, 0.26, 3, (b) => { body(b, 0, 0.5, vary(74, 0.06), 0.22); wood(b, 0, 0.6, vary(190, 0.06), 0.09); air(b, 0, 0.2, "low", 1100, 0.7, (t) => 1.6 * fall(0.17, 0.001)(t)); plate(b, 0.004, 0.8, 1.2); rubble(b, 0.05, 0.4, 0.45, 14); }],
    wallStun: [1.5, 0.38, 3, (b) => { body(b, 0, 0.7, vary(56, 0.05), 0.5); body(b, 0.01, 0.4, 104, 0.22); air(b, 0, 0.55, "low", (t) => 2600 * Math.exp(-t * 7) + 200, 0.7, (t) => 1.9 * fall(0.45, 0.001)(t)); plate(b, 0.004, 1.5, 1.8); rubble(b, 0.05, 1, 0.75, 48); strike(b, 0.02, 0.13, [[431, 1, 1.3], [436, 0.8, 1.2], [1130, 0.4, 0.8]]); drive(b, 1.1); }],
    fight: [1.7, 0.18, 1, (b) => { drum(b, 0, 1.1); horn(b, 0.05, 0.42, D * 2, 0.26); horn(b, 0.42, 1.2, D * 3, 0.3); drum(b, 0.42, 0.9); }],
    over: [3, 0.23, 1, (b) => { drum(b, 0, 0.7); strike(b, 0.02, 0.5, [1, 2, 2.38, 3, 4, 5.4, 8.1].map((k, i) => [D * 2 * k, [0.8, 1, 0.7, 0.45, 0.6, 0.25, 0.12][i], [2.8, 2.6, 2.2, 1.8, 1.6, 1, 0.6][i]]), 0.003); }],
    // Runes are heard hundreds of times in a row, so they are soft, short and without a clear note.
    runeHum: [0.6, 0.016, 4, (b) => breath(b, 0, 0.6, 0.6, vary(330, 0.12), vary(480, 0.12), 0.22)],
    cast: [0.5, 0.05, 4, (b) => { breath(b, 0, 0.5, 1, vary(320, 0.1), vary(900, 0.1), 0.26); air(b, 0, 0.45, "low", 300, 0.7, (t) => 0.5 * swell(0.24, 1.5, 0.07)(t)); }],
    shock: [0.34, 0.17, 4, (b) => { many(13, 0, 0.2, 1.3, (t, r) => air(b, t, 0.014, "band", 1600 + r * 2600, 0.7, (u) => (0.4 + r * 0.6) * Math.exp(-u * 420))); air(b, 0, 0.22, "low", 480, 0.8, fall(0.2, 0.001)); mail(b, 0.02, 0.16, 0.12, 8); }],
    fall: [0.95, 0.12, 2, (b) => { mail(b, 0, 0.2, 0.4, 12); air(b, 0, 0.8, "band", (t) => 1500 - t * 1500, 1.6, swell(0.12, 1, 0.2)); body(b, 0.72, 0.5, 60, 0.12); }],
    ignite: [1, 0.17, 2, (b) => { flame(b, 0, 1, 1.4, 0.14); crackle(b, 0.05, 0.85, 1, 60); }],
    charge: [0.9, 0.16, 2, (b) => { splash(b, 0, 0.35, 0.4); many(34, 0, 0.7, 1.1, (t, r) => air(b, t, 0.012, "band", 1700 + r * 2600, 0.7, (u) => r * Math.exp(-u * 480))); }],
    steam: [1.3, 0.15, 2, (b) => { air(b, 0, 1.3, "band", (t) => 2600 + 2200 * Math.exp(-t * 5), 0.6, (t) => swell(0.05, 1, 0.33)(t)); air(b, 0, 1, "band", 700, 0.8, (t) => 0.8 * swell(0.08, 1, 0.2)(t)); drops(b, 0, 0.5, 0.14, 14); }],
    harden: [0.75, 0.2, 2, (b) => { creak(b, 0, 0.45, 0.8, 34); [0.03, 0.15, 0.24, 0.36, 0.45].forEach((t) => { wood(b, vary(t, 0.1), 0.7, vary(190, 0.15), 0.12); body(b, t, 0.3, 90, 0.08); }); }],
    timber: [0.7, 0.25, 3, (b) => { body(b, 0, 0.8, 92, 0.16); many(9, 0, 0.12, 1.5, (t, r) => { wood(b, t, 0.5 + r * 0.5, 210 + r * 260, 0.07); air(b, t, 0.02, "high", 1200, 0.7, (u) => 0.7 * Math.exp(-u * 220)); }); many(14, 0.1, 0.45, 1.3, (t, r) => wood(b, t, 0.2 * r + 0.05, 340 + r * 500, 0.05)); }],
    thock: [0.25, 0.18, 4, (b) => { wood(b, 0, 0.9, vary(205, 0.08), 0.12); body(b, 0, 0.4, 100, 0.07); blade(b, 0, 0.22, 900, 0.2); }],
  };
  const tap = (b, k) => { strike(b, 0, 0.35, [[vary(150 + k * 14, 0.05), 1, 0.07], [vary(330, 0.08), 0.3, 0.04]], 0.012); air(b, 0, 0.2, "low", 480, 0.7, (t) => 0.6 * swell(0.03, 1, 0.035)(t)); };
  for (let k = 0; k < 4; k++) RECIPES["rune" + k] = [0.36, 0.03, 4, (b) => tap(b, k)]; // a fingertip on stone
  RECIPES.rest = [1.5, 0.15, 2, (b) => { wood(b, 0, 0.35, 260, 0.05); bowl(b, 0.004, 0.6, 220, 1.4); bowl(b, 0.004, 0.18, 330, 1); breath(b, 0, 0.5, 0.25, 900, 700, 0.03); }];
  for (const el of [1, 2, 3, 4]) {
    RECIPES["release" + el] = [1, 0.25, 3, (b) => { body(b, 0, 0.35, 82, 0.28); breath(b, 0, 0.4, 0.5, 1300, 500, 0.04); ELEMENT[el](b, 0, 0.9); }];
    RECIPES["burst" + el] = [1.1, 0.36, 3, (b) => { body(b, 0, 0.7, vary(62, 0.05), 0.45); air(b, 0, 0.35, "low", (t) => 2400 * Math.exp(-t * 10) + 200, 0.7, (t) => 1.3 * fall(0.3, 0.001)(t)); plate(b, 0.004, 0.8, 1.4); ELEMENT[el](b, 0.01, 1.4); drive(b, 1); }];
  }

  // How loud the loudest tenth of a second is, with the deep end counted less, roughly as ears do.
  function loudness(b) {
    let x1 = 0, y = 0, sum = 0, top = 0; const w = Math.floor(RATE * 0.1), sq = new Float32Array(b.length);
    for (let i = 0; i < b.length; i++) { y = 0.965 * (y + b[i] - x1); x1 = b[i]; const v = y + b[i] * 0.12; sq[i] = v * v; sum += sq[i]; if (i >= w) sum -= sq[i - w]; if (sum > top) top = sum; }
    return Math.sqrt(top / w);
  }
  function render(name, version) {
    const [sec, loud, , recipe] = RECIPES[name], b = make(sec);
    let h = 7 + version * 101; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    seed(h);
    recipe(b);
    const k = loud / (loudness(b) || 1), n = b.length, tail = Math.min(n, 1500);
    for (let i = 0; i < n; i++) { let v = b[i] * k; if (v > 0.7 || v < -0.7) v = Math.sign(v) * (0.7 + 0.28 * Math.tanh((Math.abs(v) - 0.7) / 0.28)); b[i] = i > n - tail ? (v * (n - i)) / tail : v; }
    return b;
  }

  root.Synth = { RATE, RECIPES, render, loudness };
})(typeof window === "undefined" ? globalThis : (window.Spell = window.Spell || {}));
