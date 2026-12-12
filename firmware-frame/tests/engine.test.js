'use strict';
// The engine's pieces against the simulator's: noise, the random generator,
// the palettes, and writing into the frame buffer.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { compile, CXX, skipWithout } = require('./cxx');
const { loadSim } = require('./sim');

const skip = skipWithout(CXX, 'no C++ compiler');
const SRCS = ['engine.cpp'];

// Runs `dump <args>` with float32 input, returns its float32 output.
function dump(args, input = new Float32Array(0)) {
  const r = spawnSync(compile('dump.cpp', SRCS), args.map(String), { input: Buffer.from(input.buffer), maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, String(r.stderr));
  return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length));
}
const near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} vs ${b}`);

// rnd() draws the simulator makes while loading: 46 stars x 4, galaxy 760 x 6, flow 250 x 5, warp 230 x 4.
const LOAD_DRAWS = 46 * 4 + 760 * 6 + 250 * 5 + 230 * 4;

test('hash3, noise, fbm match the simulator', { skip }, () => {
  const sim = loadSim(), pts = new Float32Array(200 * 3);
  for (let i = 0; i < 200; i++) {
    const big = i % 5 === 0 ? 70000 : i % 7 === 0 ? -900 : 12;      // far coordinates and negative ones too
    pts[i * 3] = (Math.sin(i * 1.7) * big); pts[i * 3 + 1] = (Math.cos(i * 0.9) * big); pts[i * 3 + 2] = i * 0.37 - 20;
  }
  const out = dump(['noise'], pts);
  assert.equal(out.length, 200 * 3);
  for (let i = 0; i < 200; i++) {
    const [x, y, z] = pts.subarray(i * 3, i * 3 + 3);
    near(out[i * 3], sim.hash3(Math.floor(x), Math.floor(y), Math.floor(z)), 1e-6, `hash3 ${i}`);
    near(out[i * 3 + 1], sim.noise(x, y, z), 1e-4, `noise ${i}`);
    // fbm scales its coordinates up each octave: far out, float and double part ways. The visualizers stay under 10.
    if (Math.abs(x) < 20) near(out[i * 3 + 2], sim.fbm(x, y, z, 4), 5e-4, `fbm ${i}`);
  }
});

test('rnd matches the simulator for 1000 draws, and stays below 1', { skip }, () => {
  const sim = loadSim(), out = dump(['rnd', LOAD_DRAWS, 1000]);
  assert.equal(out.length, 1000);
  for (let i = 0; i < 1000; i++) { near(out[i], sim.rnd(), 1e-7, `draw ${i}`); assert.ok(out[i] >= 0 && out[i] < 1); }
});

test('col matches for every palette', { skip }, () => {
  const sim = loadSim(), ts = new Float32Array(601);
  for (let i = 0; i <= 600; i++) ts[i] = i * 0.01 - 3;
  const pals = Object.keys(sim.PALS).filter((k) => k !== 'cover');
  assert.deepEqual(pals, ['nebula', 'ember', 'aurora', 'ocean', 'dusk', 'spectrum']);
  for (const [n, id] of pals.entries()) for (const drift of [0, 0.37]) {
    sim.setPal(id); sim.setDrift(drift);
    const out = dump(['col', n, drift], ts);
    assert.equal(out.length, 601 * 3);
    for (let i = 0; i <= 600; i++) { const c = sim.col(ts[i]); for (let k = 0; k < 3; k++) near(out[i * 3 + k], c[k], 2e-5, `${id} drift ${drift} t ${ts[i]} ch ${k}`); }
  }
});

test('put ignores out-of-range pixels; splat spreads weight 1', { skip }, () => {
  const fb = dump(['put']);                       // puts at (-1,0), (64,3), (5,-1), (5,64), then splat(10.25, 20.75, 1, 0.5, 0.25)
  assert.equal(fb.length, 64 * 64 * 3);
  const sum = [0, 0, 0]; let lit = 0;
  for (let i = 0; i < fb.length; i++) { sum[i % 3] += fb[i]; if (i % 3 === 0 && fb[i] > 0) lit++; }
  near(sum[0], 1, 1e-6, 'red'); near(sum[1], 0.5, 1e-6, 'green'); near(sum[2], 0.25, 1e-6, 'blue');
  assert.equal(lit, 4);
  near(fb[(20 * 64 + 10) * 3], 0.75 * 0.25, 1e-6, 'top left weight');
});
