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

    return function (s, i) {
      const me = s.players[i], foe = s.players[1 - i];
      // It cannot see into steam either: it keeps going for the last place it saw.
      if (s.freeze <= 0 && last && Spell.hidden(s, foe)) seen.push(last);
      else if (s.freeze <= 0) seen.push(last = { x: foe.x, y: foe.y, state: foe.state, t: foe.t, move: foe.move, id: foe.attackId, stun: foe.stun, runes: foe.runes.length });
      if (seen.length > L.delay + 1) seen.shift();
      const o = seen[0] || foe;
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
        const m = Spell.MOVES[me.move];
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
      if (me.state === "cast") return out;
      if (me.state === "rune") {
        // Give the rune up when the other comes into sword range.
        if (dist < 3.2 && o.state !== "stun" && rnd() < L.defend * 0.12) { go(-1, strafe * 0.6); out.dodge = true; }
        else go(-1, 0);
        return out;
      }
      if (me.state !== "free") return out;

      // Defend against an attack it has noticed.
      const om = o.state === "attack" && Spell.MOVES[o.move];
      if (om && o.id !== judged && dist < 3.8) {
        judged = o.id;
        const how = rnd(), lands = om.su - (o.t + L.delay); // frames until it can hit
        if (om.shape !== "counter" && lands > -2 && rnd() < L.defend) react = { how: how < 0.3 ? "parry" : how < 0.65 ? "counter" : "dash", n: Math.max(0, lands - 4) };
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
      if (left > 7 && takes && dist < 3.3) return attack(left > 24 ? "heavy" : "light", pick()), out;
      // Too far to punish yet, but there is time to run in.
      if (left > 14 && dist < 6 && takes) return go(1, 0), out;

      // Cast when there is room, or while the other cannot act.
      const safe = dist > (o.state === "rune" ? 5.5 : 6.8) || (o.state === "stun" && left > 25 && dist > 3.5);
      rest--;
      if (me.runes.length === 4) {
        if (dist > 3.4 || o.state === "stun" || (om && left > 25)) { out.cast = true; return out; }
      } else if (safe && rest <= 0) {
        rest = L.rest;
        if (rnd() < L.cast) {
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
        plan = k < 0.55 ? "close" : k < 0.85 ? "circle" : "back";
        if ((me.posture < 35 && k > 0.35) || (!pressing && k > 0.6)) plan = "back";
        planT = 25 + rnd() * 50;
        if (rnd() < 0.5) strafe = -strafe;
      }
      const edge = Math.sqrt(me.x * me.x + me.y * me.y);
      if (plan === "back" && edge > 9.5) plan = "circle";
      const want = plan === "close" ? 1.7 : plan === "circle" ? 3.3 : 7;
      const f = Math.max(-1, Math.min(1, (dist - want) * 1.5));
      go(f, strafe * (plan === "close" ? 0.25 : 0.8));

      if (--wait <= 0) {
        if (dist < 3.1) {
          wait = L.wait[0] + rnd() * (L.wait[1] - L.wait[0]);
          if (dist < 2.6 && rnd() < 0.15) return attack("light", "counter"), out;
          return attack(rnd() < 0.72 ? "light" : "heavy", pick()), out;
        }
        if (dist > 4 && dist < 7.5 && rnd() < (pressing ? 0.06 : 0.02)) { // dash in, then strike out of it
          go(1, 0); out.dodge = true; wait = 5;
        }
      }
      return out;
    };
  }
  Spell.makeBot = makeBot;
})(typeof window === "undefined" ? globalThis : window);
