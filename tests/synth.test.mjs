import test from "node:test";
import assert from "node:assert/strict";
await import("../js/synth.js");
const { RECIPES, render, loudness } = globalThis.Synth;

test("every sound is clean, close to its set loudness, and ends in silence", () => {
  for (const name in RECIPES) for (let v = 0; v < RECIPES[name][2]; v++) {
    const b = render(name, v), want = RECIPES[name][1];
    assert.ok(b.every((x) => Math.abs(x) < 1), name + " clips or is broken");
    assert.ok(Math.abs(loudness(b) / want - 1) < 0.25, `${name} ${v} is ${loudness(b)} instead of ${want}`);
    assert.ok(Math.abs(b[b.length - 1]) < 0.001, name + " is cut off");
  }
});
