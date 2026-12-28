// Fighters, second look: heads and bodies are drawn by hand as small grids, arms and legs are
// posed limbs, so every blow and step changes the silhouette. Outlines are a dark shade of
// whatever they surround, and light falls from the top left.
(function () {
  const Spell = window.Spell, { Pix, sprite } = Spell.Pixels;

  // Five shades each, dark to light, leaning blue in the shade and yellow in the light.
  const RAMP = {
    orc: ["#2c4a2f", "#41693a", "#5e8a40", "#82a94b", "#abc95f"],
    skin: ["#8a4a3c", "#b86e4c", "#dc9a68", "#f2bf8a", "#ffdfb0"],
    hair: ["#40231f", "#64372a", "#8c5234", "#b57442", "#d99a58"],
    bone: ["#6f6660", "#a0937e", "#cbbf9f", "#e8dfc0", "#fffbe8"],
    teal: ["#183b4c", "#23576a", "#2f7b88", "#4ba3a2", "#83cbb8"],
    red: ["#5c1a30", "#8c2638", "#bf3a40", "#e2604c", "#f79870"],
    hide: ["#3a2425", "#5a3a30", "#7e5438", "#a57646", "#cc9f60"],
    fur: ["#3b2c33", "#5a4543", "#7f6552", "#a88b68", "#d1b688"],
    iron: ["#33394f", "#525c74", "#7f8ba0", "#b4bfc8", "#edf2ee"],
    rust: ["#4a2c2c", "#74473a", "#a06c4c", "#c69a6c", "#ead0a0"],
    rag: ["#33264a", "#4b3866", "#6a5284", "#8f76a4", "#b9a3c4"],
  };
  const dark = {};
  function edge(c) { // the outline that belongs to a colour
    if (!dark[c]) { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), m = Math.min(1, 150 / (v[0] + v[1] + v[2])) * 0.72; dark[c] = "#" + [v[0] * m + 4, v[1] * m + 3, v[2] * m + 12].map((n) => Math.round(Math.min(255, n)).toString(16).padStart(2, "0")).join(""); }
    return dark[c];
  }

  // ---- layers: every part is painted by itself, outlined, and laid over the ones before ----
  class Layer {
    constructor() { this.m = new Map(); }
    set(x, y, c) { this.m.set((Math.round(y) + 64) * 128 + Math.round(x) + 64, c); }
    get(x, y) { return this.m.get((y + 64) * 128 + x + 64); }
    onto(p, bare) {
      if (!bare) for (const [k, c] of this.m) { const x = (k % 128) - 64, y = Math.floor(k / 128) - 64; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.get(x + a, y + b)) p.set(x + a, y + b, edge(c)); }
      for (const [k, c] of this.m) p.set((k % 128) - 64, Math.floor(k / 128) - 64, c);
    }
  }
  const pick = (R, v) => R[Math.max(0, Math.min(4, Math.floor(v)))];
  // A grid of letters. keys: letter -> [ramp, shift] to be shaded as one round form, or a plain colour.
  // half: only the left half is written out, the right is its mirror image.
  function grid(L, rows, keys, cx, cy, o) {
    o = o || {};
    const full = o.half ? rows.map((r) => r + [...r].reverse().join("")) : rows, w = Math.max(...full.map((r) => r.length)), h = full.length;
    full.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch === "." || ch === " ") return;
      const x = (o.flip ? w - 1 - i : i) - (w - 1) / 2, y = j - (h - 1) / 2, k = keys[ch];
      if (!k) throw Error("no colour for " + ch);
      const u = x / (w / 2), v = y / (h / 2), z = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u * 0.8 + v * v * 0.8)));
      L.set(Math.floor(cx + x + 0.5), Math.floor(cy + y + 0.5), typeof k === "string" ? k : pick(RAMP[k[0]], 1.15 - u * 1.15 - v * 1.35 + z * 1.6 + (k[1] || 0)));
    }));
  }
  // A limb through points [x, y, thickness], lit from the top left.
  function limb(L, pts, ramp, shift) {
    const R = RAMP[ramp];
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0, w0] = pts[k - 1], [x1, y1, w1] = pts[k], dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, m = Math.max(w0, w1);
      for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.max(y0, y1) + m; y++) for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.max(x0, x1) + m; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)), r = (w0 + (w1 - w0) * t) / 2, u = x - x0 - dx * t, v = y - y0 - dy * t;
        if (u * u + v * v > r * r + 0.2) continue;
        L.set(x, y, pick(R, 2.3 - ((u * 0.9 + v * 1.2) / r) * 1.3 + (shift || 0)));
      }
    }
  }

  // ---- heads: front and back are half grids, the side looks right ----
  const HEADS = {
    adventurer: {
      keys: { h: ["hair"], H: ["hair", 1.2], g: ["hair", -1], s: ["skin", 0.5], S: ["skin", 1.4], z: ["skin", -1], w: "#fffaf0", k: "#2c2036", p: "#ee9a76", m: "#a4503f", b: "#8c5234" },
      front: [
        "......hhhh", "....hhhHHH", "...hhHHHHh", "..hhHHhhhh", ".hhhhhhhhh", ".hhhhhhhhg", ".hhhhghhsg", ".hhhgsghss", ".hhgsssgss", "..gssbbsss", "..zsswkzss", ".szsswkzsS", ".szsppsssS", "...ssssssz", "....sssssm", ".....sssss"],
      side: [
        "......hhhhhhh.....", "...hhhhhHHHhhhh...", "..hhhhHHHHHhhhhh..", ".hhhhHHhhhhhhhhhh.", ".hhhhhhhhhhhhhhhhh", "hhhhhhhhhhhhhgghhh", "hhhhhhhhhhhhgssghh", "hhhhhhhhhhggsssss.", "hhhhhhgszghssbbbs.", ".hhhhhgsszhssswks.", ".hhhhhhgzsssswkssS", "..hhhhhgssspsssssS", "..hhhhg.sssssssss.", "...hh...ssssssmm..", ".........ssssssz.."],
      back: ["......hhhh", "....hhhHHH", "...hhHHHHH", "..hhHHHhhh", ".hhhHhhhhh", ".hhhhhhhhh", ".hhhhhhhhg", ".hhhhhhghh", ".hhhghhhhh", ".hhhhhhhhg", "..hhhhghhh", ".shhhhhhhh", "..hghhghhh", "...hghhghh", "....g.hg.h"],
    },
    orc: {
      keys: { s: ["orc", 0.3], S: ["orc", 1.3], z: ["orc", -1.2], e: ["orc", -0.3], E: ["orc", 0.9], y: "#ffe26a", k: "#25182a", m: "#4c2530", t: "#fff6dc", T: "#d9c49a", r: "#c4453c", R: "#e8785a", o: "#e8b84a" },
      front: [
        "........ssss", ".....sssSSSS", "....sssSSSSS", "....rrsssSSS", "e...srrrssss", "ee..ssrrrsss", "Eee.szzzzzss", ".Eeezzzzzzzz", ".eEeszkkyzsS", "..eessskksSS", "..oesssssSSS", "....sssssSzk", "....stssssss", "....stTmmmmm", "....sstmkkkk", ".....sssSSSS", "......ssssss"],
      side: [
        "......ssssssss......", "....sssSSSSsssss....", "...ssSSSSSssssssr...", "..sssSSSssssssrrrs..", "..ssssssssssrrrrss..", "e.sssssssssrrrsszzz.", "eesssssssssszzzzzzz.", ".eeEEEsssssssszkyzs.", ".seeEEEssssssssskkss", "..seeeEsssssssssssSS", "..sseeosssssssssSSSk", "..sssssssssssssssSSs", "...sssssssssstsssss.", "...sssssssssstTmmmmm", "....sssssssssstmkkk.", ".....sssssssssSSSSS.", ".......ssssssssss..."],
      back: [
        "........ssss", ".....sssSSSS", "....sssSSSSS", "....ssSSSSSS", "e...sssSSSss", "ee..ssssssss", "Eee.ssssssss", ".Eeessssssss", ".eEessssssss", "..eessssssss", "..oesszsssss", "....sszzssss", "....ssszzzzz", "....ssssssss", ".....szsssss", "......zzzzzz"],
    },
    skeleton: {
      keys: { b: ["bone", 0.2], B: ["bone", 1.2], z: ["bone", -1.3], k: "#2b1c30", g: "#ff8a4c", G: "#ffe08a", t: "#f4ecd2", c: "#8c7f70" },
      front: [
        ".....bbbb", "...bbBBBB", "..bbBBBBB", ".bbBBBBbb", ".bbbBbbbb", ".bbbbbbbb", ".bzkkkzbb", ".bkkkkkbB", ".bkkgGkbB", ".bzkkkkbb", "..bzkkbzk", "...bbbbzk", "...zbbbbb", "....tktkt", "....tctct", ".....bbbb"],
      side: [
        ".....bbbbbbb.....", "...bbbBBBBbbbb...", "..bbBBBBBBbbbbb..", ".bbBBBBBbbbbbbbb.", ".bbbBBbbbbbbbbbb.", "bbbbbbbbbbbzzzbb.", "bbbbbbbbbbzkkkkb.", "bbbbbbbbbbkkkgGk.", ".bbbbbzbbbkkkkkb.", ".zbbbzzbbbbkkkbkb", "..zbbbzbbbbbbbbkk", "...zzbbzzbbbbbbb.", "......zbbbktktkt.", ".......bzbtctctc.", ".......zbbbbbbb.."],
      back: [".....bbbb", "...bbBBBB", "..bbBBBBB", ".bbBBBBBb", ".bbBBBbbb", ".bbbBbbbz", ".bbbbbbbz", ".bbbbbbzb", ".bbbbbbbb", ".zbbbbbbb", "..zbbbbbb", "...zzbbbb", "....zzbbb", ".....zzzz"],
    },
  };

  // ---- bodies ----
  const BODIES = {
    adventurer: {
      keys: { t: ["teal"], T: ["teal", 1.1], d: ["teal", -1.1], r: ["red", 0.6], R: ["red", 1.6], q: ["red", -0.8], l: ["hide", -0.2], o: "#ffd772", w: "#f6e7c4" },
      front: ["..qrrrrr", ".rrRRRrr", ".qrrrrqr", ".tTqqrrr", ".tTTttqq", "..tTtttd", "..ttttdd", "..llllll", "..lllllo", ".dttttdt", ".ttTttdt", ".dtttt.t"],
      side: ["..rrrrrrr..", ".rRRRrrrrr.", ".qrrrrrrrq.", "..tTTttqq..", ".ttTTttttt.", ".ttTttttdd.", "..tttttdd..", "..lllllll..", "..llllllo..", ".tttTttttt.", ".dtttttttd.", ".dt.tttd.d."],
      back: ["..qrrrrr", ".rrRRRRR", ".qrrrrrr", ".tTqrrqq", ".tTTqqtt", "..tTtttt", "..tttttd", "..llllll", "..llllll", ".dttttdt", ".ttTttdt", ".dtttt.t"],
      hang: ["red", -0.2],
    },
    orc: {
      keys: { s: ["orc", 0.2], S: ["orc", 1.1], z: ["orc", -1.1], f: ["fur"], F: ["fur", 1.2], d: ["fur", -1.2], l: ["hide", -0.4], h: ["hide", 0.6], i: ["iron", 0.5], c: ["red", 0], q: ["red", -1.1] },
      front: ["..fFfFfdff", "fFFfFfFfdf", "fFfdfFfdfd", ".sdsfdfdsd", ".sSSSSshsz", ".sSSSshhsz", ".szzzhhszz", "..sSShsssz", "..sssssssd", "..lllllllh", "..llllllhi", "...hhdcccc", "...hd.cccq", "......qccq"],
      side: ["..ffFfFfff..", ".fFFFfFffdf.", ".fFfdfFfdfd.", "..dsfdfdsd..", ".sSSSSssssss", ".sSSSssssssz", ".ssssssszzz.", ".sSSSsssssz.", "..ssssssszz.", "..lllllllll.", "..llllllhhl.", "...hhhcccc..", "...hd.ccqc..", "......cq.q.."],
      back: ["..fFfFfFff", "fFFfFFfFFf", "fFfFfFffFf", "ffdfFfdfFf", ".sdfdffdfd", ".sSSdSdsdz", ".sSSSSSssz", "..sSSSsssz", "..ssssssss", "..llllllll", "..llllllll", "...hhhhhhh", "...hhhhdhh", "....d.hhd."],
    },
    skeleton: {
      keys: { b: ["bone", 0.4], B: ["bone", 1.2], z: ["bone", -1.2], k: "#3a2a3c", p: ["rag", 0.2], P: ["rag", 1.1], q: ["rag", -1], l: ["hide", 0] },
      front: [".bbBbbbb", "bBkkbbkb", "bkbBBbkB", ".kkkkkkb", ".kbBBbkB", ".zkkkkkb", "..kbbbkB", "...kkkkb", "...lllll", "..pPPppq", "..pPpppq", "..qp.ppq", ".....q.p"],
      side: ["..bbBbbb...", ".bBkkkkbb..", ".bkbBBbbkb.", ".bkkkkkkkb.", ".bkbBBbbbk.", ".zkkkkkkkz.", ".bbkbbbbk..", "..bkkkkk...", "..llllllll.", "..pPPppppq.", "..pPppppqq.", "..qp.ppp.q.", ".....q.q..."],
      back: [".bbBbbbb", "bBkbBbkb", "bbkbbkkB", ".kkkkkkb", ".kbBBbkB", ".zkkkkkb", "..kbbbkB", "...kkkkb", "...lllll", "..pPPppp", "..pPpppq", "..qpppqp", "....q.pq"],
    },
  };
  const BUILD = { // where everything sits, in pixels up from the feet, and how thick the limbs are
    adventurer: { head: -26, body: -12.5, hip: -7, hips: 2.6, shoulder: -16, reach: 6.6, arm: ["teal", 4.4, 3.8], hand: ["skin", 4], leg: ["hide", 4, 4], shoe: ["hide", -1.1] },
    orc: { head: -28, body: -13, hip: -7, hips: 4, shoulder: -17, reach: 9.6, arm: ["orc", 6.6, 5.4], hand: ["orc", 6], leg: ["orc", 5.6, 4.6], shoe: ["hide", -0.4], cuff: "hide" },
    skeleton: { head: -25.5, body: -12.5, hip: -6.5, hips: 3, shoulder: -16, reach: 7.4, arm: ["bone", 2.6, 2.2], hand: ["bone", 3.2], leg: ["bone", 2.6, 2.4], shoe: ["bone", -0.6] },
  };

  // ---- weapons: u along the blade from the hand, v across it ----
  const WEAPONS = {
    sword: (u, v) => (u > 3 && u < 20 && Math.abs(v) <= (u > 17 ? (20.5 - u) * 0.5 : 1.6) ? RAMP.iron[v < -0.4 ? 4 : v < 0.6 ? 3 : 2] : u >= 1.6 && u <= 3.2 && Math.abs(v) < 3.8 ? (v < 0 ? "#ffd772" : "#c98a3c") : u > -4 && u < 2 && Math.abs(v) < 1.1 ? RAMP.hide[2] : null),
    axe: (u, v) => { const b = v + 2; if (b < 0.6 && b > -7 && Math.abs(u - 15) < 2.2 - b * 0.55) return b < -5.4 ? RAMP.iron[4] : (u + b) % 5 < 1.2 ? RAMP.iron[1] : RAMP.iron[u < 15 ? 3 : 2]; if (v > 0.8 && v < 3.6 && Math.abs(u - 15) < 3.4 - v * 0.7) return RAMP.iron[1]; return u > -5 && u < 18.5 && Math.abs(v) < 1.3 ? RAMP.hide[v < 0 ? 3 : 2] : null; },
    falchion: (u, v) => { const c = v + ((u - 3) * (u - 3)) / 60, w = u > 14 ? Math.max(0.4, (19.5 - u) * 0.5) : 1.3 + u * 0.07; if (u > 3 && u < 19.5 && Math.abs(c) <= w) return (Math.floor(u) * 7) % 11 === 0 && c > 0 ? null : RAMP.rust[c < -0.6 ? 4 : c < 0.6 ? 3 : 2]; return u >= 1.6 && u <= 3.2 && Math.abs(v) < 2.6 ? RAMP.rust[1] : u > -3 && u < 2 && Math.abs(v) < 1.1 ? RAMP.hide[1] : null; },
  };
  function weapon(L, kind, x, y, ang, flip) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let j = -24; j <= 24; j++) for (let i = -24; i <= 24; i++) { const col = WEAPONS[kind](i * c + j * s, (-i * s + j * c) * (flip ? -1 : 1)); if (col) L.set(x + i, y + j, col); }
  }

  // pose: view front|side|back, flip (side looks left), weapon, hand [x, y] from the shoulder line and
  // ang of the weapon, other [x, y] for the free hand, feet [[x, lift], [x, lift]], lean [x, y], drop, edgeUp.
  function figure(p, who, o) {
    const B = BUILD[who], H = HEADS[who], T = BODIES[who], side = o.view === "side", f = o.flip ? -1 : 1, back = o.view === "back";
    const lx = (o.lean ? o.lean[0] : 0), ly = (o.lean ? o.lean[1] : 0), drop = o.drop || 0, sy = B.shoulder + drop + ly * 0.5;
    const layer = (draw) => { const L = new Layer(); draw(L); L.onto(p); };
    const leg = (n) => layer((L) => {
      const [fx, up, fy] = (o.feet || [[-B.hips, 0], [B.hips, 0]])[n], hx = side ? (n ? 1 : -1) : (n ? B.hips : -B.hips) * 0.9, y = -up + (fy || 0);
      limb(L, [[hx + lx * 0.3, B.hip + drop, B.leg[1]], [(hx + fx) / 2 + (side ? f * 1.2 : 0), (B.hip + drop + y) / 2 - 0.5, B.leg[1]], [fx, y - 1.5, B.leg[2]]], B.leg[0], side && !n ? -0.9 : 0);
      limb(L, [[fx - (side ? f * 0.6 : 0), y - 0.8, 3.4], [fx + (side ? f * 2.2 : n ? 0.8 : -0.8), y - 0.4, 3.2]], B.shoe[0], B.shoe[1]);
    });
    // m: 1 the weapon arm, -1 the free one
    const arm = (m, far) => {
      const at = m > 0 ? o.hand : o.other || [side ? -3 : -B.reach - 2, 9], sx = lx + (side ? (far ? f * 2.5 : -f * 1.5) : m * (back ? -1 : 1) * B.reach * (o.swap ? -1 : 1)), hx = lx + at[0], hy = sy + at[1];
      const dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 1, bend = Math.max(0, 11 - d) * 0.5 + 1, e = o.elbow && m > 0 ? o.elbow : (side ? -f : Math.sign(sx - lx) || 1), ex = (sx + hx) / 2 + (Math.abs(dy) / d) * bend * e, ey = (sy + hy) / 2 + (Math.abs(dx) / d) * bend * 0.6;
      if (m > 0 && o.weapon) layer((L) => weapon(L, o.weapon, hx, hy, o.ang, o.edgeUp));
      layer((L) => {
        limb(L, [[sx, sy, B.arm[1]], [ex, ey, (B.arm[1] + B.arm[2]) / 2], [hx, hy, B.arm[2]]], B.arm[0], far ? -0.8 : 0.2);
        if (B.cuff) limb(L, [[ex + (hx - ex) * 0.35, ey + (hy - ey) * 0.35, B.arm[2] + 0.6], [ex + (hx - ex) * 0.7, ey + (hy - ey) * 0.7, B.arm[2] + 0.6]], B.cuff, 0);
        limb(L, [[hx, hy, B.hand[1]], [hx + 0.1, hy, B.hand[1]]], B.hand[0], 0.5);
      });
    };
    const body = () => layer((L) => grid(L, T[o.view], T.keys, lx * 0.6, B.body + drop + ly * 0.3, { half: !side, flip: side && o.flip }));
    const head = () => layer((L) => grid(L, H[o.view], H.keys, lx * 1.3 + (side ? f * 1.5 : 0) + (o.nod ? o.nod[0] : 0), B.head + drop + ly + (o.nod ? o.nod[1] : 0), { half: !side, flip: side && o.flip }));
    if (o.scarf) layer((L) => limb(L, o.scarf.map(([x, y, w]) => [lx + x, sy + y, w]), "red", 0.3));
    if (side) { arm(-1, true); leg(0); leg(1); body(); head(); arm(1); }
    else if (back) { arm(1); arm(-1); leg(0); leg(1); body(); head(); }
    else { leg(0); leg(1); arm(-1); body(); head(); arm(1); }
  }

  // The sweep of a blade: thick in the middle, with a tail that falls apart into pixels.
  // From angle a0 to a1 (the blade is at a1), r = radius, w = greatest thickness.
  function sweep(p, r, a0, a1, w) {
    const span = a1 - a0, s = Math.sign(span);
    p.each((x, y) => {
      let a = Math.atan2(y, x) - a0; while (a * s < 0) a += s * Math.PI * 2; while (a * s > Math.PI * 2) a -= s * Math.PI * 2;
      const k = a / span, d = r - Math.hypot(x, y);
      if (k > 1 || k < 0) return null;
      const t = w * Math.pow(Math.sin(Math.PI * Math.pow(k, 1.25)), 0.8), step = Math.floor(k * r * Math.abs(span) / 2.6);
      if (k < 0.26 && step % 2 && d < 2) return null;
      if (d >= 0 && d < Math.max(k < 0.94 ? 1.2 : 0, t)) return d > t * 0.62 && t > 3 ? "#c9d6ee" : "#ffffff";
      const e = d - t - 3.2; // a thinner echo inside
      if (k > 0.12 && k < 0.8 && e >= 0 && e < 1.1 && (k > 0.5 || step % 2)) return "#eef3fb";
      return null;
    });
  }

  Spell.Figures = { RAMP, figure, sweep, edge, Layer, limb };
})();
