'use strict';
// The control page: the copy compiled into the firmware matches its source,
// and the page talks only in the API's fields and paths (control.h).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const page = () => fs.readFileSync(path.join(ROOT, 'firmware-frame', 'page', 'index.html'), 'utf8');

test('page.h is in step with page/index.html', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'frame-page-')), 'page.h');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-frame-page.js'), out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(out, 'utf8'), fs.readFileSync(path.join(ROOT, 'firmware-frame', 'squareframe', 'src', 'page.h'), 'utf8'),
    'run node scripts/build-frame-page.js');
});

test('the page sets exactly the fields the API takes', () => {
  const used = new Set([...page().matchAll(/\bset\('(\w+)'/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), ['cap', 'overlay', 'palette', 'rotate', 'view', 'view_min']);
});

test('the page uses the API paths and sends the X-Frame header on posts', () => {
  const html = page();
  for (const p of ['/api/state', '/api/set', '/api/save']) assert.ok(html.includes(`'${p}'`), p);
  assert.ok(/'X-Frame': '1'/.test(html));
});

test('the page fits the firmware: small, self-contained, safe to embed', () => {
  const html = page();
  assert.ok(html.length < 12000, `${html.length} bytes`);
  assert.ok(!html.includes(')FRAMEPAGE"'), 'would end the C++ raw string');
  const outside = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(outside, ['https://fonts.googleapis.com/css2?family=Jersey+20&display=swap']);   // the one thing it may load, with a fallback
});
