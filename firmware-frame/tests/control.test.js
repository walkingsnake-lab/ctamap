'use strict';
// Runs control_test.cpp's cases: the control page's settings API (what a
// field may be set to, saving, the state the page reads).

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { compile, CXX, skipWithout } = require('./cxx');
const { sources } = require('./helpers');

const skip = skipWithout(CXX, 'no C++ compiler');
const bin = () => compile('control_test.cpp', sources());

test('the control page settings API (control_test.cpp)', { skip }, async (t) => {
  const r = spawnSync(bin(), ['--list'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const names = r.stdout.trim().split('\n');
  assert.ok(names.length >= 7);
  for (const name of names) {
    await t.test(name, () => {
      const c = spawnSync(bin(), [name], { encoding: 'utf8' });
      assert.equal(c.status, 0, c.stderr);
    });
  }
});
