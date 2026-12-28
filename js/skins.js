// Your own pictures for monsters. Put a PNG in art/skins/ and name the look here, and the game uses it
// instead of the drawing in code. A sheet has 8 rows, the directions right, down-right, down, down-left,
// left, up-left, up and up-right, and 5 columns: standing and four walking steps. Every square is the
// same size; feet stand in the middle, at 78% of its height. 16 pixels are one step in the world.
// Looks: skeleton guard grave orc brute ghoul lich orcguard shaman warlord spider spitter queen troll hag
// trollking elf archer elflord minotaur priest asterion imp demon dragon
(function () {
  const Spell = window.Spell;
  const USE = []; // for example ["troll", "spider"]

  const sheets = {}, cut = {};
  for (const name of USE) {
    const img = new Image();
    img.onload = () => (sheets[name] = img);
    img.src = `art/skins/${name}.png`;
  }
  function frame(name, dir, step) {
    const img = sheets[name];
    if (!img) return null;
    const row = Math.round(dir / 4) % 8, key = `${name}|${row}|${step}`;
    if (!cut[key]) {
      const c = (cut[key] = document.createElement("canvas")), w = Math.floor(img.width / 5), h = Math.floor(img.height / 8);
      c.width = w; c.height = h; c.ox = w >> 1; c.oy = Math.round(h * 0.78);
      c.getContext("2d").drawImage(img, step * w, row * h, w, h, 0, 0, w, h);
    }
    return cut[key];
  }
  Spell.Skins = { frame, USE };
})();
