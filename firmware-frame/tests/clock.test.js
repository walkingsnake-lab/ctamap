'use strict';
// The analog face and the time overlay against the simulator, and the
// generated digit font against its source.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { CXX, skipWithout } = require('./cxx');
const { loadSim } = require('./sim');
const { dump, bytesOf, assertClose } = require('./helpers');

const skip = skipWithout(CXX, 'no C++ compiler');
const at = (h, m, s) => new Date(2026, 5, 1, h, m, Math.floor(s), Math.round((s % 1) * 1000)).getTime();

test('font.h is in step with the simulator', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'frame-font-')), 'font.h');
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'build-frame-font.js'), out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(out, 'utf8'), fs.readFileSync(path.join(__dirname, '..', 'squareframe', 'src', 'font.h'), 'utf8'),
    'run node scripts/build-frame-font.js');
});

for (const [h, m, s] of [[10, 8, 37], [0, 0, 0], [12, 0, 0], [23, 59, 59], [3, 30, 15.5]]) {
  test(`analog ${h}:${m}:${s} matches the simulator`, { skip }, () => {
    const sim = loadSim();
    sim.setNow(at(h, m, s)); sim.VIZ.find((v) => v.id === 'analog').draw();
    assertClose(bytesOf(dump(['analog', h, m, s])), sim.toBytes(99, 0), { within: 2 }, 'analog');
  });
}

for (const [h, m] of [[0, 5], [12, 0], [9, 41], [23, 59], [11, 11]]) {
  test(`overlay ${h}:${String(m).padStart(2, '0')} matches the simulator`, { skip }, () => {
    const sim = loadSim();
    sim.setPal('nebula'); sim.setDrift(0); sim.setNow(at(h, m, 0));
    sim.VIZ.find((v) => v.id === 'nebula').draw(3, 0.033); sim.timeOverlay();
    assertClose(bytesOf(dump(['overlay', h, m])), sim.toBytes(99, 0), { within: 2 }, 'overlay');
  });
}

test('midnight and noon both read 12', { skip }, () => {
  assert.deepEqual(dump(['overlay', 0, 0]), dump(['overlay', 12, 0]));
  assert.notDeepEqual(dump(['overlay', 0, 0]), dump(['overlay', 1, 0]));
});
