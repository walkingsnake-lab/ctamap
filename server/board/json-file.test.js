'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readJsonFile, writeJsonFile } = require('./json-file');

const quiet = { warn() {}, error() {} };
const tmp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-file-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('json file: written whole, the version it replaces kept as .bak', (t) => {
  const file = path.join(tmp(t), 'sub', 'a.json');
  assert.equal(readJsonFile(file, { log: quiet }), null); // none yet
  writeJsonFile(file, { n: 1 });
  assert.ok(!fs.existsSync(`${file}.bak`), 'nothing to back up the first time');
  writeJsonFile(file, { n: 2 }, { mode: 0o600 });
  assert.deepEqual(readJsonFile(file, { log: quiet }), { n: 2 });
  assert.deepEqual(JSON.parse(fs.readFileSync(`${file}.bak`, 'utf8')), { n: 1 });
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.equal(fs.statSync(`${file}.bak`).mode & 0o777, 0o600);
  assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(), ['a.json', 'a.json.bak']); // no temp files left
});

test('json file: a damaged file is moved aside and the .bak restored', (t) => {
  const file = path.join(tmp(t), 'a.json');
  writeJsonFile(file, { n: 1 });
  writeJsonFile(file, { n: 2 });
  fs.writeFileSync(file, '{"n": 3'); // cut off mid-write
  const errors = [];
  const v = readJsonFile(file, { log: { error: (m) => errors.push(m) } });
  assert.deepEqual(v, { n: 1 });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { n: 1 }, 'restored as the file, so a restart finds it');
  const aside = fs.readdirSync(path.dirname(file)).filter((f) => f.startsWith('a.json.corrupt-'));
  assert.equal(aside.length, 1);
  assert.equal(fs.readFileSync(path.join(path.dirname(file), aside[0]), 'utf8'), '{"n": 3');
  assert.ok(errors.some((m) => m.includes('moved to')) && errors.some((m) => m.includes('restored')));
});

test('json file: no usable backup: empty, and the damaged file is never overwritten', (t) => {
  const dir = tmp(t);
  const file = path.join(dir, 'a.json');
  fs.writeFileSync(file, '[1, 2]');
  assert.equal(readJsonFile(file, { valid: (v) => !Array.isArray(v), log: quiet }), null);
  writeJsonFile(file, { n: 9 });
  const aside = fs.readdirSync(dir).find((f) => f.startsWith('a.json.corrupt-'));
  assert.equal(fs.readFileSync(path.join(dir, aside), 'utf8'), '[1, 2]');
  assert.deepEqual(readJsonFile(file, { log: quiet }), { n: 9 });
});

test('json file: only damage moves a file aside; other read errors are thrown', (t) => {
  const dir = tmp(t);
  const file = path.join(dir, 'a.json');
  writeJsonFile(file, { n: 1 });
  writeJsonFile(file, { n: 2 });
  fs.mkdirSync(path.join(dir, 'b.json')); // EISDIR: not damage
  assert.throws(() => readJsonFile(path.join(dir, 'b.json'), { log: quiet }), { code: 'EISDIR' });
  assert.ok(fs.statSync(path.join(dir, 'b.json')).isDirectory(), 'left where it was');
  // A crash after moving the damaged file aside, before the restore: the
  // .bak is used on the next start.
  fs.renameSync(file, `${file}.corrupt-1`);
  assert.deepEqual(readJsonFile(file, { log: quiet }), { n: 1 });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { n: 1 });
});

test('json file: damaged copies moved aside in the same millisecond keep separate names', (t) => {
  const dir = tmp(t);
  const file = path.join(dir, 'a.json');
  for (let i = 0; i < 5; i++) {
    fs.writeFileSync(file, `{bad ${i}`);
    readJsonFile(file, { log: quiet });
  }
  const aside = fs.readdirSync(dir).filter((f) => f.startsWith('a.json.corrupt-'));
  assert.equal(aside.length, 5);
  assert.deepEqual(aside.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).sort(), [0, 1, 2, 3, 4].map((i) => `{bad ${i}`));
});
