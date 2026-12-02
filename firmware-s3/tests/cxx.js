'use strict';
// Builds firmware-s3 test programs natively: a test source from this folder
// with the platform-independent firmware sources. Needs a C++17 compiler
// (g++ or clang++); CXX is undefined without one, and the tests skip,
// except in CI (CI_REQUIRE_ALL=1), where they fail.

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SRC = path.join(__dirname, '..', 'ctaboard', 'src');
const CXX = ['g++', 'clang++'].find((c) => spawnSync(c, ['--version']).status === 0);

// A test's `skip` when a tool is missing: the reason locally, false in CI
// (CI_REQUIRE_ALL=1), so the test runs and fails instead of passing
// silently (the draw.cpp parity check is the only one there is).
const skipWithout = (have, why) => (have || process.env.CI_REQUIRE_ALL === '1' ? false : why);

// Compiles the given test sources with the platform-independent firmware
// sources into a temp binary. Returns its path.
function compile(main, extra = []) {
  assert.ok(CXX, 'no C++ compiler (g++ or clang++)');
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 's3-')), 'bin');
  const srcs = [path.join(__dirname, main), ...['draw.cpp', 'json.cpp', ...extra].map((f) => path.join(SRC, f))];
  const r = spawnSync(CXX, ['-std=c++17', '-O1', '-Wall', '-Wextra', '-Werror', '-o', out, ...srcs], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return out;
}
module.exports = { compile, CXX, skipWithout };
