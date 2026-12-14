'use strict';
// present(): the brightness cap and gamma, against the simulator's, and the
// cap's guarantees on frames the simulator never shows.

const test = require('node:test');
const assert = require('node:assert/strict');
const { CXX, skipWithout } = require('./cxx');
const { loadSim } = require('./sim');
const { dump, assertClose } = require('./helpers');

const skip = skipWithout(CXX, 'no C++ compiler');
const N3 = 64 * 64 * 3;
const present = (args) => dump(['present', ...args], undefined, { bytes: true });
// The current the simulator's model gives a frame of bytes: 4 A x mean duty.
const amps = (bytes) => { let s = 0; for (const b of bytes) s += Math.pow(b / 255, 2.2); return 4 * s / bytes.length; };

for (const cap of [0.2, 1.6, 99]) for (const black of [0, 0.2]) {
  test(`a nebula frame matches the simulator at cap ${cap} A, blackout ${black}`, { skip }, () => {
    const sim = loadSim();
    sim.setPal('nebula'); sim.setDrift(0); sim.VIZ.find((v) => v.id === 'nebula').draw(3, 0.033);
    const want = sim.toBytes(cap, black), got = present(['nebula', cap, black]);
    assert.equal(got.length, N3);
    // The frame itself is nebula's, exact to a code or two (viz.test.js); what is checked here is that the cap and gamma agree on it.
    assertClose(got, want, { within: 2, stray: 0.003, strayWithin: 12 }, 'present');
    if (cap === 0.2 && black === 0) assert.ok(amps(got) < 0.21 && amps(got) > 0.17, `capped frame draws ${amps(got)} A`);
  });
}

test('full white is capped on the first frame', { skip }, () => {
  const a = amps(present(['fill', 1, 1.6, 0]));
  assert.ok(a <= 1.6 * 1.02, `${a} A`);
  assert.ok(a >= 1.6 * 0.95, `${a} A: capped, not dimmed further`);
});

test('gain dims before the cap: a dimmed frame that fits is not capped further', { skip }, () => {
  const full = amps(present(['fill', 1, 1.6, 0]));                 // white, capped at 1.6 A
  const dim = amps(present(['fill', 1, 1.6, 0, 0.25]));            // white at a quarter of the light: 1 A, under the cap
  assert.ok(full <= 1.6 * 1.02);
  assert.ok(dim > 0.95 && dim < 1.05, `${dim} A`);
  const both = amps(present(['fill', 1, 0.5, 0, 0.25]));           // and the cap still holds when the dimmed frame is over it
  assert.ok(both <= 0.5 * 1.03 && both > 0.45, `${both} A`);
});

test('duty above 1 counts as 1', { skip }, () => {
  assert.deepEqual(present(['fill', 5, 1.6, 0]), present(['fill', 1, 1.6, 0]));
});

test('uncapped white is full white, and black stays black', { skip }, () => {
  assert.ok(present(['fill', 1, 99, 0]).every((b) => b === 255));
  assert.ok(present(['fill', 0, 1.6, 0]).every((b) => b === 0));
});

test('a bright frame after dark ones is capped at once', { skip }, () => {
  const a = amps(present(['flash', 1.6]));        // 60 black frames, then full white
  assert.ok(a <= 1.6 * 1.02, `${a} A`);
});

// The panel driver runs every byte through its own CIE 1931 curve (its
// tools/generate_cie_luts.py; firmware-s3's color.cpp reproduces it), so
// present()'s gamma-2.2 bytes are translated before they reach it.
const cie8 = (v) => { const L = v / 255 * 100, Y = L <= 8 ? L / 902.3 : Math.pow((L + 16) / 116, 3); return Math.floor(Y * 255 + 0.5); };
test('driver bytes give the light the gamma bytes mean', { skip }, () => {
  const tab = dump(['drivertab'], undefined, { bytes: true });
  assert.equal(tab.length, 256);
  assert.equal(tab[0], 0); assert.equal(tab[255], 255);
  for (let v = 0; v < 256; v++) {
    const want = Math.round(Math.pow(v / 255, 2.2) * 255);
    assert.ok(Math.abs(cie8(tab[v]) - want) <= 2, `gamma byte ${v}: light ${cie8(tab[v])}, want ${want}`);
    if (v) assert.ok(tab[v] >= tab[v - 1], `not rising at ${v}`);
    if (want === 0) assert.equal(cie8(tab[v]), 0, `byte ${v} must stay dark`);
  }
});
