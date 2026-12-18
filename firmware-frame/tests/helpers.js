'use strict';
// Shared by the frame firmware's tests: running the dump tool, and comparing frames.

const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { compile } = require('./cxx');
const { loadSim } = require('./sim');

// Every platform-independent firmware source that exists so far.
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'squareframe', 'src');
const sources = () => fs.readdirSync(SRC).filter((f) => f.endsWith('.cpp') && f !== 'device.cpp').sort();

// Runs `dump <args>` with float32 input; returns its output as float32 (or bytes).
function dump(args, input = new Float32Array(0), { bytes = false } = {}) {
  const r = spawnSync(compile('dump.cpp', sources()), args.map(String), { input: Buffer.from(input.buffer), maxBuffer: 1 << 27 });
  assert.equal(r.status, 0, String(r.stderr));
  const buf = r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length);
  return bytes ? new Uint8Array(buf) : new Float32Array(buf);
}

// A linear-light frame as the panel's bytes: the simulator's own gamma, no cap.
let conv;
function bytesOf(fb) { conv = conv || loadSim(); conv.fb.set(fb); return conv.toBytes(99, 0); }

// Every channel within `within`; a fraction `stray` of the pixels may be out by up to `strayWithin`.
function assertClose(got, want, { within, stray = 0, strayWithin = within }, what) {
  assert.equal(got.length, want.length, what);
  let strays = 0, worst = 0;
  for (let p = 0; p < got.length; p += 3) {
    const d = Math.max(Math.abs(got[p] - want[p]), Math.abs(got[p + 1] - want[p + 1]), Math.abs(got[p + 2] - want[p + 2]));
    if (d > worst) worst = d;
    if (d > strayWithin) assert.fail(`${what}: pixel ${p / 3} (${(p / 3) % 64}, ${Math.floor(p / 192)}) differs by ${d}`);
    if (d > within) strays++;
  }
  assert.ok(strays <= stray * got.length / 3, `${what}: ${strays} pixels differ by more than ${within} (worst ${worst})`);
}

module.exports = { dump, bytesOf, assertClose, sources };
