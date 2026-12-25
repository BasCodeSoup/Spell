// Turns keyboard, mouse and controllers into the plain inputs the simulation takes.
(function () {
  const Spell = window.Spell;
  const keys = new Set();
  let pressed = {}; // presses since the last simulation step, so none is ever lost
  const mouse = { x: 0, y: 0, moved: false };
  const pads = {}; // previous button states, by controller slot
  let padBlocked = false;
  let lastDevice = "keys";

  const typing = (e) => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);

  addEventListener("keydown", (e) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!Input.playing) return;
    if (["Space", "KeyW", "KeyA", "KeyS", "KeyD", "Digit1", "Digit2", "Digit3", "Digit4", "KeyF"].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    lastDevice = "keys";
    keys.add(e.code); // physical keys, so WASD sits in the same place on every layout
    if (e.code === "Space") pressed.dodge = true;
    if (e.code === "KeyF") pressed.cast = true;
    if (/^Digit[1-4]$/.test(e.code)) pressed.rune = +e.code[5];
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  function attach(canvas) {
    const place = (e) => {
      const b = canvas.getBoundingClientRect();
      mouse.x = e.clientX - b.left;
      mouse.y = e.clientY - b.top;
      mouse.moved = true;
    };
    addEventListener("pointermove", place);
    canvas.addEventListener("mousedown", (e) => {
      if (!Input.playing) return;
      e.preventDefault();
      window.focus();
      lastDevice = "keys";
      place(e);
      if (e.button === 0) pressed.light = true;
      if (e.button === 2) pressed.heavy = true;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function padList() {
    try {
      padBlocked = false;
      return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
    } catch (e) {
      padBlocked = true;
      return [];
    }
  }

  // Whole steps of 1/127, so an input is two small numbers that can go over a network.
  const q = (v) => Math.round(v * 127) / 127;
  function vec(x, y, dead) {
    const l = Math.hypot(x, y);
    if (l < dead) return [0, 0];
    const k = Math.min(1, (l - dead) / (0.95 - dead)) / l;
    return [q(x * k), q(y * k)];
  }

  function readKeys(me, toScreen) {
    const k = (c) => (keys.has(c) ? 1 : 0);
    let mx = k("KeyD") - k("KeyA"), my = k("KeyS") - k("KeyW");
    if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
    const out = Object.assign({}, Spell.NO_INPUT, { mx: q(mx), my: q(my) }, pressed);
    pressed = {};
    if (mouse.moved) {
      const c = toScreen(me.x, me.y), dx = mouse.x - c.x, dy = mouse.y - c.y, l = Math.hypot(dx, dy);
      if (l > 4) { out.ax = q(dx / l); out.ay = q(dy / l); }
    }
    return out;
  }

  function readPad(pad) {
    const out = Object.assign({}, Spell.NO_INPUT);
    const was = pads[pad.index] || [];
    const now = pad.buttons.map((b) => b.pressed || b.value > 0.5);
    pads[pad.index] = now;
    const hit = (n) => now[n] && !was[n];
    [out.mx, out.my] = vec(pad.axes[0] || 0, pad.axes[1] || 0, 0.22);
    const [ax, ay] = vec(pad.axes[2] || 0, pad.axes[3] || 0, 0.3);
    const src = ax || ay ? [ax, ay] : [out.mx, out.my]; // no right stick: aim where you walk
    const l = Math.hypot(src[0], src[1]);
    if (l) { out.ax = q(src[0] / l); out.ay = q(src[1] / l); }
    if (now[4]) out.rune = [0, 2, 3, 1].findIndex(hit) + 1; // left bumper held: A X Y B are runes 1 to 4
    else {
      out.dodge = hit(0); out.cast = hit(1); out.light = hit(2); out.heavy = hit(3);
    }
    if (now.some(Boolean) || out.mx || out.my || ax || ay) lastDevice = "pad";
    return out;
  }

  // who: "p1", "p2" or "solo" (one person, whichever device they pick up)
  function read(who, me, toScreen) {
    const list = padList();
    if (who === "p2") return list.length ? readPad(list[list.length > 1 ? 1 : 0]) : Spell.NO_INPUT;
    const pad = who === "solo" ? list[0] : list.length > 1 ? list[0] : null;
    const k = readKeys(me, toScreen);
    if (!pad) return k;
    const p = readPad(pad);
    return lastDevice === "pad" ? p : k;
  }

  // Menu presses from any controller.
  const menuWas = {};
  function menuPress() {
    const out = {};
    for (const p of padList()) {
      const w = menuWas[p.index] || [];
      const n = p.buttons.map((b) => b.pressed);
      if (n[9] && !w[9]) out.start = true;
      if (n[0] && !w[0]) out.a = true;
      menuWas[p.index] = n;
    }
    return out;
  }

  const Input = (Spell.Input = {
    playing: false, device: () => lastDevice, attach, read, menuPress,
    padCount: () => padList().length,
    padBlocked: () => { padList(); return padBlocked; },
    clear() { pressed = {}; keys.clear(); for (const p of padList()) pads[p.index] = p.buttons.map((b) => b.pressed); },
  });
})();
