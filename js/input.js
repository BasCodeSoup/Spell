// Turns keyboard, mouse, touch and controllers into the plain inputs the simulation takes.
(function () {
  const Spell = window.Spell;
  const keys = new Set();
  let pressed = {}; // presses since the last simulation step, so none is ever lost
  const mouse = { x: 0, y: 0, moved: false };
  const pads = {}; // previous button states, by controller slot
  let padBlocked = false;
  let lastDevice = matchMedia("(hover: none) and (pointer: coarse)").matches ? "touch" : "keys";
  const stick = { id: null, x: 0, y: 0, mx: 0, my: 0 }; // the thumb on the left
  let attackId = null; // the finger on the attack button
  function use(device) {
    if (device === lastDevice) return;
    lastDevice = device;
    document.body.classList.toggle("touch", device === "touch");
    if (Input.changed) Input.changed();
  }

  const typing = (e) => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);

  addEventListener("keydown", (e) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!Input.playing) return;
    if (["Space", "KeyW", "KeyA", "KeyS", "KeyD", "Digit1", "Digit2", "Digit3", "Digit4", "KeyF", "KeyE", "KeyQ", "Tab", "KeyI", "KeyM"].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    use("keys");
    keys.add(e.code); // physical keys, so WASD sits in the same place on every layout
    if (e.code === "Space") pressed.dodge = true;
    if (e.code === "KeyF") pressed.cast = true;
    if (e.code === "KeyE") pressed.use = true;
    if (e.code === "KeyQ") pressed.drink = true;
    if (e.code === "KeyM") pressed.map = true;
    if (e.code === "Tab" || e.code === "KeyI") pressed.sheet = true;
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
    addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") place(e); });
    canvas.addEventListener("mousedown", (e) => {
      if (!Input.playing || performance.now() - lastTouch < 1000) return; // a tap also reports a mouse click
      e.preventDefault();
      window.focus();
      use("keys");
      place(e);
      if (e.button === 0) pressed.light = true;
      if (e.button === 2) pressed.heavy = true;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ---- touch: a stick under the left thumb, buttons under the right ----
  let lastTouch = -9999;
  addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") { lastTouch = performance.now(); use("touch"); } }, true);

  function attachTouch(box) {
    const zone = box.querySelector("#stick"), base = zone.querySelector("i"), knob = base.querySelector("b"), R = 46;
    const down = new Map(); // finger -> the button it is on
    const drop = () => { stick.id = null; stick.mx = stick.my = 0; base.style.cssText = knob.style.cssText = ""; };
    const place = (e) => {
      let dx = e.clientX - stick.x, dy = e.clientY - stick.y;
      const l = Math.hypot(dx, dy);
      if (l > R) { stick.x += dx * (1 - R / l); stick.y += dy * (1 - R / l); dx *= R / l; dy *= R / l; } // the base follows a thumb that wanders
      const b = zone.getBoundingClientRect();
      base.style.cssText = `left:${stick.x - b.left}px;top:${stick.y - b.top}px`;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      [stick.mx, stick.my] = vec(dx / R, dy / R, 0.25);
    };
    const lift = (e) => {
      if (e.pointerId === stick.id) drop();
      const b = down.get(e.pointerId);
      if (b) { down.delete(e.pointerId); b.classList.remove("down"); }
      if (e.pointerId === attackId) attackId = null;
    };
    box.addEventListener("pointerdown", (e) => {
      if (!Input.playing) return;
      const b = e.target.closest("[data-do]");
      if (b) {
        const [what, n] = b.dataset.do.split(" ");
        pressed[what] = n ? +n : true;
        if (what === "light") attackId = e.pointerId;
        b.classList.add("down");
        down.set(e.pointerId, b);
      } else if (e.target.closest("#stick") && stick.id === null) {
        stick.id = e.pointerId; stick.x = e.clientX; stick.y = e.clientY;
        place(e);
      }
    });
    addEventListener("pointermove", (e) => { if (e.pointerId === stick.id) place(e); });
    addEventListener("pointerup", lift);
    addEventListener("pointercancel", lift);
    // No zooming, scrolling, text selection or long-press menus while playing.
    box.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
    box.addEventListener("contextmenu", (e) => e.preventDefault());
    letGo = () => { drop(); attackId = null; for (const b of down.values()) b.classList.remove("down"); down.clear(); };
  }
  let letGo = () => {};

  // One thumb steers, so the aim is always on the opponent. In steam it stays where it was.
  function readTouch(me, foe) {
    const out = Object.assign({}, Spell.NO_INPUT, { mx: stick.mx, my: stick.my, hold: attackId !== null }, pressed);
    pressed = {};
    if (foe) {
      const dx = foe.x - me.x, dy = foe.y - me.y, l = Math.hypot(dx, dy);
      if (l > 0.01) { out.ax = q(dx / l); out.ay = q(dy / l); }
    } else if (Input.roam && (stick.mx || stick.my)) { // nobody near: look where you walk
      const l = Math.hypot(stick.mx, stick.my);
      out.ax = q(stick.mx / l); out.ay = q(stick.my / l);
    }
    return out;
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
    out.use = hit(5); out.drink = hit(7); out.sheet = hit(8); out.map = hit(12);
    if (now.some(Boolean) || out.mx || out.my || ax || ay) use("pad");
    return out;
  }

  // who: "p1", "p2" or "solo" (one person, whichever device they pick up)
  function read(who, me, toScreen, foe) {
    const list = padList();
    if (who === "p2") return list.length ? readPad(list[list.length > 1 ? 1 : 0]) : Spell.NO_INPUT;
    const pad = who === "solo" ? list[0] : list.length > 1 ? list[0] : null;
    const k = lastDevice === "touch" ? readTouch(me, foe) : readKeys(me, toScreen);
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
      if (n[1] && !w[1]) out.b = true;
      if (n[8] && !w[8]) out.back = true;
      // the d-pad or the left stick, one step at a time
      const x = n[15] || p.axes[0] > 0.6 ? 1 : n[14] || p.axes[0] < -0.6 ? -1 : 0, y = n[13] || p.axes[1] > 0.6 ? 1 : n[12] || p.axes[1] < -0.6 ? -1 : 0;
      if ((x || y) && !w.dir) out.dir = [x, x ? 0 : y];
      n.dir = !!(x || y);
      menuWas[p.index] = n;
    }
    return out;
  }

  document.body.classList.toggle("touch", lastDevice === "touch");

  const Input = (Spell.Input = {
    playing: false, roam: false, device: () => lastDevice, changed: null, attach, attachTouch, read, menuPress,
    padCount: () => padList().length,
    padBlocked: () => { padList(); return padBlocked; },
    clear() { pressed = {}; keys.clear(); letGo(); for (const p of padList()) pads[p.index] = p.buttons.map((b) => b.pressed); },
  });
})();
