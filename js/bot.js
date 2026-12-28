// The computer opponent. It only produces the same inputs a person could, and it sees
// the other fighter late (its reaction time), so it can be fooled.
(function (root) {
  const Spell = root.Spell;
  const LEVELS = {
    easy: { delay: 18, defend: 0.25, combo: 0.25, wait: [40, 85], punish: 0.35, cast: 0.45, rest: 45 },
    normal: { delay: 11, defend: 0.5, combo: 0.6, wait: [22, 55], punish: 0.7, cast: 0.75, rest: 18 },
    hard: { delay: 7, defend: 0.78, combo: 0.92, wait: [10, 32], punish: 0.95, cast: 0.95, rest: 4 },
  };

  function makeBot(level, seed) {
    const L = LEVELS[level] || LEVELS.normal;
    let r = (seed || 1) >>> 0;
    const rnd = () => { // small seeded random, so a fight can be replayed
      r = (r + 0x6d2b79f5) >>> 0;
      let t = Math.imul(r ^ (r >>> 15), 1 | r);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const seen = [];
    let wait = 30, plan = "close", planT = 0, strafe = 1, hold = null, judged = -1, react = null, comboed = -1, opening = "", takes = false, saw = 0, away = 0, rest = 0, last = null;

    // Walk around what is in the way, and keep off fire that is about to come.
    function steer(s, me, out) {
      const A = Spell.ARENAS[s.arena], l = Math.sqrt(out.mx * out.mx + out.my * out.my);
      const avoid = [];
      for (const w of A.solids) avoid.push([Math.max(w[0], Math.min(w[1], me.x)), w[2], w[3] + 0.5, (w[0] + w[1]) / 2]);
      for (const q of A.pits) avoid.push([q[0], q[1], q[2] + 0.4, q[0]]);
      for (const v of A.vents) {
        const heat = Spell.ventState(s, v), dx = me.x - v[0], dy = me.y - v[1], d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (heat < 0.35 - L.defend * 0.3 || heat === 0) continue;
        if (d < v[2] + 0.7) { out.mx = d > 0.1 ? dx / d : 1; out.my = d > 0.1 ? dy / d : 0; return; }
        avoid.push([v[0], v[1], v[2] + 0.5, v[0]]);
      }
      if (l < 0.1) return;
      for (const [x, y, r, mid] of avoid) {
        const dx = x - me.x, dy = y - me.y, d = Math.sqrt(dx * dx + dy * dy) || 1, nx = dx / d, ny = dy / d, into = out.mx * nx + out.my * ny;
        if (d > r + 1.1 || into <= 0.05) continue;
        let side = out.mx * -ny + out.my * nx;
        if (Math.abs(side) < 0.3) side = Math.abs(me.x - mid) > 0.2 ? (me.x > mid ? 1 : -1) * (-ny) : strafe; // head on: past the nearer end
        side = side < 0 ? -1 : 1;
        out.mx = -ny * side * l; out.my = nx * side * l;
      }
      // Where you can fall, don't linger at the edge.
      const e = Math.sqrt(me.x * me.x + me.y * me.y);
      if (A.drop && e > 8.8) { const o = (out.mx * me.x + out.my * me.y) / e; if (o > -0.4) { out.mx -= (me.x / e) * (o + 0.5); out.my -= (me.y / e) * (o + 0.5); } }
      const n = Math.sqrt(out.mx * out.mx + out.my * out.my);
      if (n > 1) { out.mx /= n; out.my /= n; }
    }

    return function (s, i) {
      const out = decide(s, i), me = s.players[i];
      if (s.phase === "fight" && !hold && !out.light && !out.heavy && (me.state === "free" || me.state === "rune")) steer(s, me, out);
      return out;
    };

    function decide(s, i) {
      const me = s.players[i], foe = s.players[1 - i];
      // It cannot see into steam either: it keeps going for the last place it saw.
      if (s.freeze <= 0 && last && Spell.hidden(s, foe)) seen.push(last);
      else if (s.freeze <= 0) seen.push(last = { x: foe.x, y: foe.y, state: foe.state, t: foe.t, move: foe.move, kit: foe.kit, id: foe.attackId, stun: foe.stun, runes: foe.runes.length });
      if (seen.length > L.delay + 1) seen.shift();
      const o = seen[0] || foe, magic = me.kit.spell / me.kit.rune; // more than 1: better off at a distance, casting
      const out = Object.assign({}, Spell.NO_INPUT);
      let dx = o.x - me.x, dy = o.y - me.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      dx /= dist; dy /= dist;
      out.ax = dx; out.ay = dy;
      if (s.phase !== "fight" || s.freeze > 0) return out;

      const go = (f, side) => {
        const x = dx * f - dy * side, y = dy * f + dx * side, l = Math.sqrt(x * x + y * y);
        out.mx = l > 1 ? x / l : x; out.my = l > 1 ? y / l : y;
      };
      const DIRS = { stab: [1, 0], swing: [0, 0], left: [0, -1], right: [0, 1], counter: [-1, 0] };
      const attack = (btn, dir) => { out[btn] = true; hold = { d: DIRS[dir], n: 9 }; go(...hold.d); };
      // Stab from afar; up close, follow the way the other is moving, or mix it up.
      const pick = () => {
        if (dist > 2) return "stab";
        const was = seen[Math.max(0, seen.length - 9)], drift = (o.x - was.x) * dy - (o.y - was.y) * dx, k = rnd();
        if (Math.abs(drift) > 0.3 && k < 0.7) return drift > 0 ? "right" : "left";
        return k < 0.3 ? "swing" : k < 0.55 ? "left" : k < 0.8 ? "right" : "stab";
      };

      // Keep the stick where the chosen move needs it until the move comes out.
      if (hold) {
        go(...hold.d);
        if (--hold.n <= 0 || me.state === "stun") hold = null;
        return out;
      }

      if (me.state === "attack") {
        const m = Spell.moveOf(me);
        if (me.landed >= 0 && !m.heavy && comboed !== me.attackId) {
          comboed = me.attackId;
          if (rnd() < L.combo) return attack(foe.combo < 2 && rnd() < 0.4 ? "light" : "heavy", pick()), out;
        }
        // Missed, and the other is winding up: get out of the after-lag.
        if (Spell.stage(me) === "lag" && me.t >= Spell.escapeFrame(s, me) && me.landed < 0 && o.state === "attack" && o.id !== judged && dist < 3.4) {
          judged = o.id;
          if (rnd() < L.defend) { go(-0.6, strafe); out.dodge = true; }
        }
        return out;
      }

      // Step out of the way of a spell that is about to arrive.
      for (const q of s.spells) {
        if (q.who === i || q.cast === saw || q.t < L.delay) continue;
        const qx = me.x - q.x, qy = me.y - q.y, qd = Math.sqrt(qx * qx + qy * qy);
        if (qd > (q.shape === 1 ? 3.4 : 2.4) || qx * q.hx + qy * q.hy < 0) continue;
        saw = q.cast;
        if (rnd() < L.defend && (me.state === "free" || me.state === "rune")) {
          const side = qx * -q.hy + qy * q.hx > 0 ? 1 : -1;
          if (q.shape === 4) { out.mx = -q.hx; out.my = -q.hy; } // too wide to step around: dash through it
          else { out.mx = -q.hy * side; out.my = q.hx * side; }
          out.dodge = true;
          return out;
        }
      }
      if (me.state === "cast" || me.state === "fall") return out;
      if (me.state === "rune") {
        // Give the rune up when the other comes into sword range.
        if (dist < 3.2 && o.state !== "stun" && rnd() < L.defend * 0.12) { go(-1, strafe * 0.6); out.dodge = true; }
        else go(-1, 0);
        return out;
      }
      if (me.state !== "free") return out;

      // Defend against an attack it has noticed.
      const om = o.state === "attack" && Spell.moveOf(o);
      const blocked = Spell.ARENAS[s.arena].solids.length > 0 && Spell.shielded(s, me, o);
      if (om && o.id !== judged && dist < 3.8 && !blocked) {
        judged = o.id;
        const how = rnd(), lands = om.su - (o.t + L.delay); // frames until it can hit
        if (om.shape !== "counter" && lands > -2 && rnd() < L.defend) react = { how: how < 0.3 ? "parry" : how < (me.kit.counter > 1 ? 0.85 : 0.65) ? "counter" : "dash", n: Math.max(0, lands - 4) };
      }
      if (react) {
        if (react.n-- <= 0) {
          if (react.how === "counter") {
            react = null;
            return attack(rnd() < 0.5 ? "light" : "heavy", "counter"), out;
          }
          if (react.how === "dash") go(-0.4, strafe);
          out.dodge = true;
          react = null;
        } else go(0, 0);
        return out;
      }

      // Punish after-lag and stun.
      const left = om ? om.su + om.ac + Spell.recovery(s, om) - o.t - L.delay : o.state === "stun" ? o.stun - o.t - L.delay : 0;
      const now = o.state + o.id; // one decision per opening, so a weaker bot really misses some
      if (left > 7 && now !== opening) { opening = now; takes = rnd() < L.punish; }
      if (left > 7 && takes && dist < 3.3 && !blocked) return attack(left > 24 ? "heavy" : "light", pick()), out;
      // Too far to punish yet, but there is time to run in.
      if (left > 14 && dist < 6 && takes) return go(1, 0), out;

      // Cast when there is room, or while the other cannot act.
      const safe = dist > (o.state === "rune" ? 5.5 : 6.8) || (o.state === "stun" && left > 25 && dist > 3.5);
      rest--;
      if (me.runes.length === 4) {
        if (dist > 3.4 || o.state === "stun" || (om && left > 25)) { out.cast = true; return out; }
      } else if (safe && rest <= 0) {
        rest = L.rest;
        if (rnd() < L.cast * Math.min(1.2, magic)) {
          const slot = me.runes.length;
          out.rune = slot === 0 && rnd() < 0.35 ? 2 : 1 + Math.floor(rnd() * 4);
          if (slot === 3 && rnd() < L.cast * 0.7) { // answer what is already on the floor
            const on = (el) => s.marks.filter((m) => m.el === el).length > 3;
            out.rune = on(1) ? 4 : on(3) ? (rnd() < 0.5 ? 2 : 4) : on(2) ? 3 : out.rune;
          }
          return out;
        }
      }
      // Cut through a barrier that is in the way.
      if (plan === "close" && s.marks.some((m) => {
        const bx = m.x - me.x, by = m.y - me.y;
        return m.el === 7 && bx * dx + by * dy > 0 && bx * bx + by * by < 2.2;
      })) return attack("heavy", "swing"), out;
      // Get off burning or static floor.
      if (Spell.standsIn(s, me, 2, 4, 5)) away = 14;
      if (away > 0) { away--; go(dist > 2.5 ? 1 : -1, strafe); return out; }

      // Someone casting must be pressed, or room is made for its own runes.
      const pressing = o.state === "rune" || o.state === "cast" || o.runes > me.runes.length;
      if (pressing && planT > 0 && plan !== "close" && rnd() < L.punish * 0.1) { plan = "close"; planT = 50; }

      if (--planT <= 0) {
        const k = rnd();
        plan = k < (magic > 1.2 ? 0.4 : magic < 0.9 ? 0.65 : 0.55) ? "close" : k < 0.85 ? "circle" : "back";
        if ((me.posture < 35 && k > 0.35) || (!pressing && k > 0.6)) plan = "back";
        planT = 25 + rnd() * 50;
        if (rnd() < 0.5) strafe = -strafe;
      }
      const edge = Math.sqrt(me.x * me.x + me.y * me.y);
      if (plan === "back" && edge > (Spell.ARENAS[s.arena].drop ? 7.5 : 9.5)) plan = "circle";
      const want = plan === "close" ? 1.7 : plan === "circle" ? 3.3 : 7;
      const f = Math.max(-1, Math.min(1, (dist - want) * 1.5));
      go(f, strafe * (plan === "close" ? 0.25 : 0.8));

      if (--wait <= 0) {
        if (dist < 3.1 && !blocked) {
          wait = L.wait[0] + rnd() * (L.wait[1] - L.wait[0]);
          if (dist < 2.6 && rnd() < 0.15) return attack("light", "counter"), out;
          return attack(rnd() < (Spell.ARENAS[s.arena].drop && Math.sqrt(o.x * o.x + o.y * o.y) > 8 ? 0.45 : 0.72) ? "light" : "heavy", pick()), out;
        }
        if (dist > 4 && dist < 7.5 && rnd() < (pressing ? 0.06 : 0.02)) { // dash in, then strike out of it
          go(1, 0); out.dodge = true; wait = 5;
        }
      }
      return out;
    }
  }
  Spell.makeBot = makeBot;
})(typeof window === "undefined" ? globalThis : window);
