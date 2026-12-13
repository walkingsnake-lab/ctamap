'use strict';
// Builds firmware-frame test programs natively (after firmware-s3/tests/cxx.js): a test source from this folder
// with the platform-independent firmware sources it needs. Needs a C++17
// compiler (g++ or clang++); CXX is undefined without one, and the tests
// skip, except in CI (CI_REQUIRE_ALL=1), where they fail.
//
// Each source is compiled to an object once per test process and the
// objects are linked per program: some sources take seconds, and most
// programs need it. Sources don't change during a run, so nothing goes stale.

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const SRC = path.join(__dirname, '..', 'squareframe', 'src');
const CXX = ['g++', 'clang++'].find((c) => spawnSync(c, ['--version']).status === 0);
const FLAGS = ['-std=c++17', '-O1', '-Wall', '-Wextra', '-Werror'];

// A test's `skip` when a tool is missing: the reason locally, false in CI
// (CI_REQUIRE_ALL=1), so the test runs and fails instead of passing
// silently (the parity checks are the only ones there are).
const skipWithout = (have, why) => (have || process.env.CI_REQUIRE_ALL === '1' ? false : why);

let dir;
const tmp = () => dir || (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frame-')));
process.on('exit', () => { if (dir) fs.rmSync(dir, { recursive: true, force: true }); });

// Source path -> object path, once built.
const objects = new Map();
const objPath = (src) => path.join(tmp(), `${path.basename(path.dirname(src))}-${path.basename(src, '.cpp')}.o`);
const resolve = (main, srcs) => [path.join(__dirname, main), ...srcs.map((f) => path.join(SRC, f))];

function object(src) {
  if (!objects.has(src)) {
    const out = objPath(src);
    const r = spawnSync(CXX, [...FLAGS, '-c', '-o', out, src], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    objects.set(src, out);
  }
  return objects.get(src);
}

// Compiles the objects for several programs at once (as many compilers as
// there are cores), so the compile() calls after it only link. Optional.
async function prebuild(programs) {
  if (!CXX) return;
  const todo = [...new Set(programs.flatMap(([main, srcs]) => resolve(main, srcs)))].filter((s) => !objects.has(s));
  const run = (src) => new Promise((done) => {
    const out = objPath(src);
    const p = spawn(CXX, [...FLAGS, '-c', '-o', out, src], { stdio: 'ignore' });
    // A failed source is left out; compile() builds it again and reports why.
    p.on('close', (code) => { if (code === 0) objects.set(src, out); done(); });
  });
  const workers = Array.from({ length: Math.max(1, os.availableParallelism()) }, async () => {
    while (todo.length) await run(todo.shift());
  });
  await Promise.all(workers);
}

// Builds a test program from `main` (in this folder) and the named firmware
// sources (in squareframe/src). Returns the binary's path.
function compile(main, srcs = []) {
  assert.ok(CXX, 'no C++ compiler (g++ or clang++)');
  const out = path.join(tmp(), `${path.basename(main, '.cpp')}-${srcs.join('+').replace(/\.cpp/g, '') || 'alone'}`);
  if (fs.existsSync(out)) return out;
  const objs = resolve(main, srcs).map(object);
  const r = spawnSync(CXX, ['-o', out, ...objs], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return out;
}
module.exports = { compile, prebuild, CXX, skipWithout };
