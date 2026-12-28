// Plays the sounds from synth.js: picks a version, places it left or right, adds the echo of the stone wall.
(function () {
  const Spell = window.Spell, Synth = Spell.Synth, LOUD = 0.95;
  let ac = null, out = null, dry = null, echo = null, muted = false;
  const made = {}, last = {}, heard = {}, held = [{}, {}], of = (who) => held[who] || (held[who] = {}); // held: sounds that stop when that fighter is interrupted

  // Make the sounds one at a time in the background, so nothing hitches when the first blow lands.
  const queue = [];
  for (const name in Synth.RECIPES) for (let v = 0; v < Synth.RECIPES[name][2]; v++) queue.push([name, v]);
  const samples = (name, v) => made[name + v] || (made[name + v] = Synth.render(name, v));
  (function next() { const q = queue.shift(); if (q) { samples(q[0], q[1]); setTimeout(next, 15); } })();

  function unlock() { // browsers only allow sound after a click or key press
    if (ac) return ac.resume();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    wire(ac);
  }
  function wire(ctx) {
    out = ctx.createGain();
    out.gain.value = muted ? 0 : LOUD;
    const limit = ctx.createDynamicsCompressor(); // keeps a busy moment from distorting
    limit.threshold.value = -7; limit.knee.value = 4; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.14;
    dry = ctx.createGain(); echo = ctx.createGain();
    const room = ctx.createConvolver();
    room.buffer = courtyard(ctx);
    dry.gain.value = 0.55; echo.gain.value = 0.55; // room for a few sounds at once before the limiter has to work
    dry.connect(limit); echo.connect(room).connect(limit);
    limit.connect(out).connect(ctx.destination);
  }
  function courtyard(ctx) { // a few hard reflections, then a short, darkening tail
    const R = ctx.sampleRate, n = Math.floor(R * 1.2), b = ctx.createBuffer(2, n, R);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let low = 0;
      for (let i = Math.floor(R * 0.012); i < n; i++) { const t = i / R; low += (Math.random() * 2 - 1 - low) * (0.5 * Math.exp(-t * 3) + 0.06); d[i] = low * Math.exp(-t * 5.2) * 0.8; }
      for (const [t, v] of [[0.019, 0.5], [0.031, 0.38], [0.047, 0.3], [0.068, 0.2]]) d[Math.floor(R * (t + c * 0.0035))] += v;
    }
    return b;
  }

  // o: at = seconds from now, wet = echo, x = where in the arena, vol, who + slot = can be stopped
  function start(name, o) {
    o = o || {};
    const now = ac.currentTime;
    if (now - (heard[name] || -9) < (o.gap || 0)) return; // a spreading reaction would repeat this every frame
    heard[name] = now;
    const count = Synth.RECIPES[name][2], v = count < 2 ? 0 : ((last[name] || 0) + 1 + Math.floor(Math.random() * (count - 1))) % count;
    last[name] = v;
    const data = samples(name, v);
    let buf = data.buffered;
    if (!buf) { buf = data.buffered = ac.createBuffer(1, data.length, Synth.RATE); buf.getChannelData(0).set(data); }
    const src = ac.createBufferSource(), g = ac.createGain(), send = ac.createGain();
    src.buffer = buf;
    src.playbackRate.value = o.steady ? 1 : 0.96 + Math.random() * 0.08;
    g.gain.value = o.vol === undefined ? 1 : o.vol;
    send.gain.value = o.wet === undefined ? 0.14 : o.wet;
    let end = g;
    if (o.x && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = Math.max(-0.5, Math.min(0.5, (o.x / Spell.ARENA_R) * 0.5)); g.connect(end); }
    src.connect(g); end.connect(dry); end.connect(send).connect(echo);
    src.start(now + Math.max(0, o.at || 0));
    if (o.slot) { hush(o.who, o.slot, 0.05); of(o.who)[o.slot] = { src, g }; }
  }
  function hush(who, slot, fade) {
    const h = of(who)[slot];
    if (!h) return;
    held[who][slot] = null;
    h.g.gain.setTargetAtTime(0, ac.currentTime, fade / 3);
    h.src.stop(ac.currentTime + fade * 2);
  }
  const broken = (who) => { hush(who, "swing", 0.04); hush(who, "hum", 0.06); hush(who, "cast", 0.06); };

  const PEAK = { swingLight: 0.1, stabLight: 0.1, swingHeavy: 0.18, stabHeavy: 0.16 }; // when each swing is loudest
  function swing(e, m) {
    const name = (m.shape === "stab" ? "stab" : "swing") + (m.heavy ? "Heavy" : "Light");
    start(name, { at: (m.su + 1 - (e.t || 0)) / 60 - PEAK[name], who: e.who, slot: "swing", steady: true });
  }
  const sounds = {
    attack: (e) => {
      const m = Spell.MOVES[e.move];
      hush(e.who, "hum", 0.06);
      if (m.shape === "counter") return start("guard");
      start(m.heavy ? "gripHeavy" : "gripLight"); // the wind-up can be heard before the blow
      if (e.hold) return hush(e.who, "swing", 0.04); // not clear yet if this is a light or a heavy
      swing(e, m);
    },
    loose: (e) => swing(e, Spell.MOVES[e.move]),
    dash: (e) => { hush(e.who, "hum", 0.06); start("dash", { wet: 0.06 }); },
    parryStart: (e) => { hush(e.who, "hum", 0.06); start("guard"); },
    hit: (e) => { broken(e.target); start(e.heavy ? "hitHeavy" : "hitLight", { x: e.x }); },
    parry: (e) => start("parry", { x: e.x, wet: 0.28 }),
    counter: (e) => { broken(e.target); start("parry", { x: e.x, wet: 0.28, vol: 0.9 }); start(e.heavy ? "hitHeavy" : "hitLight", { x: e.x, at: 0.05 }); },
    perfect: (e) => start("perfect", { x: e.x, wet: 0.3 }),
    wall: (e) => { broken(e.who); start(e.stunned ? "wallStun" : "wall", { x: e.x, wet: 0.24 }); },
    fall: (e) => { broken(e.who); start("fall", { x: e.x, wet: 0.3 }); },
    climb: (e) => start("perfect", { x: e.x, wet: 0.35, vol: 0.6 }),
    vent: (e) => start("ignite", { x: e.x, wet: 0.2, vol: 0.8 }),
    fight: () => start("fight", { wet: 0.35, steady: true }),
    runeStart: (e) => start("runeHum", { who: e.who, slot: "hum", wet: 0.05 }),
    rune: (e) => { hush(e.who, "hum", 0.1); start("rune" + e.slot, { wet: 0.06 }); },
    cast: (e) => { hush(e.who, "hum", 0.1); start("cast", { who: e.who, slot: "cast", wet: 0.12 }); },
    release: (e) => start("release" + e.el, { x: e.x, wet: 0.25 }),
    burst: (e) => start("burst" + e.el, { x: e.x, wet: 0.3 }),
    split: (e) => start("release" + e.el, { x: e.x, vol: 0.6 }),
    spellHit: (e) => { broken(e.target); if (e.shape !== 1) start("burst" + e.el, { x: e.x, wet: 0.25, vol: e.small ? 0.6 : 1 }); },
    shock: (e) => { broken(e.who); start("shock", { x: e.x }); },
    react: (e) => start({ 2: "ignite", 5: "charge", 6: "steam", 7: "harden" }[e.el], { x: e.x, wet: 0.2, gap: 0.4 }),
    crack: (e) => start("timber", { x: e.x, wet: 0.2 }),
    clank: (e) => start("thock", { x: e.x }),
    over: () => start("over", { wet: 0.4, steady: true }),
    // the adventure
    slain: (e) => { broken(e.who); start("wall", { x: e.x, vol: 0.7 }); },
    level: () => start("fight", { wet: 0.4, steady: true }),
    loot: () => start("perfect", { wet: 0.2, vol: 0.7 }),
    chest: () => start("timber", { wet: 0.25 }),
    drinkStart: () => start("guard", { vol: 0.6 }),
    drink: () => start("release1", { vol: 0.6 }),
    rest: () => start("rest", { wet: 0.4 }),
    waystone: () => start("rest", { wet: 0.4 }),
    locked: () => start("thock", { vol: 0.5 }),
    travel: () => start("dash", { wet: 0.3 }),
    died: () => start("over", { wet: 0.4, steady: true }),
  };

  Spell.Sound = {
    unlock,
    play(e) { if (ac && !muted && sounds[e.type]) sounds[e.type](e); },
    mute(m) { muted = m; if (out) out.gain.value = m ? 0 : LOUD; },
    // For checking: use another audio context, such as one that records instead of playing.
    use(ctx) { ac = ctx; for (const k in made) delete made[k].buffered; for (const k in heard) delete heard[k]; held[0] = {}; held[1] = {}; wire(ctx); },
  };
})();
