// The adventure's screens: bars and hints while playing, and the character sheet with gear, bag,
// runes and storage. The rules are in world.js. Progress is saved in this browser.
(function () {
  const Spell = window.Spell, W = Spell.World, { Input } = Spell;
  const $ = (id) => document.getElementById(id);
  let a = null, H = null, tab = "bag", pick = null, atStore = false, logs = [], talkTime = 0, wipe = false;
  const KEY = "adventure";

  const saved = () => W.readSave(Spell.Host.store.get(KEY, null));
  function save() { if (a && a.s.players[0].hp > 0) Spell.Host.store.set(KEY, W.store(a)); }

  function play() {
    H = saved() || W.newHero();
    a = W.create(H);
    logs = []; $("log").innerHTML = ""; hush();
    if (!H.frames) log("Your home. The door is to the south.");
    Spell.Host.start();
  }
  function leave() { save(); a = null; entry(); }

  // ---- while playing ----
  function tick(input) {
    W.step(a, input);
    const ev = a.s.events;
    for (const e of ev) {
      if (e.type === "loot") log(`${e.slotted ? "New rune" : "Found"}: ${W.itemName(e.item)}`, e.item);
      if (e.type === "level") log(`Level ${e.level}. ${W.POINTS} points to spend.`);
      if (e.type === "rest") log(e.text);
      if (e.type === "talk") say(e.who, e.text);
      if (e.type === "storage") open("bag", true);
      if (e.type === "died") { $("fallen").textContent = "You fall"; Spell.Host.store.set(KEY, Object.assign(W.store(a), { map: "home", x: 6, y: 5, hp: 1, flasks: W.FLASKS })); }
      if (e.type === "travel") { save(); hush(); }
      if (e.type === "waystone") { if (e.fresh) log("Waystone found. You can travel back here."); save(); map(true); }
      if (e.type === "zone") banner(e.zone);
      if (/^(loot|level|rest)$/.test(e.type)) save();
    }
    if (a.over > 130) { a.s.events = []; W.wakeUp(a); $("fallen").textContent = ""; log("You wake up at home, a little less wise."); save(); }
    if (H.frames % 600 === 0) save();
    if (input.map && a && a.s.players[0].hp > 0) map(false);
    if (input.sheet && a && a.s.players[0].hp > 0) open("bag", false);
    if (talkTime && --talkTime === 0) hush();
    return ev;
  }
  function log(text, item) {
    logs.push({ text, item, until: performance.now() + 5000 });
    logs = logs.slice(-4);
    paintLog();
  }
  function paintLog() { const box = $("log"); box.innerHTML = ""; for (const l of logs) { const p = document.createElement("p"); if (l.item) p.append(picture(l.item)); p.append(l.text); box.append(p); } }
  function say(who, lines) { $("talk").innerHTML = ""; const b = document.createElement("b"); b.textContent = who; $("talk").append(b); for (const t of lines) { const p = document.createElement("p"); p.textContent = t; $("talk").append(p); } talkTime = 60 * 9; }
  function hush() { $("talk").innerHTML = ""; talkTime = 0; }

  const levels = (Z) => (Z.level ? `Level ${Z.level[0]} to ${Z.level[1]}` : "Level 1 to 9");
  function banner(Z) { const b = $("banner"); b.innerHTML = ""; const t = document.createElement("b"), l = document.createElement("span"); t.textContent = Z.name; l.textContent = levels(Z); if (Z.level && Z.level[0] > H.level + 2) l.className = "risky"; b.append(t, l); b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }

  // ---- the map ----
  let land = null; // the province from above, one pixel for each tile
  function drawLand(L) {
    const c = document.createElement("canvas"), g = c.getContext("2d"), K = W.KIND, I = g.createImageData((c.width = L.w), (c.height = L.h));
    const G = { 0: "8fae5c", 1: "c08a50", 2: "c4bca8", 3: "a8713f", 5: "dcbd88", 6: "676942", 7: "564a4f", 8: "8b9277", 9: "5d6d48", 10: "afb262" }, T = { spider: "33513a", elf: "8f7a34", swamp: "434f2a", moor: "5f625a", desert: "7f8f4c", ash: "2e252c" };
    const O = { [K.ROCK]: "8a7560", [K.HOUSE]: "9a3a35", [K.FENCE]: "6f4427", [K.PROP]: "5a4a40", [K.WALL]: "77757f", [K.RUIN]: "77757f" };
    for (let i = 0; i < L.kind.length; i++) {
      const k = L.kind[i], z = L.zones[L.zone[i]].id, h = k === K.TREE ? T[z] || "4a7038" : k === K.WATER ? (z === "ash" ? "d8602a" : z === "swamp" ? "465c50" : "4a78bd") : k ? O[k] : G[L.ground[i]] || G[0], n = parseInt(h, 16);
      I.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], i * 4);
    }
    g.putImageData(I, 0, 0);
    return c;
  }
  function map(at) { // at: you stand at a waystone, so you can travel
    const L = W.mapOf("world"), c = $("chart"), k = 2, g = c.getContext("2d"), p = a.s.players[0], C = W.CELL, wide = Math.ceil(L.w / C);
    land = land || drawLand(L);
    c.width = L.w * k; c.height = L.h * k; g.imageSmoothingEnabled = false; g.drawImage(land, 0, 0, c.width, c.height);
    const seen = (x, y) => H.seen[Math.floor(y / C) * wide + Math.floor(x / C)] === "1";
    g.fillStyle = "#c9ae78";
    for (let y = 0; y < L.h; y += C) for (let x = 0; x < L.w; x += C) if (!seen(x, y)) g.fillRect(x * k, y * k, C * k, C * k);
    const taken = []; // names move down until they are free of each other
    const text = (t, x, y, col, size) => { g.font = `400 ${size}px "Jersey 20", monospace`; g.textAlign = "center"; g.lineWidth = 5; g.lineJoin = "round"; g.strokeStyle = "#2b2233"; g.fillStyle = col; const w = g.measureText(t).width / 2 + 6; x = Math.max(w, Math.min(c.width - w, x)); while (taken.some(([u, v, m]) => Math.abs(u - x) < m + w && Math.abs(v - y) < 19)) y += 4; taken.push([x, y, w]); g.strokeText(t, x, y); g.fillText(t, x, y); };
    const mark = (x, y, r, col) => { g.fillStyle = "#2b2233"; g.fillRect(x * k - r - 2, y * k - r - 2, r * 2 + 4, r * 2 + 4); g.fillStyle = col; g.fillRect(x * k - r, y * k - r, r * 2, r * 2); };
    const found = L.zones.filter((Z, i) => { let n = 0; for (let y = 4; y < L.h && n < 4; y += C) for (let x = 4; x < L.w; x += C) if (L.zone[y * L.w + x] === i && seen(x, y)) n++; return n > 3; });
    for (const Z of found) { text(Z.name, Z.at[0] * k, (Z.at[1] - (Z.id === "heart" ? 42 : 0)) * k, "#fff6dc", 28); text(levels(Z), Z.at[0] * k, (Z.at[1] - (Z.id === "heart" ? 42 : 0)) * k + 22, "#ffd98a", 21); }
    for (const [n, x0, y0, x1, y1, boss] of L.places) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2; if (!seen(x, y)) continue; if (boss || n === "Town") text(n, x * k, (y - 9) * k, boss ? "#ffb38a" : "#fff6dc", 20); mark(x, y, boss ? 5 : 3, n === "Town" ? "#fff6dc" : "#dc4540"); }
    const stones = L.things.filter((t) => t.type === "waystone" && H.ways[t.id]);
    for (const t of stones) mark(t.x, t.y, 5, "#9adcff");
    const door = a.map.id === "world" ? p : L.portals.find((q) => q.to === a.map.id) || p;
    mark(door.x, door.y, 6, "#ffd257"); text("You", door.x * k, door.y * k + 26, "#ffd257", 21);
    $("atlas-note").textContent = at ? "Where do you want to go?" : "Blue marks are waystones you have touched. Touch any of them to travel to another.";
    const box = $("ways"); box.innerHTML = "";
    if (at) for (const t of stones) { const Z = L.zones.find((q) => q.id === t.id), b = document.createElement("button"), here = Math.hypot(t.x - p.x, t.y - p.y) < 3; b.textContent = Z ? Z.name : "Town"; b.dataset.way = t.id; b.disabled = here; box.append(b); }
    Spell.Host.show("map");
    (box.querySelector("button:not(:disabled)") || $("closeatlas")).focus();
  }

  let was = "";
  function bars() {
    if (!a) return;
    const p = a.s.players[0], t = W.atHand(a), dev = Input.device();
    if (logs.length && logs[0].until < performance.now()) { logs.shift(); paintLog(); }
    const hint = p.hp <= 0 ? "" : t ? W.VERB[t.type] : a.full ? "Your bag is full" : "";
    const now = [H.level, H.xp, H.points, p.flasks, W.placeName(a), hint, dev, Math.ceil(p.hp), p.kit.hp].join("|");
    if (now === was) return;
    was = now;
    $("nameA").textContent = `Level ${H.level}`;
    $("health").textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.kit.hp}`;
    $("place").textContent = W.placeName(a);
    $("xp").style.transform = `scaleX(${H.level >= W.TOP_LEVEL ? 1 : H.xp / W.need(H.level)})`;
    $("xptext").textContent = H.level >= W.TOP_LEVEL ? "Highest level" : `${H.xp} / ${W.need(H.level)} xp`;
    $("flasks").innerHTML = `${dev === "touch" ? "" : `<kbd>${dev === "pad" ? "RT" : "Q"}</kbd> `}Flasks ${p.flasks}`;
    $("t-drink").textContent = `Drink ${p.flasks}`;
    $("openmap").innerHTML = `${dev === "touch" ? "" : `<kbd>${dev === "pad" ? "Up" : "M"}</kbd> `}Map`;
    $("opensheet").innerHTML = `${dev === "touch" ? "" : `<kbd>${dev === "pad" ? "Back" : "Tab"}</kbd> `}Bag${H.points ? ` <b>+${H.points}</b>` : ""}`;
    $("hint").innerHTML = hint ? `${t && dev !== "touch" ? `<kbd>${dev === "pad" ? "RB" : "E"}</kbd> ` : ""}${hint}` : "";
    $("t-use").hidden = !t;
    if (t) $("t-use").textContent = { chest: "Open", storage: "Open", bed: "Sleep", elder: "Talk", sign: "Read", well: "Fill", waystone: "Travel" }[t.type];
  }

  // ---- the sheet ----
  function open(which, storage) { tab = which; atStore = storage; pick = null; Spell.Host.show("sheet"); paint(); const f = $("bag").querySelector(".cell") || $("closesheet"); f.focus(); }
  function close() { save(); Spell.Host.show("play"); }
  function picture(it) { const c = document.createElement("canvas"); c.width = c.height = 24; const s = Spell.WorldArt.icon(it); c.getContext("2d").drawImage(s, 0, 0); return c; }
  const statLine = (it) => Object.entries(it.s).map(([k, v]) => `+${v} ${W.STATS[k].name}`).join(", ") || "No bonuses";
  const runeLine = (it) => { const r = W.runePower(it), out = []; if (r.power > 1.001) out.push(`+${Math.round((r.power - 1) * 100)}% spell damage`); if (r.time < 0.999) out.push(`cast ${Math.round((1 - r.time) * 100)}% faster`); if (r.last > 1) out.push("marks stay 50% longer"); return out.join(", ") || "No bonuses"; };
  const kindLine = (it) => (it.rune ? `${W.QUALITY[it.q]}, goes in ${Spell.RUNES[it.rune[0]].name}` : `${W.SLOTS[W.GEAR[it.base].slot]}, item level ${it.level}`);
  const describe = (it) => [kindLine(it), it.rune ? runeLine(it) : statLine(it), !it.rune && W.GEAR[it.base].note].filter(Boolean);
  const itemAt = (at) => { if (!at) return null; const [w, i, j] = at.split(" "); return w === "bag" ? H.bag[i] : w === "store" ? H.store[i] : w === "gear" ? H.gear[i] : H.runes[i][j]; };
  const worn = (it) => (it.rune ? H.runes[it.rune[0]][it.rune[1] - 1] : H.gear[W.GEAR[it.base].slot]);

  function cell(at, it, empty) {
    const b = document.createElement("button");
    b.className = "cell" + (it ? ` q${it.q}` : " empty");
    b.dataset.at = at;
    b.setAttribute("aria-label", it ? W.itemName(it) : empty || "Empty");
    if (it) b.append(picture(it)); else if (empty) b.append(empty);
    if (pick === at) b.setAttribute("aria-pressed", "true");
    return b;
  }
  function paint() {
    const focus = document.activeElement && document.activeElement.dataset, keep = focus && (focus.at ? `[data-at="${focus.at}"]` : focus.stat ? `[data-stat="${focus.stat}"]` : focus.tab ? `[data-tab="${focus.tab}"]` : null);
    const n = W.sum(H), k = a.s.players[0].kit;
    $("sheet").classList.toggle("storing", atStore);
    $("sheet-title").textContent = atStore ? "Storage" : `Level ${H.level} adventurer`;
    $("points").textContent = H.points ? `${H.points} ${H.points === 1 ? "point" : "points"} to spend` : "No points to spend. Every level gives three.";
    $("stats").innerHTML = Object.entries(W.STATS).map(([id, S]) => `<li><span>${S.name} <b>${n[id]}</b><small>${S.note}</small></span><button data-stat="${id}" aria-label="Raise ${S.name}" ${H.points ? "" : "disabled"}>+</button></li>`).join("");
    $("sums").textContent = `${k.hp} health, sword ${pc(k.blade)}, spells ${pc(k.spell)}, runes ${(Spell.DEFAULTS.rune * k.rune / 60).toFixed(2)} s`;
    const gear = $("gear"); gear.innerHTML = "";
    for (const s in W.SLOTS) gear.append(cell("gear " + s, H.gear[s], W.SLOTS[s]));
    for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-pressed", b.dataset.tab === tab);
    $("tab-bag").hidden = tab !== "bag"; $("tab-runes").hidden = tab !== "runes"; $("storebox").hidden = !atStore;
    const bag = $("bag"); bag.innerHTML = "";
    for (let i = 0; i < W.BAG; i++) bag.append(cell("bag " + i, H.bag[i]));
    $("bagcount").textContent = `Bag ${H.bag.length} / ${W.BAG}`;
    if (atStore) { const st = $("store"); st.innerHTML = ""; for (let i = 0; i < W.STORE; i++) st.append(cell("store " + i, H.store[i])); $("storecount").textContent = `Storage ${H.store.length} / ${W.STORE}`; }
    const r = $("slots"); r.innerHTML = "";
    Spell.RUNES.forEach((R, i) => { const h = document.createElement("b"); h.textContent = R.name; r.append(h); R.options.forEach((o, j) => { const c = cell(`rune ${i} ${j}`, H.runes[i][j], "?"), t = document.createElement("small"); t.textContent = H.runes[i][j] ? o : "Not found"; c.append(t); r.append(c); }); });
    detail();
    const f = keep && $("sheet").querySelector(keep);
    if (f && !f.disabled) f.focus();
  }
  const pc = (v) => `${Math.round(v * 100)}%`;
  function detail() {
    const it = itemAt(pick), box = $("detail"); box.innerHTML = "";
    if (!it) { box.textContent = tab === "runes" ? "A spell takes one rune from each row, in this order. Pick a rune to see what it adds." : "Pick something to see what it does. Pick it again to use it."; return; }
    const add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; box.append(e); return e; };
    add("b", W.itemName(it), "q" + it.q);
    for (const t of describe(it)) add("p", t);
    const [where, i] = pick.split(" "), on = worn(it);
    if ((where === "bag" || where === "store") && on) add("p", `${it.rune ? "Slotted now" : "Worn now"}: ${W.itemName(on)}. ${it.rune ? runeLine(on) : statLine(on)}`, "now");
    const row = add("div", "", "row"), act = (name, label, main) => { const b = document.createElement("button"); b.dataset.act = name; b.textContent = label; if (main) b.className = "main"; row.append(b); };
    if (where === "bag") { if (atStore) act("put", "Store", true); act("wear", it.rune ? "Slot it" : "Wear it", !atStore); act("drop", wipe ? "Sure? Gone for good" : "Throw away"); }
    if (where === "store") act("take", "Take", true);
    if (where === "gear" && i !== "weapon") act("off", "Take off", true);
  }
  function act(name) {
    const [, i] = pick.split(" ");
    if (name === "drop" && !wipe) { wipe = true; detail(); $("detail").querySelector('[data-act="drop"]').focus(); return; }
    ({ wear: () => W.equip(a, +i), put: () => W.move(a, +i, false), take: () => W.move(a, +i, true), off: () => W.takeOff(a, i), drop: () => W.discard(a, +i) })[name]();
    wipe = false;
    if (!itemAt(pick)) pick = null;
    paint();
    if (!$("sheet").contains(document.activeElement)) ($("bag").querySelector(".cell") || $("closesheet")).focus();
    save();
  }
  function click(b) {
    if (b.id === "closesheet") return close();
    if (b.dataset.tab) { tab = b.dataset.tab; pick = null; wipe = false; return paint(); }
    if (b.dataset.stat) { W.spend(a, b.dataset.stat); paint(); if (!document.activeElement || document.activeElement === document.body) $("closesheet").focus(); return save(); }
    if (b.dataset.act) return act(b.dataset.act);
    if (b.dataset.at) {
      const again = pick === b.dataset.at && itemAt(pick);
      wipe = false;
      if (again) { const main = $("detail").querySelector(".main"); if (main) return act(main.dataset.act); }
      pick = b.dataset.at; paint();
    }
  }

  // Controllers and arrow keys walk over the buttons: the nearest one in that direction.
  const panel = () => $(Spell.Host.screen === "map" ? "atlas" : "sheet"), shown = () => Spell.Host.screen === "sheet" || Spell.Host.screen === "map";
  function walk([x, y]) {
    const all = [...panel().querySelectorAll("button")].filter((b) => !b.disabled && b.offsetParent), now = document.activeElement;
    if (!all.includes(now)) return all[0].focus();
    const mid = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(now);
    let best = 1e9, to = null;
    for (const b of all) { const [u, v] = mid(b), along = (u - cx) * x + (v - cy) * y, off = Math.abs((u - cx) * y) + Math.abs((v - cy) * x); if (b !== now && along > 4 && along + off * 2.5 < best) { best = along + off * 2.5; to = b; } }
    if (to) { to.focus(); to.scrollIntoView({ block: "nearest" }); }
  }
  // Controller presses in the sheet. True keeps the game from also reacting to them.
  function menu(press) {
    if (!shown()) return false;
    if (press.dir) walk(press.dir);
    if (press.a && document.activeElement && panel().contains(document.activeElement)) document.activeElement.click();
    if (press.b || press.back || press.start) { close(); return true; }
    return false;
  }

  // ---- the menu ----
  function entry() {
    const h = saved();
    $("go-adventure").textContent = h ? `Continue your adventure (level ${h.level})` : "Start your adventure";
    $("fresh").hidden = !h; $("fresh").textContent = "Start over";
  }
  function init() {
    entry();
    $("sheet").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && a) click(b); });
    $("openmap").onclick = () => a && a.s.players[0].hp > 0 && map(false);
    $("closeatlas").onclick = close;
    $("ways").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && a && W.travel(a, b.dataset.way)) { close(); log(`You travel to ${b.textContent === "Town" ? "town" : b.textContent}.`); } });
    $("opensheet").onclick = () => a && a.s.players[0].hp > 0 && open("bag", false);
    $("fresh").onclick = () => { if ($("fresh").textContent === "Start over") { $("fresh").textContent = "Sure? This erases your adventurer"; return; } Spell.Host.store.set(KEY, null); entry(); };
    addEventListener("keydown", (e) => {
      if (!shown()) return;
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
      if (dir) { e.preventDefault(); walk(dir); }
      if (["Escape", "Tab", "KeyI", "KeyM"].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) close(); }
    }, true);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  }

  Spell.Adventure = { init, play, leave, tick, bars, menu, state: () => a.s, debug: () => a };
})();
