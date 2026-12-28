// The runes of the adventure: names, what they do, and from which level creatures drop them. A duel
// only has the first four of each row. What a rune does in a fight is in sim.js, by the same numbers:
// 1 to 4 are the runes of the duel, 11 to 14 the ones that only the adventure has.
(function (root) {
  const Spell = root.Spell;
  const BOOK = [
    {
      1: ["Caster", "The spell leaves from your hands, where you aim.", 1], 2: ["Behind", "The spell comes from behind your enemy, towards you.", 4],
      3: ["Clone", "Leaves an image of you where you cast this rune. The spell leaves from there.", 10], 4: ["Middle", "The spell starts halfway between you and your enemy.", 10],
      11: ["Twin", "Two weaker spells, one from each side of you, that meet where you aim.", 12], 12: ["Echo", "The spell is cast again from the same spot a moment later, both times weaker.", 6],
      13: ["Nova", "Weaker spells in six directions at once. For when you are surrounded.", 20], 14: ["Totem", "Plants a totem that casts the spell four times at whoever is near. Each one is weak.", 16],
    },
    {
      1: ["Ball", "A slow orb that bursts on whatever it reaches.", 1], 2: ["Cross", "Hits once in full, or splits into four bolts.", 3],
      3: ["Star", "Five fast shards in a fan.", 4], 4: ["Line", "A wide, slow wave that carries enemies along.", 10],
      11: ["Lance", "Thin and very fast. Goes straight through everyone in its way.", 7], 12: ["Mine", "Flies a little way, then waits for someone to come near and bursts.", 10],
      13: ["Swarm", "Eight sparks, one after the other. Each stings a little.", 9], 14: ["Wheel", "A heavy, slow wheel that rolls over enemies and hits them up to three times.", 18],
    },
    {
      1: ["Straight", "Straight ahead, and quick.", 1], 2: ["Sine", "Sweeps wide from side to side.", 3],
      3: ["Spiral", "Circles outwards around the place it came from.", 10], 4: ["Zigzag", "Sharp dashes with a stop at every corner.", 10],
      11: ["Seeking", "Turns towards the nearest enemy.", 5], 12: ["Returning", "Flies out and comes back to you, and can hit again on the way back.", 13],
      13: ["Orbit", "Circles around you for a few seconds and moves along with you.", 22], 14: ["Ricochet", "Bounces off walls, trees and rocks, and from one enemy to the next.", 12],
    },
    {
      1: ["Water", "Pushes hard and leaves puddles.", 3], 2: ["Fire", "Hurts most and leaves burning ground.", 1],
      3: ["Grass", "Leaves vines that slow enemies down.", 10], 4: ["Electric", "Long stun, and leaves ground that shocks.", 4],
      11: ["Frost", "Slows whoever it hits for a while. Counts as water.", 7], 12: ["Blood", "Heals you for a quarter of the damage. Leaves nothing on the ground. Counts as fire.", 14],
      13: ["Stone", "Breaks posture fast and throws enemies back. Leaves nothing on the ground. Counts as grass.", 8], 14: ["Storm", "Leaps over to two more enemies nearby. Counts as electric.", 18],
    },
  ];
  const all = BOOK.flatMap((row, k) => Object.keys(row).map((v) => [k, +v]));
  const runeName = (k, v) => (BOOK[k][v] ? BOOK[k][v][0] : "?");
  Object.assign(Spell, { BOOK, runeName, ALL_RUNES: all });
})(typeof window === "undefined" ? globalThis : window);
