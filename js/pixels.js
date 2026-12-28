// A small pixel art kit: sprites are painted pixel by pixel into a buffer, once, and then reused.
(function () {
  const Spell = window.Spell;
  const PPU = 16; // art pixels in one unit of the arena

  // Everything is painted through here, so this one place sets how muted the picture is. Spells, blows
  // and items keep more of their colour, so they stand out against the land.
  const MUTED = { land: [0.62, 0.86], magic: [0.88, 1] }; // [colour kept, lightness kept]
  const VIVID = /^(bo|sg|bl|sl|wn|fire|ri|sp|gl|po)\d|^(ir|ig|pf|star)/;
  const parsed = { land: {}, magic: {} };
  let tone = "land";
  function rgb(c, how) { // "#rrggbb" to numbers, muted and remembered
    const k = how || tone, box = parsed[k];
    if (box[c]) return box[c];
    const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), grey = v[0] * 0.33 + v[1] * 0.52 + v[2] * 0.15, [keep, light] = MUTED[k];
    // a little warmth goes into the grey, for an earthy look
    return (box[c] = v.map((x, i) => Math.max(0, Math.min(255, Math.round((grey * [1.03, 1, 0.94][i] * (1 - keep) + x * keep) * light)))));
  }
  const muted = (c) => "#" + rgb(c, "land").map((x) => x.toString(16).padStart(2, "0")).join("");
  const probe = document.createElement("canvas").getContext("2d");

  // w by h pixels; (ox, oy) is the pixel that stands on the spot where the sprite is drawn.
  class Pix {
    constructor(w, h, ox, oy) {
      this.w = w; this.h = h;
      this.ox = ox === undefined ? w >> 1 : ox;
      this.oy = oy === undefined ? h >> 1 : oy;
      this.data = new ImageData(w, h);
    }
    set(x, y, c, alpha) {
      x = Math.round(x) + this.ox; y = Math.round(y) + this.oy;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const i = (y * this.w + x) * 4, v = rgb(c), d = this.data.data;
      d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = alpha === undefined ? 255 : alpha;
    }
    has(x, y) {
      x += this.ox; y += this.oy;
      return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data.data[(y * this.w + x) * 4 + 3] > 0;
    }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
    // fn(x, y) gives the colour of a pixel, or nothing to leave it.
    each(fn, alpha) {
      for (let y = -this.oy; y < this.h - this.oy; y++) for (let x = -this.ox; x < this.w - this.ox; x++) {
        const c = fn(x, y);
        if (c) this.set(x, y, c, alpha);
      }
    }
    disc(cx, cy, r, c) { this.ellipse(cx, cy, r, r, c); }
    ellipse(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const a = (x - cx) / rx, b = (y - cy) / ry;
        if (a * a + b * b <= 1) this.set(x, y, typeof c === "function" ? c(a, b, x, y) : c);
      }
    }
    line(x0, y0, x1, y1, c, thick) {
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
        if ((thick || 1) > 1) this.rect(Math.round(x - (thick - 1) / 2), Math.round(y - (thick - 1) / 2), thick, thick, c);
        else this.set(x, y, c);
      }
    }
    // A path in arena units, turned by rot. stroke = line width in units, or nothing to fill it.
    path(p, rot, c, stroke, alpha) {
      const co = Math.cos(-rot) / PPU, si = Math.sin(-rot) / PPU;
      if (stroke) { probe.lineWidth = stroke; probe.lineCap = "round"; probe.lineJoin = "round"; }
      this.each((x, y) => {
        const u = x * co - y * si, v = x * si + y * co;
        return (stroke ? probe.isPointInStroke(p, u, v) : probe.isPointInPath(p, u, v)) ? (typeof c === "function" ? c(x, y) : c) : null;
      }, alpha);
    }
    outline(c) { // one dark pixel all round, the mark of the style
      const add = [];
      for (let y = -this.oy; y < this.h - this.oy; y++) for (let x = -this.ox; x < this.w - this.ox; x++) {
        if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) add.push([x, y]);
      }
      for (const [x, y] of add) this.set(x, y, c);
    }
    canvas() {
      const cv = document.createElement("canvas");
      cv.width = this.w; cv.height = this.h;
      cv.getContext("2d").putImageData(this.data, 0, 0);
      cv.ox = this.ox; cv.oy = this.oy;
      return cv;
    }
  }

  // Paints a sprite the first time it is asked for.
  let shelf = new Map();
  function sprite(key, w, h, paint, ox, oy) {
    let s = shelf.get(key);
    if (!s) {
      if (shelf.size > 5000) shelf = new Map();
      const p = new Pix(w, h, ox, oy), was = tone;
      tone = VIVID.test(key) ? "magic" : "land";
      paint(p);
      tone = was;
      s = p.canvas();
      shelf.set(key, s);
    }
    return s;
  }
  // The same sprite in one flat colour, for flashes, ghosts and clones.
  function flat(s, key, c) {
    const k = key + c;
    let f = shelf.get(k);
    if (!f) {
      f = document.createElement("canvas");
      f.width = s.width; f.height = s.height; f.ox = s.ox; f.oy = s.oy;
      const g = f.getContext("2d");
      g.drawImage(s, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = c;
      g.fillRect(0, 0, f.width, f.height);
      shelf.set(k, f);
    }
    return f;
  }

  const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { // smooth random hills between 0 and 1
    const i = Math.floor(x), j = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const path = (draw) => { const p = new Path2D(); p.beginPath = () => {}; draw(p); return p; };

  Spell.Pixels = { PPU, Pix, sprite, muted, flat, hash, noise, path };
})();
