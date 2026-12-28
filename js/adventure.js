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

  const levels = (Z) => (Z.level ? (Z.level[0] === Z.level[1] ? `Around level ${Z.level[0]}` : `Level ${Z.level[0]} to ${Z.level[1]}`) : Z.id ? "Level 1 to 9" : "");
  function banner(Z) { const b = $("banner"); b.innerHTML = ""; const t = document.createElement("b"), l = document.createElement("span"); t.textContent = Z.name; l.textContent = [Z.people, levels(Z)].filter(Boolean).join(", "); if (Z.level && Z.level[0] > H.level + 2) l.className = "risky"; b.append(t, l); b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }

  // ---- the map ----
  let land = null; // the province from above, one pixel for each tile
  function drawLand(L) {
    const c = document.createElement("canvas"), g = c.getContext("2d"), K = W.KIND, I = g.createImageData((c.width = L.w), (c.height = L.h));
    const G = { 0: "8fae5c", 1: "c08a50", 2: "c4bca8", 3: "a8713f", 5: "dcbd88", 6: "676942", 7: "564a4f", 8: "8b9277", 9: "5d6d48", 10: "afb262", 4: "54433f", 11: "7c5638", 12: "d8b95c", 13: "c9c2b0", 14: "aa7357", 15: "7c9f4c" }, T = { wolfswood: "35503c", pines: "33503a", crow: "2c4633", thornwild: "3c4c2e", fells: "4a6248", dwarf: "4a6248", ironmoor: "5f625a", cinder: "6a4a3a", downs: "5f7038", amber: "6d7a3a", spider: "33513a", elf: "8f7a34", swamp: "434f2a", moor: "5f625a", desert: "7f8f4c", ash: "2e252c" };
    const HILL = { heart: ["7a7166", "8f8678", "a39a8b"], fields: ["754337", "8a5042", "a0654f"], desert: ["a5834f", "b7955c", "c9aa72"], ash: ["382d38", "443843", "524450"], downs: ["754337", "8a5042", "a0654f"], cinder: ["754337", "8a5042", "a0654f"], amber: ["8c6d4a", "a5834f", "b7955c"] }, COLD = ["6a6e70", "85898a", "c3c8c6"];
    const O = { [K.RAIL]: "6f4a2c", [K.HOUSE]: "9a3a35", [K.FENCE]: "6f4427", [K.PROP]: "5a4a40", [K.WALL]: "77757f", [K.RUIN]: "77757f" };
    for (let i = 0; i < L.kind.length; i++) {
      const k = L.kind[i], z = L.zones[L.zone[i]].id, h = k === K.TREE ? T[z] || "4a7038" : k === K.WATER ? (z === "ash" ? "d8602a" : z === "swamp" ? "465c50" : "4a78bd") : k === K.ROCK || k === K.PEAK || k === K.CROWN ? (HILL[z] || COLD)[k === K.ROCK ? 0 : k === K.PEAK ? 1 : 2] : k ? O[k] : G[L.ground[i]] || G[0], n = parseInt(Spell.Pixels.muted("#" + h).slice(1), 16);
      I.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], i * 4);
    }
    g.putImageData(I, 0, 0);
    return c;
  }
  let close_up = false; // the map: all of it, or the land around you at full size
  function map(at) { // at: you stand at a waystone, so you can travel
    const L = W.mapOf("world"), c = $("chart"), k = 2, g = c.getContext("2d"), p = a.s.players[0], C = W.CELL, wide = Math.ceil(L.w / C), f = close_up ? 1 : 1.9; // f: names are bigger when all of it has to fit
    land = land || drawLand(L);
    c.width = L.w * k; c.height = L.h * k; g.imageSmoothingEnabled = false; g.drawImage(land, 0, 0, c.width, c.height);
    const seen = (x, y) => H.seen[Math.floor(y / C) * wide + Math.floor(x / C)] === "1";
    g.fillStyle = "#c9ae78";
    for (let y = 0; y < L.h; y += C) for (let x = 0; x < L.w; x += C) if (!seen(x, y)) g.fillRect(x * k, y * k, C * k, C * k);
    const taken = []; // names move down until they are free of each other
    const text = (t, x, y, col, size) => { size *= f; g.font = `400 ${size}px "Jersey 20", monospace`; g.textAlign = "center"; g.lineWidth = 5 * f; g.lineJoin = "round"; g.strokeStyle = "#2b2233"; g.fillStyle = col; const w = g.measureText(t).width / 2 + 6; x = Math.max(w, Math.min(c.width - w, x)); while (taken.some(([u, v, m, h]) => Math.abs(u - x) < m + w && Math.abs(v - y) < (h + size) * 0.42)) y += 4; taken.push([x, y, w, size]); g.strokeText(t, x, y); g.fillText(t, x, y); };
    const mark = (x, y, r, col) => { r = Math.round(r * (f > 1 ? 1.5 : 1)); g.fillStyle = "#2b2233"; g.fillRect(x * k - r - 2, y * k - r - 2, r * 2 + 4, r * 2 + 4); g.fillStyle = col; g.fillRect(x * k - r, y * k - r, r * 2, r * 2); };
    const inn = L.places.map(([n, x0, y0, x1, y1, boss, kind]) => ({ n, x: (x0 + x1) / 2, y: (y0 + y1) / 2, boss, kind })).filter((q) => seen(q.x, q.y));
    const door = a.map.id === "world" ? p : L.portals.find((q) => q.to === a.map.id) || p;
    text("You", door.x * k, door.y * k + 26 * f, "#ffd257", 21);
    for (const q of inn) if (q.kind === "city") text(q.n, q.x * k, q.y * k - 24 * f, "#fff6dc", 25);
    const count = {}; for (let y = 4; y < L.h; y += C) for (let x = 4; x < L.w; x += C) if (seen(x, y)) { const i = L.zone[y * L.w + x]; count[i] = (count[i] || 0) + 1; }
    L.zones.forEach((Z, i) => { if (count[i] > 5) { text(Z.name, Z.at[0] * k, Z.at[1] * k, Z.boss ? "#ffcf9a" : "#e4ecc4", 21); if (!f || close_up || Z.boss) text(levels(Z), Z.at[0] * k, Z.at[1] * k + 16 * f, "#ffd98a", 16); } });
    for (const q of inn) if (q.kind === "town") text(q.n, q.x * k, q.y * k - 12 * f, "#fff6dc", 17);
    for (const q of inn) { mark(q.x, q.y, q.boss ? 5 : q.kind === "city" ? 6 : q.kind === "town" ? 4 : 2, q.boss ? "#dc4540" : q.kind === "city" || q.kind === "town" ? "#fff6dc" : /hamlet|farm|mill|vineyard|pasture|orchard|fishers|cutters|hunter|shrine|hermit/.test(q.kind) ? "#e8d08a" : q.kind && !/pond|glade|grove/.test(q.kind) ? "#c0503c" : "#a8b87a"); if (close_up && q.kind !== "city" && q.kind !== "town") text(q.n, q.x * k, q.y * k - 8, q.boss ? "#ffb38a" : "#efe3c4", 13); }
    for (const q of L.portals) if (q.to.startsWith("d-") && seen(q.x, q.y)) { mark(q.x, q.y, 4, "#b08ad8"); if (close_up) text(W.DELVES[q.to.slice(2)].name, q.x * k, q.y * k + 20, "#d9bff0", 15); }
    const stones = L.things.filter((t) => t.type === "waystone" && H.ways[t.id]);
    for (const t of stones) mark(t.x, t.y, 4, "#9adcff");
    mark(door.x, door.y, 6, "#ffd257");
    $("atlas-note").textContent = at ? "Where do you want to go?" : "Blue marks are waystones you have touched: touch any of them to travel. Purple marks are stairs down.";
    const box = $("ways"); box.innerHTML = "";
    if (at) for (const t of stones) { const b = document.createElement("button"), here = Math.hypot(t.x - p.x, t.y - p.y) < 3; b.textContent = t.name || "Lindenford"; b.dataset.way = t.id; b.disabled = here; box.append(b); }
    const view = $("chartbox"); view.className = close_up ? "near" : ""; $("zoom").textContent = close_up ? "Whole map" : "Zoom in";
    Spell.Host.show("map");
    if (close_up) { view.scrollLeft = door.x * k - view.clientWidth / 2; view.scrollTop = door.y * k - view.clientHeight / 2; }
    $("zoom").onclick = () => { close_up = !close_up; map(at); $("zoom").focus(); };
    (box.querySelector("button:not(:disabled)") || $("closeatlas")).focus();
  }

  let was = "";
  function bars() {
    if (!a) return;
    const p = a.s.players[0], t = W.atHand(a), dev = Input.device();
    if (logs.length && logs[0].until < performance.now()) { logs.shift(); paintLog(); }
    const hint = p.hp <= 0 ? "" : t ? W.VERB[t.type] : a.full ? `Your ${a.full === "bag" ? "bag" : "rune pouch"} is full` : "";
    const now = [H.level, H.xp, H.points, p.flasks, W.placeName(a), hint, dev, Math.ceil(p.hp), p.kit.hp, Math.ceil(p.shield)].join("|");
    if (now === was) return;
    was = now;
    $("nameA").textContent = `Level ${H.level}`;
    $("health").textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.kit.hp}${p.kit.shield ? `  +${Math.ceil(p.shield)}` : ""}`;
    $("shA").style.transform = `scaleX(${p.kit.shield ? p.shield / p.kit.shield : 0})`;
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

  // ---- the sheet: stats or storage on the left, what you wear above the bag on the right ----
  const I = Spell.Items;
  let hover = null;
  function open(which, storage) { tab = which; atStore = storage; pick = hover = null; wipe = false; Spell.Host.show("sheet"); paint(); const f = $(tab === "runes" ? "slots" : "bag").querySelector(".cell") || $("closesheet"); f.focus({ preventScroll: true }); tip(); }
  function close() { drop(null); hover = pick = null; tip(); save(); Spell.Host.show("play"); }
  function picture(it) { const c = document.createElement("canvas"); c.width = c.height = 24; const s = Spell.WorldArt.icon(it); c.getContext("2d").drawImage(s, 0, 0); return c; }
  const runeLine = (it) => { const r = W.runePower(it), out = []; if (r.power > 1.001) out.push(`+${Math.round((r.power - 1) * 100)}% spell damage`); if (r.time < 0.999) out.push(`Cast ${Math.round((1 - r.time) * 100)}% faster`); if (it.trait && !/fierce|swift/.test(it.trait)) out.push(W.TRAITS[it.trait].note); return out; };
  const modsOf = (it) => (it.rune ? runeLine(it) : I.statLines(it).concat(I.modLines(it)));
  // What two and four pieces of the same people do together: [text, whether you have it].
  function kinLines(it) {
    const R = I.RACES[it.race]; if (!R) return [];
    const n = I.kinOf(I.worn(H))[it.race] || 0, say = (m) => Object.entries(m).map(([id, v]) => I.line(id, v)).join(", ");
    return [[`${R.name} gear, you wear ${n}`, false], [`2 pieces: ${say(R.two)}`, n > 1], [`4 pieces: ${say(R.four)}`, n > 3]];
  }
  const blow = Spell.MOVES.lightSwing;
  // What the item itself does: attack for a weapon, one kind of defence for armour.
  function baseOf(it) {
    const B = W.GEAR[it.base];
    if (B.attack) { const w = I.attackOf(it), out = [`Attack ${one(w.cut * blow.dmg * 4)} on health`, `Attack ${one(w.crack * blow.pos * Spell.DEFAULTS.postureHit)} on posture`]; if (B.magic) out.push(`+${Math.round(5 + it.level * 0.3)}% spell damage`); return out; }
    return B.def ? [`${{ armour: "Armour", evasion: "Evasion", shield: "Energy shield" }[B.def]} ${I.defenceOf(it)}`] : [];
  }
  const itemAt = (at) => (at ? W.look(H, at) : null);

  function cell(at, it, empty) {
    const b = document.createElement("button");
    b.className = "cell" + (it ? ` q${it.q}${!it.rune && !I.usable(H, it) ? " cannot" : ""}` : " empty");
    b.dataset.at = at;
    b.setAttribute("aria-label", it ? W.itemName(it) : empty || "Empty");
    if (it) b.append(picture(it)); else if (empty) b.append(empty);
    if (pick === at) b.setAttribute("aria-pressed", "true");
    return b;
  }
  const pc = (v) => `${Math.round(v * 100)}%`, one = (v) => String(Math.round(v * 10) / 10);
  // The numbers on the left. Rows that gear alone can give appear once you have them.
  function numbers() {
    const p = a.s.players[0], k = p.kit, x = p.perks, E = ["", "Water", "Fire", "Grass", "Electric"], light = Spell.MOVES.lightSwing.dmg * 4 * k.blade, heavy = Spell.MOVES.heavySwing.dmg * 4 * k.blade * (1 + x.heavy), add = x.hit.reduce((n, v) => n + v, 0);
    const each = (list, name, f) => [1, 2, 3, 4].filter((e) => list[e]).map((e) => [name.replace("*", E[e].toLowerCase()).replace(/^./, (c) => c.toUpperCase()), f(list[e])]);
    return {
      Sword: [["Light blow", one(light + add)], ["Heavy blow", one(heavy + add * 2)], ["Time per blow", pc(k.swing)], ["Posture per light blow", one(blow.pos * Spell.DEFAULTS.postureHit * k.force)], ...each(x.hit, "* damage per blow", one), ["Critical hit chance", x.crit && pc(x.crit)], ["Critical hit damage", x.crit && "+" + pc(x.critdmg)], ["Against broken posture", x.open && "+" + pc(x.open + 0.5)], ["Extra when nearly dead", k.rage && "up to " + pc(k.rage)]],
      Spells: [["Spell damage", pc(k.spell)], ["Time per rune", `${((Spell.DEFAULTS.rune * k.rune) / 60).toFixed(2)} s`], ...each(x.sp, "* spells", (v) => "+" + pc(v)), ["Ground effects last", x.last && "+" + pc(x.last)], ["Ground effects wider", x.wide && "+" + pc(x.wide)], ["Burning ground", x.burn && "+" + pc(x.burn)], ...each(x.lay, "Heavy blow leaves *", pc), ...each(x.trail, "Dash leaves *", (v) => `${one(v)} s`)],
      Defence: [["Health", k.hp], ["Energy shield", k.shield], [`Armour, against level ${H.level}`, (x.plate || x.armour) && "-" + pc(Spell.armour(x, H.level))], ["Off every hit", x.block && one(x.block)], [`Evasion, against level ${H.level}`, (x.veil || x.evade) && pc(Spell.evasion(x, H.level))], ...each(x.res, "* resistance", pc), ["Posture lost", pc(k.frail)], ["Posture recovery", x.calm && "+" + pc(x.calm)], ["Shorter stuns", x.steady && pc(x.steady)], ["Damage to attackers", x.thorns && one(x.thorns)]],
      "Healing and timing": [["Energy shield returns", k.shield && `after ${one(4 * (1 - x.recharge))} s`], ["Health per second", x.regen && one(x.regen)], ["Health from sword damage", x.leech && pc(x.leech)], ["Health from spell damage", x.mend && pc(x.mend)], ["Health per kill", x.feast && one(x.feast)], ["Health per parry or counter", x.riposte && one(x.riposte)], ["Flask", pc(p.flaskHeal)], ["Time to parry", `${((Spell.DEFAULTS.parry + k.parry) / 60).toFixed(2)} s`], ["Counter damage", pc(k.counter)], ["Walking speed", pc(k.move)], ["Dash length", pc(k.dash)], ["Vines slow you less", x.vines && pc(x.vines)], ["Better items", x.find && "+" + pc(x.find)], ["Experience", x.xp && "+" + pc(x.xp)]],
    };
  }
  function paint() {
    const now = document.activeElement && document.activeElement.dataset, keep = now && (now.at ? `[data-at="${now.at}"]` : now.stat ? `[data-stat="${now.stat}"]` : now.tab ? `[data-tab="${now.tab}"]` : null);
    const n = W.sum(H), scroll = ["sums", "store", "pouch"].map((id) => $(id).scrollTop);
    $("sheet").classList.toggle("storing", atStore);
    $("sheet-title").textContent = atStore ? "Storage" : `Level ${H.level}`;
    $("statbox").hidden = atStore; $("storebox").hidden = !atStore;
    $("points").textContent = H.points ? `${H.points} ${H.points === 1 ? "point" : "points"} to spend` : "Every level gives three points.";
    $("stats").innerHTML = Object.entries(W.STATS).map(([id, S]) => `<li title="${S.note}"><span>${S.name} <b>${n[id]}</b></span><button data-stat="${id}" aria-label="Raise ${S.name}: ${S.note}" ${H.points ? "" : "disabled"}>+</button></li>`).join("");
    $("sums").innerHTML = Object.entries(numbers()).map(([name, rows]) => `<h3>${name}</h3><dl>${rows.filter((r) => r[1]).map(([t, v]) => `<dt>${t}</dt><dd>${v}</dd>`).join("")}</dl>`).join("");
    const gear = $("gear"); gear.innerHTML = "";
    for (const s in W.SLOTS) gear.append(cell("gear " + s, H.gear[s], W.SLOTS[s]));
    for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-pressed", b.dataset.tab === tab);
    $("tab-bag").hidden = tab !== "bag"; $("tab-runes").hidden = tab !== "runes";
    const full = (box) => box.filter(Boolean).length, fill = (id, box) => { const e = $(id); e.innerHTML = ""; box.forEach((it, i) => e.append(cell(`${id} ${i}`, it))); };
    fill("bag", H.bag); $("bagcount").textContent = `Bag ${full(H.bag)} / ${W.BAG}`;
    fill("pouch", H.pouch); $("pouchcount").textContent = `Rune pouch ${full(H.pouch)} / ${W.POUCH}`;
    if (atStore) { fill("store", H.store); $("storecount").textContent = `Storage ${full(H.store)} / ${W.STORE}`; }
    const r = $("slots"); r.innerHTML = "";
    const dev = Input.device(), keys = dev === "pad" ? ["A", "X", "Y", "B"] : [1, 2, 3, 4];
    r.append(document.createElement("i")); for (const k of keys) { const h = document.createElement("kbd"); h.textContent = k; r.append(h); }
    Spell.RUNES.forEach((R, i) => { const h = document.createElement("b"); h.textContent = R.name; r.append(h); H.runes[i].forEach((it, j) => { const c = cell(`rune ${i} ${j}`, it, it ? "" : "Empty"), t = document.createElement("small"); if (it) { t.textContent = Spell.runeName(...it.rune); c.append(t); } r.append(c); }); });
    $("howto").textContent = dev === "touch" ? "Tap something to see it, or drag it where you want it." : dev === "pad" ? "A selects, A again puts it on, or move to a button on the card. B goes back." : `Drag things where you want them. Double-click ${atStore ? "moves them between bag and storage" : "puts them on or takes them off"}.`;
    ["sums", "store", "pouch"].forEach((id, i) => { $(id).scrollTop = scroll[i]; });
    const f = keep && $("sheet").querySelector(keep);
    if (f && !f.disabled) f.focus({ preventScroll: true });
    tip();
  }

  // What the pointed at or picked thing does, beside it, with what you wear now for comparison.
  function tip() {
    const box = $("tip"), at = pick || hover, it = Spell.Host.screen === "sheet" && !held && itemAt(at);
    box.className = it ? "on" + (pick ? " held" : "") : "";
    box.innerHTML = "";
    if (!it) return;
    const add = (tag, text, cls, to) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; (to || box).append(e); return e; };
    const card = (q, to) => {
      add("b", W.itemName(q), `q${q.q}n`, to);
      add("p", q.rune ? `${W.QUALITY[q.q]} ${Spell.RUNES[q.rune[0]].name.toLowerCase()} rune` : `${W.QUALITY[q.q]} ${W.GEAR[q.base].name.toLowerCase()}, item level ${q.level}`, "dim", to);
      if (q.rune) add("p", Spell.BOOK[q.rune[0]][q.rune[1]][1], "", to);
      if (!q.rune && W.GEAR[q.base].note) add("p", W.GEAR[q.base].note, "", to);
      if (!q.rune) {
        for (const t of baseOf(q)) add("p", t, "base", to);
        const no = I.lacks(H, q), need = Object.entries(I.needsOf(q)).filter(([k, n]) => k !== "level" || n > 1);
        if (need.length) { const p = add("p", "Needs ", "dim", to); need.forEach(([k, n], i) => add("span", `${i ? ", " : ""}${k === "level" ? `level ${n}` : `${n} ${I.STAT[k]}`}`, no.includes(k) ? "lack" : "", p)); }
      }
      for (const t of modsOf(q)) add("p", t, "mod", to);
      if (!q.rune) for (const [t, have] of kinLines(q)) add("p", t, have ? "kin on" : "kin", to);
      if (!q.rune && q === on && !I.usable(H, q)) add("p", "Does nothing until you meet what it needs.", "lack", to);
    };
    const home = W.homeOf(H, it), worn = itemAt(home), on = at.startsWith("gear") ? it : worn;
    card(it);
    if (/^(bag|store|pouch)/.test(at) && on && (!it.rune || on.rune[1] === it.rune[1])) { const d = add("div", "", "now"); add("p", it.rune ? "In use now" : "Wearing now", "dim", d); card(on, d); }
    if (pick) {
      const row = add("div", "", "row"), act = (name, label, main) => { const b = add("button", label, main ? "main" : "", row); b.dataset.act = name; };
      const [where, i] = at.split(" ");
      if (where === "bag") { if (atStore) act("put", "Store", true); if (I.usable(H, it)) act("wear", "Put on", !atStore); act("drop", wipe ? "Sure? Gone for good" : "Throw away"); }
      if (it.rune) { row.classList.add("four"); // which of the four slots of its row
        add("p", where === "rune" ? "Swap with slot" : "Put in slot", "dim", row);
        H.runes[it.rune[0]].forEach((o, k) => { if (at !== `rune ${it.rune[0]} ${k}`) act(`slot ${k}`, `${(Input.device() === "pad" ? ["A", "X", "Y", "B"] : [1, 2, 3, 4])[k]}: ${o ? Spell.runeName(...o.rune) : "empty"}`, true); });
        if (where === "rune" && W.spare(H, at)) act("off", "Take out");
        if (where === "pouch") act("drop", wipe ? "Sure? Gone for good" : "Throw away");
      }
      if (where === "store") act("take", "Take", true);
      if (where === "gear" && i !== "weapon") act("off", "Take off", true);
    }
    const c = $("sheet").querySelector(`[data-at="${at}"]`).getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    let x = c.left - w - 10, y = c.top - 20;
    if (x < 8) x = c.right + 10;
    if (x + w > innerWidth - 8) { x = (innerWidth - w) / 2; y = c.bottom + 8 + h < innerHeight ? c.bottom + 8 : c.top - h - 8; } // a phone: above or below
    box.style.left = `${Math.max(8, x)}px`; box.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, y))}px`;
  }
  // The thing to do with what lies there: put on, take off, or carry between bag and storage.
  function main(at) { const w = at.split(" ")[0]; act(w === "bag" ? (atStore ? "put" : "wear") : w === "store" ? "take" : w === "pouch" ? "wear" : w === "rune" ? "off" : w === "gear" && at !== "gear weapon" ? "off" : "", at); }
  function act(name, at = pick) {
    if (!name || !itemAt(at)) return;
    if (name === "drop" && !wipe) { wipe = true; tip(); $("tip").querySelector('[data-act="drop"]').focus(); return; }
    const it = itemAt(at);
    if (name.startsWith("slot")) W.drag(a, at, `rune ${it.rune[0]} ${name[5]}`);
    else ({ wear: () => W.equip(a, at), put: () => W.stow(a, at, "store"), take: () => W.stow(a, at, "bag"), off: () => W.stow(a, at, it.rune ? "pouch" : "bag"), drop: () => W.discard(a, at) })[name]();
    wipe = false; pick = hover = null;
    paint();
    const f = $("sheet").querySelector(`[data-at="${at}"]`);
    if (f) f.focus({ preventScroll: true });
    save();
  }
  function click(b) {
    if (b.id === "closesheet") return close();
    if (b.id === "tidy") { W.tidy(a); pick = hover = null; paint(); return save(); }
    if (b.dataset.tab) { tab = b.dataset.tab; pick = hover = null; wipe = false; return paint(); }
    if (b.dataset.stat) { W.spend(a, b.dataset.stat); paint(); if (!document.activeElement || document.activeElement === document.body) $("closesheet").focus(); return save(); }
    if (b.dataset.act) return act(b.dataset.act);
    if (b.dataset.at) {
      wipe = false;
      if (pick === b.dataset.at && itemAt(pick)) return main(pick);
      pick = itemAt(b.dataset.at) ? b.dataset.at : null; paint();
    }
  }

  // ---- dragging ----
  let held = null, press = null, quiet = false; // press: a finger or button is down on a thing but hasn't moved yet
  const under = (e) => { const q = document.elementFromPoint(e.clientX, e.clientY); return q && q.closest("#sheet .cell, .trash"); }, bins = ["trash", "trash2"];
  function lift(e) {
    held = press.at; pick = hover = null; tip();
    const it = itemAt(held), g = picture(it); g.id = "ghost"; document.body.append(g);
    $("sheet").classList.add("dragging");
    for (const c of $("sheet").querySelectorAll(".cell")) { const to = c.dataset.at, o = itemAt(to); c.removeAttribute("aria-pressed"); c.classList.toggle("lifted", to === held); c.classList.toggle("fits", to !== held && W.fits(it, to) && (!to.startsWith("gear") || I.usable(H, it)) && (o ? W.fits(o, held) : W.spare(H, held, to))); }
    for (const t of bins) $(t).classList.toggle("can", /^(bag|store|pouch)/.test(held));
    move(e);
  }
  function move(e) { const g = $("ghost"); g.style.left = `${e.clientX}px`; g.style.top = `${e.clientY}px`; const u = under(e); for (const t of bins) $(t).classList.toggle("on", !!u && u.id === t); }
  function drop(e) {
    press = null;
    if (!held) return;
    const from = held, u = e && under(e);
    held = null;
    $("ghost").remove(); for (const t of bins) $(t).className = "trash"; $("sheet").classList.remove("dragging");
    if (u && bins.includes(u.id) && /^(bag|store|pouch)/.test(from)) W.discard(a, from); else if (u && u.dataset.at) W.drag(a, from, u.dataset.at);
    paint(); save();
  }
  function hands() {
    const box = $("sheet"), at = (e) => { const c = e.target.closest && e.target.closest(".cell"); return c && itemAt(c.dataset.at) ? c.dataset.at : null; };
    box.addEventListener("pointerdown", (e) => { quiet = false; if (!a || e.button) return; const from = at(e); if (from) press = { at: from, x: e.clientX, y: e.clientY, id: e.pointerId }; else if (pick && !e.target.closest("#tip")) { pick = null; tip(); } });
    addEventListener("pointermove", (e) => {
      if (press && e.pointerId === press.id && !held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7) lift(e);
      else if (held && press && e.pointerId === press.id) move(e);
    });
    addEventListener("pointerup", (e) => { if (press && e.pointerId === press.id) { quiet = !!held; drop(e); } });
    addEventListener("pointercancel", (e) => { if (press && e.pointerId === press.id) { drop(null); if (a && Spell.Host.screen === "sheet") paint(); } });
    box.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse" || held || !a) return; const to = at(e); if (to !== hover) { hover = to; if (!pick) tip(); } });
    box.addEventListener("focusin", (e) => { if (Input.device() !== "pad" && !byKeys) return; hover = at(e); if (!pick) tip(); });
    box.addEventListener("dragstart", (e) => e.preventDefault());
    box.addEventListener("contextmenu", (e) => { const from = at(e); if (from && a) { e.preventDefault(); if (Input.device() !== "touch") main(from); } });
    box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (quiet) { quiet = false; return; } if (b && a) click(b); });
  }

  // Controllers and arrow keys walk over the buttons: the nearest one in that direction.
  const panel = () => $(Spell.Host.screen === "map" ? "atlas" : "sheet"), shown = () => Spell.Host.screen === "sheet" || Spell.Host.screen === "map";
  let byKeys = false;
  function walk([x, y]) {
    const card = pick ? [...$("tip").querySelectorAll("button")] : []; // with something picked you choose what to do with it
    byKeys = true;
    setTimeout(() => { byKeys = false; }, 0);
    const all = card.length ? card : [...panel().querySelectorAll("button")].filter((b) => !b.disabled && b.offsetParent), now = document.activeElement;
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
    if (press.b && pick) { const c = $("sheet").querySelector(`[data-at="${pick}"]`); if (c) c.focus({ preventScroll: true }); pick = null; wipe = false; tip(); return true; }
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
    hands();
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
