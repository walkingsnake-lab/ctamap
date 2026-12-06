'use strict';
// The S3 firmware's renderer (firmware-s3/ctaboard/src/draw.cpp) must draw
// exactly what the reference renderer (server/board/draw.js) draws. Compiles
// the renderer natively and renders every scenario in
// firmware/tests/scenarios.js both ways. Needs a C++17 compiler (g++ or
// clang++); skipped without one.

const test = require('node:test');
const { before } = test;
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { build } = require('../../firmware/tests/scenarios');
const assets = require('../../scripts/build-firmware-assets');

const { compile, prebuild, CXX, skipWithout } = require('./cxx');

const PARITY = ['parity.cpp', ['draw.cpp', 'json.cpp']];
const APP = ['app_test.cpp', ['draw.cpp', 'json.cpp', 'app.cpp', 'player.cpp']];
const CONFIG = ['config_test.cpp', ['draw.cpp', 'json.cpp', 'config.cpp']];
const COLOR = ['color_test.cpp', ['draw.cpp', 'json.cpp', 'color.cpp', 'calibrate.cpp']];
const POWER = ['power_test.cpp', []];

// Compile every object these programs need up front, in parallel.
before(() => prebuild([PARITY, APP, CONFIG, COLOR]));

test('S3 firmware draw.cpp matches draw.js pixel for pixel', { skip: skipWithout(CXX, 'no C++ compiler') }, async () => {
  const bin = compile(...PARITY);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 's3-parity-')), 'scenarios.json');
  fs.writeFileSync(file, JSON.stringify(await build()));
  const r = spawnSync(bin, [file], { encoding: 'utf8', maxBuffer: 1 << 24 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /, 0 differ/);
});

test('S3 firmware main loop (tests/app_test.cpp)', { skip: skipWithout(CXX, 'no C++ compiler') }, () => {
  const bin = compile(...APP);
  const r = spawnSync(bin, [], { encoding: 'utf8', maxBuffer: 1 << 24 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('S3 firmware settings in flash and OTA status screens (tests/config_test.cpp)', { skip: skipWithout(CXX, 'no C++ compiler') }, () => {
  const bin = compile(...CONFIG);
  const r = spawnSync(bin, [], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('S3 firmware color pipeline (tests/color_test.cpp)', { skip: skipWithout(CXX, 'no C++ compiler') }, () => {
  const bin = compile(...COLOR);
  const r = spawnSync(bin, [], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('S3 firmware current limiter (tests/power_test.cpp)', { skip: skipWithout(CXX, 'no C++ compiler') }, () => {
  const bin = compile(...POWER);
  const r = spawnSync(bin, [], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('S3 firmware assets are current (run node scripts/build-firmware-assets.js)', () => {
  assert.equal(fs.readFileSync(assets.OUT_CPP, 'utf8'), assets.buildCpp());
});
