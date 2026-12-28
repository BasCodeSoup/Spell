// Menus, the match loop and the health bars.
(function () {
  const Spell = window.Spell, { Input, View, Sound } = Spell;
  const $ = (id) => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem("spell." + k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("spell." + k, JSON.stringify(v)); } catch (e) { /* private window */ } },
  };

  const TUNE = [
    ["move", "Walking speed", 3, 9, 0.1], ["dash", "Dash length", 1, 5, 0.1], ["lag", "After-lag", 0.4, 2, 0.05], ["escape", "Dash escape opens at", 0, 1, 0.05],
    ["stun", "Ministun", 0.5, 2, 0.05], ["knock", "Knockback", 0.4, 2, 0.05], ["postureHit", "Posture build-up per hit", 0.4, 2.5, 0.05],
    ["regen", "Posture drain", 2, 40, 1], ["parry", "Parry window", 4, 20, 1], ["hitstop", "Impact freeze", 0, 2, 0.05], ["damage", "Sword health damage", 0, 5, 0.1],
    ["rune", "Rune time", 10, 90, 1], ["spell", "Spell damage", 0.4, 2, 0.05], ["floor", "Ground effect time", 0.3, 2.5, 0.05], ["fall", "Health lost by falling off", 0, 100, 5],
  ];

  let cfg = Object.assign({}, Spell.DEFAULTS, store.get("tune", {}));
  if (store.get("lagVersion", 1) < 2) { // the standard after-lag grew, so an old setting would count double
    cfg.lag = 1;
    store.set("tune", cfg);
    store.set("lagVersion", 2);
  }
  if (store.get("tuneVersion", 1) < 2) { // runes got slower; the old standard may be saved as if it were a choice
    if (cfg.rune === 40) cfg.rune = Spell.DEFAULTS.rune;
    store.set("tune", cfg);
    store.set("tuneVersion", 2);
  }
  let level = store.get("level", "normal");
  let arena = Math.max(0, Spell.ARENAS.findIndex((A) => A.name === store.get("arena", "Meadow")));
  const chosen = (key, d) => { // saved by name, -1 is a surprise
    const n = store.get(key, d);
    return Spell.HEROES.findIndex((h) => h.name === n);
  };
  let mine = chosen("hero", "Knight"), theirs = chosen("foe", "Random"), heroes = [0, 1];
  let muted = store.get("muted", false);
  let shown = ["", ""];
  let mode = "demo", s, prev, bots = [], wins = [0, 0], screen = "menu", acc = 0, last = 0, ghostHp = [100, 100];

  // A practice partner that walks up and attacks every two seconds, to learn parries on.
  function sparring(s) {
    const [a, b] = s.players, dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1;
    const out = Object.assign({}, Spell.NO_INPUT, { ax: dx / d, ay: dy / d });
    const beat = s.frame % 120, close = d < 1.9;
    if (!close && beat < 100) { out.mx = dx / d; out.my = dy / d; }
    if (beat === 100 && d < 3.2) { out[Math.floor(s.frame / 120) % 2 ? "heavy" : "light"] = true; if (!close) { out.mx = dx / d; out.my = dy / d; } }
    return out;
  }

  function begin(m, again) {
    document.body.dataset.mode = m;
    Input.roam = false;
    if (m !== mode) wins = [0, 0];
    mode = m;
    if (!again) heroes = [mine, theirs].map((k) => (k >= 0 ? k : Math.floor(Math.random() * Spell.HEROES.length)));
    s = Spell.create({ cfg, arena, heroes, practice: m === "practice" });
    prev = s.players.map((p) => ({ x: p.x, y: p.y }));
    const seed = (Math.random() * 1e9) | 0;
    bots = m === "demo" ? [Spell.makeBot("normal", seed), Spell.makeBot("normal", seed + 1)] : m === "bot" ? [null, Spell.makeBot(level, seed)] : [];
    ghostHp = s.players.map((p) => p.hp);
    acc = 0;
    View.reset();
    Input.clear();
  }

  function play(m, again) {
    if (m === "adventure") return Spell.Adventure.play();
    if (m === "two" && !Input.padCount()) return note(Input.padBlocked() ? "This page isn't allowed to read controllers." : "Two players needs a controller. Connect one and press any button on it.");
    Sound.unlock();
    begin(m, again);
    shown = ["", ""];
    const [a, b] = heroes.map((k) => Spell.HEROES[k].name);
    $("nameA").textContent = (m === "two" ? "P1: " : "You: ") + a;
    $("nameB").textContent = (m === "two" ? "P2: " : m === "practice" ? "Dummy: " : "Bot: ") + b;
    show("play");
    document.activeElement && document.activeElement.blur();
    window.focus();
  }

  function show(name) {
    screen = name;
    document.body.dataset.screen = name;
    Input.playing = name === "play";
    Input.clear();
    View.view.hud = name !== "menu";
    View.resize();
    if (name === "menu") begin("demo");
    if (name === "pause") $("resume").focus();
  }
  const note = (t) => { $("note").textContent = t; };

  // The adventure brings its own rules, bars and screens; this loop only keeps the time.
  Spell.Host = {
    start() {
      mode = document.body.dataset.mode = "adventure";
      Input.roam = true;
      s = Spell.Adventure.state(); arrive(); shown = ["", ""];
      Sound.unlock();
      document.activeElement && document.activeElement.blur(); window.focus();
      show("play");
    },
    show: (name) => show(name), store, get screen() { return screen; },
  };
  function arrive() { prev = s.players.map((p) => ({ x: p.x, y: p.y })); ghostHp = s.players.map((p) => p.hp); acc = 0; View.reset(); }
  function adventure() {
    prev = s.players.map((p) => ({ x: p.x, y: p.y }));
    const P = s.players, foe = P[0].target ? P[P[0].target] : null, ev = Spell.Adventure.tick(Input.read("solo", P[0], View.toScreen, foe));
    const now = Spell.Adventure.state(), h = now.players[0];
    if (now !== s) { s = now; arrive(); }
    View.react(s);
    for (const e of ev) Sound.play(e.x === undefined ? e : Object.assign({}, e, { x: e.x - h.x }));
  }

  function tick() {
    if (mode === "adventure") return adventure();
    prev = s.players.map((p) => ({ x: p.x, y: p.y }));
    const P = s.players;
    let ins;
    const foe = Spell.hidden(s, P[1]) ? null : P[1];
    if (mode === "demo") ins = [bots[0](s, 0), bots[1](s, 1)];
    else if (mode === "bot") ins = [Input.read("solo", P[0], View.toScreen, foe), bots[1](s, 1)];
    else if (mode === "practice") ins = [Input.read("solo", P[0], View.toScreen, foe), $("spar").checked ? sparring(s) : Spell.NO_INPUT];
    else ins = [Input.read("p1", P[0], View.toScreen, foe), Input.read("p2", P[1], View.toScreen)];
    Spell.step(s, ins);
    View.react(s);
    for (const e of s.events) {
      if (mode !== "demo") Sound.play(e);
      if (e.type === "over" && mode !== "demo" && e.winner >= 0) wins[e.winner]++;
    }
    if (s.phase === "over") {
      if (mode === "demo" && s.timer > 120) begin("demo");
      else if (mode !== "demo" && s.timer === 70) {
        const w = s.winner;
        $("result").textContent = w < 0 ? "Both fall" : mode === "two" ? `Player ${w + 1} wins` : w === 0 ? "You win" : "You lose";
        show("over");
      }
    }
  }

  const stopped = () => screen === "pause" || screen === "sheet" || screen === "map";
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    const press = Input.menuPress();
    if (mode === "adventure" && Spell.Adventure.menu(press)) return;
    if (press.start && screen === "play") show("pause");
    else if (press.start && screen === "pause") show("play");
    else if (press.a && screen === "over") return play(mode);
    const held = stopped();
    if (!held) {
      const slow = s.phase === "over" && s.timer < 40 ? 0.35 : 1; // let the last blow land
      acc += dt * slow;
      while (acc >= 1 / 60) { acc -= 1 / 60; tick(); if (stopped()) break; }
    }
    View.draw(s, prev, s.freeze > 0 ? 1 : Math.min(1, acc * 60), held ? 0 : dt);
    bars(dt);
  }

  function bars(dt) {
    if (mode === "adventure") Spell.Adventure.bars();
    const shownOf = mode === "adventure" ? s.players.slice(0, 1) : s.players;
    shownOf.forEach((p, i) => {
      const k = "AB"[i];
      if (p.state !== "stun") ghostHp[i] = Math.max(p.hp, ghostHp[i] - dt * 45);
      if (p.hp > ghostHp[i]) ghostHp[i] = p.hp;
      $("hp" + k).style.transform = `scaleX(${p.hp / p.kit.hp})`;
      $("gh" + k).style.transform = `scaleX(${ghostHp[i] / p.kit.hp})`;
      $("po" + k).style.transform = `scaleX(${1 - p.posture / 100})`;
      $("po" + k).classList.toggle("high", p.posture < 30);
      const w = String(wins[i]);
      if ($("win" + k).textContent !== w) $("win" + k).textContent = w;
    });
    if (mode !== "demo") shownOf.forEach(runeBar);
    const call = mode === "adventure" ? "" : s.phase === "ready" && mode !== "demo" ? "Ready" : s.phase === "fight" && s.frame < 100 && mode !== "demo" ? "Fight" : "";
    if ($("call").textContent !== call) $("call").textContent = call;
  }

  // What a key would cast now: in a duel the rune with that number, in the adventure what lies in that slot.
  const choice = (p, k, v) => (!p.slots ? Spell.RUNES[k].options[v] : p.slots[k][v] ? Spell.runeName(k, p.slots[k][v].id) : "-");
  function damage(p) {
    const [origin, shape] = p.runes, n = Math.round(Spell.spellDamage(s, p.runes, p));
    return `${{ 11: "2 times ", 12: "2 times ", 14: "4 times " }[origin] || ""}${[3, 13, 14].includes(shape) ? "up to " : ""}${n} damage`;
  }
  // The finished runes, and for a person the four choices for the next one.
  function runeBar(p, i) {
    const human = i === 0 || mode === "two";
    const pad = mode === "two" ? (i === 1 || Input.padCount() > 1) : Input.device() === "pad";
    const touch = i === 0 && Input.device() === "touch";
    const own = (k, v) => !p.slots || p.slots[k][v]; // in the adventure only the runes you have found
    const key = [p.runes, p.state === "rune" ? p.rune : 0, pad, touch, p.slots ? JSON.stringify(p.slots) + p.kit.spell : ""].join("|");
    if (key === shown[i]) return;
    shown[i] = key;
    const n = p.runes.length, casting = p.state === "rune" ? p.rune : 0;
    $("run" + "AB"[i]).innerHTML = Spell.RUNES.map((r, k) => `<b class="${k < n ? "on" + (k === 3 ? " el" + p.runes[3] : "") : k === n ? "next" : ""}">${k < n ? Spell.runeName(k, p.runes[k]) : r.name}</b>`).join("");
    if (i === 0) runeButtons(n, casting);
    const keys = pad ? ["A", "X", "Y", "B"] : [1, 2, 3, 4];
    $("opt" + "AB"[i]).innerHTML = !human || touch ? "" : n === 4 && !casting ? `<span class="go">Ready. Press ${pad ? "B" : "F"} to cast</span><span>${damage(p)}</span>`
      : (pad ? "<span>LB +</span>" : "") + [0, 1, 2, 3].map((k) => `<span class="${casting === k + 1 ? "go" : own(n % 4, k) ? "" : "none"}"><kbd>${keys[k]}</kbd> ${choice(p, n % 4, k)}</span>`).join("");
  }

  // On a phone the four rune buttons always name the next rune, and make way for Cast.
  function runeButtons(n, casting) {
    const ready = n === 4 && !casting;
    $("runes").classList.toggle("ready", ready);
    if (ready) $("dmg").textContent = damage(s.players[0]);
    else for (const b of $("runes").querySelectorAll(".rune")) {
      const v = +b.dataset.do.split(" ")[1];
      const has = !s.players[0].slots || s.players[0].slots[n % 4][v - 1];
      b.textContent = choice(s.players[0], n % 4, v - 1);
      b.className = `rune${has ? "" : " none"}${has && n % 4 === 3 ? " el" + (has.id || v) : ""}${casting === v ? " casting" : ""}${b.classList.contains("down") ? " down" : ""}`;
    }
  }

  function levels() { for (const b of document.querySelectorAll("[data-level]")) b.setAttribute("aria-pressed", b.dataset.level === level); }
  // One row of characters for you and one for the opponent, with their picture on the button.
  function characters() {
    for (const [side, id, now] of [[0, "mine", mine], [1, "theirs", theirs]]) {
      $(id).innerHTML = [...Spell.HEROES, { name: "Random" }].map((h, k) => `<button data-hero="${side} ${k < Spell.HEROES.length ? k : -1}" aria-pressed="${(k < Spell.HEROES.length ? k : -1) === now}"><canvas width="32" height="44"></canvas>${h.name}</button>`).join("");
      $(id).querySelectorAll("canvas").forEach((c, k) => {
        const g = c.getContext("2d");
        if (k < Spell.HEROES.length) { const b = Spell.Art.knight(side + 2 * k, 8, 0); g.drawImage(b, 16 - b.ox, 38 - b.oy); } else { g.font = '34px "Jersey 20"'; g.textAlign = "center"; g.fillStyle = side ? "#27509f" : "#b3283a"; g.fillText("?", 16, 36); }
      });
      $(id + "-note").textContent = now < 0 ? "Someone else every fight." : Spell.HEROES[now].note;
    }
  }
  function arenas() {
    $("arenas").innerHTML = Spell.ARENAS.map((A, k) => `<button data-arena="${k}" aria-pressed="${k === arena}">${A.name}</button>`).join("");
    $("arena-note").textContent = Spell.ARENAS[arena].note;
  }
  function sound() { Sound.mute(muted); for (const b of document.querySelectorAll(".mute")) b.textContent = muted ? "Sound off" : "Sound on"; }
  function sliders() {
    $("sliders").innerHTML = TUNE.map(([k, name, lo, hi, st]) => `<label for="t-${k}">${name}<output id="o-${k}">${+cfg[k].toFixed(2)}</output><input id="t-${k}" type="range" min="${lo}" max="${hi}" step="${st}" value="${cfg[k]}"></label>`).join("");
    for (const [k] of TUNE) $("t-" + k).oninput = (e) => {
      cfg[k] = +e.target.value;
      s.cfg[k] = cfg[k]; // takes effect in the fight that is on hold
      $("o-" + k).textContent = cfg[k];
      store.set("tune", cfg);
    };
  }
  const changed = () => TUNE.filter(([k]) => cfg[k] !== Spell.DEFAULTS[k]).map(([k, n]) => `${n}: ${cfg[k]} (was ${Spell.DEFAULTS[k]})`).join("\n") || "No changes from the standard numbers.";

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    Sound.unlock();
    if (b.dataset.level) { level = b.dataset.level; store.set("level", level); levels(); }
    if (b.dataset.arena) { // the fight behind the menu moves there at once
      arena = +b.dataset.arena; store.set("arena", Spell.ARENAS[arena].name); begin("demo");
      arenas(); document.querySelector(`[data-arena="${arena}"]`).focus();
    }
    if (b.dataset.hero) {
      const [side, k] = b.dataset.hero.split(" ").map(Number), name = k < 0 ? "Random" : Spell.HEROES[k].name;
      if (side) { theirs = k; store.set("foe", name); } else { mine = k; store.set("hero", name); }
      begin("demo"); characters(); document.querySelector(`[data-hero="${b.dataset.hero}"]`).focus();
    }
    if (b.dataset.play) play(b.dataset.play);
    if (b.classList.contains("mute")) { muted = !muted; store.set("muted", muted); sound(); b.blur(); }
  });
  $("pause").onclick = () => show("pause");
  $("resume").onclick = () => show(s.phase === "over" ? "over" : "play");
  $("restart").onclick = () => play(mode, true);
  $("again").onclick = () => play(mode);
  $("quit").onclick = $("quit2").onclick = () => { note(""); if (mode === "adventure") Spell.Adventure.leave(); show("menu"); };
  $("boxes").onchange = (e) => { View.view.hitboxes = e.target.checked; };
  $("reset").onclick = () => { cfg = Object.assign({}, Spell.DEFAULTS); Object.assign(s.cfg, cfg); store.set("tune", {}); sliders(); $("copied").textContent = "Back to the standard numbers."; };
  $("copy").onclick = () => {
    const t = changed();
    const p = navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject();
    p.then(() => { $("copied").textContent = "Copied. Paste it in the chat."; }, () => { $("copied").textContent = t; });
  };
  addEventListener("keydown", (e) => {
    if (e.code === "Escape") { if (screen === "play") show("pause"); else if (screen === "pause") show("play"); }
    if (e.code === "Enter" && screen === "over" && e.target.tagName !== "BUTTON") play(mode);
  });
  addEventListener("blur", () => { if (screen === "play" && mode !== "two") show("pause"); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && screen === "play") show("pause"); });
  addEventListener("gamepadconnected", () => note("Controller connected."));

  View.init($("stage"));
  Input.attach($("stage"));
  Input.attachTouch($("touch"));
  Input.changed = () => { shown = ["", ""]; View.resize(); };
  levels(); characters(); arenas(); sound(); sliders();
  document.fonts && document.fonts.load('34px "Jersey 20"').then(characters, () => {}); // the question mark is drawn with it
  Spell.Adventure.init();
  show("menu");
  Spell.debug = { get state() { return s; }, get screen() { return screen; } };
  requestAnimationFrame(frame);
})();
