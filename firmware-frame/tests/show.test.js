'use strict';
// Runs show_test.cpp's cases: what plays when (rotation, buttons, no time,
// stalls, bring-up mode, live settings).

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { compile, CXX, skipWithout } = require('./cxx');
const { sources } = require('./helpers');

const skip = skipWithout(CXX, 'no C++ compiler');
const bin = () => compile('show_test.cpp', sources());

test('what plays when (show_test.cpp)', { skip }, async (t) => {
  const r = spawnSync(bin(), ['--list'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const names = r.stdout.trim().split('\n');
  assert.ok(names.length >= 14);
  for (const name of names) {
    await t.test(name, () => {
      const c = spawnSync(bin(), [name], { encoding: 'utf8' });
      assert.equal(c.status, 0, c.stderr);
    });
  }
});
