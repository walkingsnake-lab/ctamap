'use strict';
// Each visualizer against the simulator, frame for frame, and a check that
// motion is as smooth at the end of the animation clock's range as at its start.

const test = require('node:test');
const assert = require('node:assert/strict');
const { CXX, skipWithout } = require('./cxx');
const { loadSim } = require('./sim');
const { dump, bytesOf, assertClose } = require('./helpers');

const skip = skipWithout(CXX, 'no C++ compiler');
const IDS = ['nebula', 'galaxy', 'flow', 'warp', 'ripples'];
const DT = 0.033, N3 = 64 * 64 * 3;

for (const [n, id] of IDS.entries()) {
  test(`${id} matches the simulator at frames 1, 30 and 90`, { skip }, () => {
    const sim = loadSim(), viz = sim.VIZ.find((v) => v.id === id);
    sim.setPal('nebula'); sim.setDrift(0); sim.fb.fill(0);          // flow fades what is there: start from black, as viz_init does
    const want = {};
    for (let f = 1, t = 0; f <= 90; f++) { t += DT; viz.draw(t, DT); if (f === 1 || f === 30 || f === 90) want[f] = sim.toBytes(99, 0); }
    const got = dump(['viz', n, 0, DT, 90, 1, 30, 90]);
    assert.equal(got.length, 3 * N3);
    for (const [k, f] of [1, 30, 90].entries()) assertClose(bytesOf(got.subarray(k * N3, (k + 1) * N3)), want[f], { within: 3, stray: 0.002, strayWithin: 12 }, `${id} frame ${f}`);
  });
}

// Later in the animation clock, where slow terms (the stars' twinkle, the
// galaxy's turn) have moved far enough for a wrong rate to show.
for (const [n, id] of IDS.entries()) {
  test(`${id} matches the simulator around 50 s`, { skip }, () => {
    const sim = loadSim(), viz = sim.VIZ.find((v) => v.id === id);
    sim.setPal('nebula'); sim.setDrift(0); sim.fb.fill(0);
    let want;
    for (let f = 1, t = 47; f <= 90; f++) { t += DT; viz.draw(t, DT); if (f === 90) want = sim.toBytes(99, 0); }
    assertClose(bytesOf(dump(['viz', n, 47, DT, 90, 90])), want, { within: 3, stray: 0.002, strayWithin: 12 }, `${id} at 50 s`);
  });
}

// Nebula is drawn from key fields a quarter second apart, blended (viz.cpp):
// at a frame time that lands between them, over many of them. A few pixels
// at a cloud's edge may differ: the edge is a hard cut-off, and the blend
// moves it by a hair.
test('nebula matches the simulator at 60 frames a second, across key fields', { skip }, () => {
  const sim = loadSim(), viz = sim.VIZ.find((v) => v.id === 'nebula');
  sim.setPal('nebula'); sim.setDrift(0); sim.fb.fill(0);
  const want = {};
  for (let f = 1, t = 5; f <= 200; f++) { t += 0.017; viz.draw(t, 0.017); if (f === 37 || f === 200) want[f] = sim.toBytes(99, 0); }
  const got = dump(['viz', 0, 5, 0.017, 200, 37, 200]);
  for (const [k, f] of [37, 200].entries()) assertClose(bytesOf(got.subarray(k * N3, (k + 1) * N3)), want[f], { within: 3, stray: 0.003, strayWithin: 12 }, `frame ${f}`);
});

// The key fields are taken from the heap when Nebula first shows. If there is
// no memory for them, Nebula is drawn the direct way: slow, but right.
test('nebula without memory for its key fields still matches the simulator', { skip }, () => {
  const sim = loadSim(), viz = sim.VIZ.find((v) => v.id === 'nebula');
  sim.setPal('nebula'); sim.setDrift(0); sim.fb.fill(0);
  let want;
  for (let f = 1, t = 5; f <= 20; f++) { t += 0.017; viz.draw(t, 0.017); if (f === 20) want = sim.toBytes(99, 0); }
  assertClose(bytesOf(dump(['viz-nomem', 0, 5, 0.017, 20, 20])), want, { within: 3, stray: 0.002, strayWithin: 12 }, 'nebula, direct');
});

// The animation clock is kept under three hours (show.cpp restarts it):
// beyond that a float clock steps too coarsely and motion judders, some
// frames not moving and the next jumping. Here: over six frames 1/30 s
// apart, every step moves, and no step moves twice as much as the one before.
const steps = (n, t0) => {
  const d = dump(['viz', n, t0, 1 / 30, 6, 1, 2, 3, 4, 5, 6]), f = [];
  for (let k = 0; k < 6; k++) f.push(bytesOf(d.subarray(k * N3, (k + 1) * N3)));
  return f.slice(1).map((b, k) => { let sum = 0; for (let i = 0; i < N3; i++) sum += Math.abs(b[i] - f[k][i]); return sum / N3; });
};
for (const [n, id] of IDS.entries()) {
  test(`${id} is smooth at the end of the three-hour animation clock`, { skip }, () => {
    const moved = steps(n, 10800);
    assert.ok(Math.min(...moved) > 0, `a frame did not move: ${moved}`);
    for (let k = 1; k < moved.length; k++) {      // a growing ring speeds up steadily; a judder doubles from one step to the next
      const r = moved[k] / moved[k - 1];
      assert.ok(r < 2 && r > 0.5, `uneven motion: ${moved.map((v) => v.toFixed(3))}`);
    }
  });
}
