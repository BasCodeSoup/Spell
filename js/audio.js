// Every sound is made here from noise and simple tones; there are no audio files.
(function () {
  const Spell = window.Spell;
  let ac = null, out = null, noise = null, muted = false;

  function unlock() { // browsers only allow sound after a click or key press
    if (ac) return ac.resume();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(vol, len) {
    const g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    g.connect(out);
    return g;
  }
  function hiss(vol, len, from, to, type) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime;
    s.buffer = noise;
    f.type = type || "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    s.connect(f).connect(env(vol, len));
    s.start(t, Math.random() * 0.5, len);
  }
  function tone(vol, len, from, to, type) {
    const o = ac.createOscillator(), t = ac.currentTime;
    o.type = type || "sine";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(env(vol, len));
    o.start(t);
    o.stop(t + len);
  }
  const ring = (vol) => [1870, 2790, 4210].forEach((f, i) => tone(vol / (i + 1), 0.5 - i * 0.1, f, f * 0.985));

  const sounds = {
    attack: (e) => (Spell.MOVES[e.move].shape === "counter" ? (hiss(0.2, 0.12, 1500, 600), tone(0.08, 0.08, 1400, 1800)) : Spell.MOVES[e.move].heavy ? hiss(0.35, 0.3, 300, 1500) : hiss(0.3, 0.11, 1500, 4200)),
    dash: () => hiss(0.3, 0.16, 1800, 500),
    parryStart: () => tone(0.07, 0.08, 1400, 1800),
    hit: (e) => {
      hiss(e.heavy ? 0.9 : 0.6, e.heavy ? 0.22 : 0.09, e.heavy ? 1800 : 3000, 300, "lowpass");
      tone(e.heavy ? 0.95 : 0.4, e.heavy ? 0.32 : 0.1, e.heavy ? 150 : 230, 45);
    },
    parry: () => { ring(0.4); hiss(0.4, 0.06, 5000, 3000); },
    counter: (e) => { ring(0.45); hiss(0.8, 0.2, 2600, 300, "lowpass"); tone(e.heavy ? 0.9 : 0.5, 0.25, 180, 45); },
    perfect: () => { tone(0.2, 0.25, 880, 1760); tone(0.12, 0.35, 1320, 2640); },
    wall: (e) => { if (e.stunned) { tone(0.5, 0.5, 70, 30, "triangle"); hiss(0.7, 0.35, 1200, 90, "lowpass"); } tone(0.9, 0.3, 110, 38); hiss(0.6, 0.2, 700, 120, "lowpass"); },
    fight: () => { tone(0.5, 1.1, 196, 190); tone(0.25, 0.9, 393, 385); },
    runeStart: () => tone(0.08, 0.5, 300, 420, "triangle"),
    rune: (e) => { const f = [392, 494, 587, 784][e.slot]; tone(0.22, 0.4, f, f, "triangle"); tone(0.1, 0.5, f * 2, f * 2); },
    cast: () => { tone(0.2, 0.4, 260, 1040, "triangle"); hiss(0.12, 0.4, 600, 3000); },
    release: (e) => { hiss(0.5, 0.35, [0, 900, 700, 1200, 4000][e.el], 250, "lowpass"); tone(0.35, 0.3, 520, 130); },
    spellHit: () => { tone(0.95, 0.45, 130, 36); hiss(0.8, 0.4, 2600, 200, "lowpass"); },
    shock: () => { hiss(0.35, 0.12, 6000, 2500, "highpass"); tone(0.12, 0.12, 1900, 300, "sawtooth"); },
    react: (e) => {
      if (e.el === 6) hiss(0.35, 0.8, 5000, 1500, "highpass");
      else if (e.el === 7) { tone(0.4, 0.25, 180, 70, "square"); hiss(0.4, 0.2, 900, 200, "lowpass"); }
      else if (e.el === 5) { hiss(0.3, 0.3, 7000, 2500, "highpass"); tone(0.1, 0.25, 900, 2200, "sawtooth"); }
      else hiss(0.35, 0.6, 500, 1400);
    },
    crack: () => { hiss(0.7, 0.18, 1600, 200, "lowpass"); tone(0.5, 0.15, 240, 70, "square"); },
    clank: () => { tone(0.3, 0.12, 320, 180, "square"); hiss(0.3, 0.08, 2500, 800); },
    over: () => { tone(0.7, 1.8, 130, 98); tone(0.3, 1.6, 196, 147); },
  };

  Spell.Sound = {
    unlock,
    play(e) { if (ac && !muted && sounds[e.type]) sounds[e.type](e); },
    mute(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.5; },
  };
})();
