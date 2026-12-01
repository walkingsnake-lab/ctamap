'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createKeys } = require('./keys');

const quiet = { warn() {}, error() {} };

test('keys: only the hash is kept, and keys survive a restart', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-keys-'));
  const k = createKeys({ dir, log: quiet });
  assert.equal(k.check('kitchen', 'x'), null); // no key: the shared token applies
  const { token, link } = k.issue('kitchen', { now: 100 });
  assert.equal(k.check('kitchen', token), true);
  assert.equal(k.check('kitchen', token + 'x'), false);
  assert.equal(k.check('kitchen', undefined), false);
  const file = fs.readFileSync(path.join(dir, 'board-keys.json'), 'utf8');
  assert.ok(!file.includes(token), 'the token itself is never stored');
  const again = createKeys({ dir, log: quiet });
  assert.equal(again.check('kitchen', token), true);
  assert.equal(again.idForLink(link), 'kitchen');
  assert.equal(again.idForLink('../../etc/passwd'), null);
  // IDs come from URLs: inherited object properties aren't boards.
  for (const id of ['__proto__', 'constructor', 'toString']) {
    assert.equal(again.check(id, 'x'), null, id);
    assert.equal(again.linkOf(id), null, id);
  }
  again.remove('kitchen');
  assert.equal(again.idForLink(link), null);
  assert.equal(again.check('kitchen', token), null);
});

test('keys: a damaged keys file is moved aside, and the last good one restored, never overwritten', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-keys-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'board-keys.json');
  const k = createKeys({ dir, log: quiet });
  const { token } = k.issue('kitchen', { now: 100 });
  k.issue('porch', { now: 101 }); // the .bak now holds kitchen's key
  fs.writeFileSync(file, '{"boards": {"kit'); // a cut-off write
  const again = createKeys({ dir, log: quiet });
  assert.equal(again.check('kitchen', token), true, 'restored from the .bak');
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('board-keys.json.corrupt-')));
  // Nothing usable at all: keyed boards are refused (null = the shared token
  // applies, which theirs isn't), and the damaged file is still there to restore.
  fs.writeFileSync(file, 'garbage');
  fs.writeFileSync(`${file}.bak`, 'garbage');
  const lost = createKeys({ dir, log: quiet });
  assert.equal(lost.check('kitchen', token), null);
  lost.issue('new', { now: 102 });
  assert.equal(fs.readdirSync(dir).filter((f) => f.startsWith('board-keys.json.corrupt-')).length, 2);
});
