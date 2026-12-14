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
  assert.deepEqual([...used].sort(), ['brightness', 'cap', 'overlay', 'palette', 'rotate', 'speed', 'view', 'view_min']);
});

test('the page lists the simulator\'s palettes, in the firmware\'s order', () => {
  const { loadSim } = require('./sim');
  const want = Object.entries(loadSim().PALS).filter(([id]) => id !== 'cover').map(([, p]) => [p.name, p.css.join(',')]);
  const got = JSON.parse(page().match(/^const PALETTES = (\[.*\]);$/m)[1]);
  assert.deepEqual(got, want);
  assert.equal(got.length, 17);
});

test('the page uses the API paths and sends the X-Frame header on posts', () => {
  const html = page();
  for (const p of ['/api/state', '/api/set', '/api/save']) assert.ok(html.includes(`'${p}'`), p);
  assert.ok(/'X-Frame': '1'/.test(html));
});

test('the page fits the firmware: small, self-contained, safe to embed', () => {
  const html = page();
  assert.ok(html.length < 16000, `${html.length} bytes`);
  assert.ok(!html.includes(')FRAMEPAGE"'), 'would end the C++ raw string');
  const outside = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(outside, ['https://fonts.googleapis.com/css2?family=Jersey+20&display=swap']);   // the one thing it may load, with a fallback
});

// ---- the page's script, run against a stand-in page and the firmware's own settings code

const vm = require('vm');
const { compile, CXX, skipWithout } = require('./cxx');
const { sources } = require('./helpers');
const skip = skipWithout(CXX, 'no C++ compiler');

// A board: the dump tool's `api` scene applies a post with the real field rules.
function board() {
  const b = { form: '', saved: null, patch: {}, posts: [] };
  b.api = (posted) => {
    const r = spawnSync(compile('dump.cpp', sources()), ['api', b.form, posted, b.saved ?? b.form], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const [form, json] = r.stdout.split('\n');
    b.form = form;
    if (b.saved === null) b.saved = form;
    return Object.assign(JSON.parse(json), { dirty: form !== b.saved }, b.patch);
  };
  return b;
}

// Just enough of a page for the script: elements by id, children, attributes.
function el(id) {
  return { id, children: [], attrs: {}, style: {}, className: '', textContent: '', value: '', checked: false, disabled: false, title: '',
    append(...c) { this.children.push(...c); }, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
    blurred: 0, blur() { this.blurred++; } };
}
function openPage(b) {
  const els = {}, timers = [], pending = [];
  const document = { activeElement: null, getElementById: (id) => (els[id] = els[id] || el(id)), createElement: () => el('') };
  // Each request waits until the test lets it through (or fails it), in any order.
  const fetch = (path, opt = {}) => new Promise((resolve, reject) => pending.push({ path, opt, go(canned) {
    if (canned) return resolve({ ok: true, json: async () => canned });
    if (opt.method === 'POST') {
      b.posts.push({ path, body: opt.body, headers: opt.headers });
      if (path === '/api/save') { b.saved = b.form; return resolve({ ok: true, json: async () => b.api('') }); }
      return resolve({ ok: true, json: async () => b.api(opt.body) });
    }
    resolve({ ok: true, json: async () => b.api('') });
  }, fail() { reject(new Error('down')); } }));
  const ctx = { document, fetch, AbortController, Option: function (text, value) { return Object.assign(el(''), { textContent: text, value: String(value) }); },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {}, encodeURIComponent, Number, Math, String, Error, Promise };
  new vm.Script(page().match(/<script>\n([\s\S]*?)<\/script>/)[1], { filename: 'page.js' }).runInNewContext(ctx);
  const settle = () => new Promise((r) => setImmediate(() => setImmediate(r)));
  return { els, timers, pending, document, settle, async next() { pending.shift().go(); await settle(); } };
}
const pressed = (p) => p.els.views.children.map((b) => b.attrs['aria-pressed']);

test('the page shows the frame\'s state when it loads', { skip }, async () => {
  const p = openPage(board());
  assert.equal(p.pending[0].path, '/api/state');
  await p.next();
  assert.equal(p.els.status.textContent, 'Showing Nebula, Nebula palette. 31 fps.');
  assert.deepEqual(pressed(p), ['true', 'false', 'false', 'false', 'false', 'false']);
  assert.equal(JSON.stringify([p.els.rotate.checked, p.els.mins.value, p.els.pals.children.map((b) => b.attrs['aria-pressed']).indexOf('true'), p.els.overlay.checked, p.els.capval.textContent, p.els.brightval.textContent, p.els.speed.value]), JSON.stringify([true, 10, 0, false, '1.6 A', '100%', 100]));
  assert.equal(p.els.saved.textContent, '');
  assert.equal(p.els.pals.children.length, 17);
  assert.ok(p.timers.some((t) => t.ms === 2000), 'the next poll is scheduled');
});

test('tapping a view posts it with the X-Frame header and shows it', { skip }, async () => {
  const b = board(), p = openPage(b);
  await p.next();
  p.els.views.children[2].onclick();
  await p.next();
  assert.equal(JSON.stringify(b.posts), JSON.stringify([{ path: '/api/set', body: 'view=2', headers: { 'X-Frame': '1', 'Content-Type': 'application/x-www-form-urlencoded' } }]));
  assert.equal(pressed(p)[2], 'true');
  assert.equal(p.els.saved.textContent, 'Not saved yet');
});

test('every control posts its field; Save stores and says so', { skip }, async () => {
  const b = board(), p = openPage(b);
  await p.next();
  p.els.rotate.onchange({ target: { checked: false } }); await p.next();
  p.els.mins.onchange({ target: Object.assign(p.els.mins, { value: '25' }) }); await p.next();
  p.els.pals.children[3].onclick(); await p.next();
  assert.equal(p.els.pals.children[3].attrs['aria-pressed'], 'true');
  p.els.overlay.onchange({ target: { checked: true } }); await p.next();
  p.els.speed.onchange({ target: Object.assign(p.els.speed, { value: '50' }) }); await p.next();
  p.els.bright.oninput({ target: { value: '40' } });
  assert.equal(p.els.brightval.textContent, '40%');
  p.els.bright.onchange({ target: Object.assign(p.els.bright, { value: '40' }) }); await p.next();
  p.els.cap.oninput({ target: { value: '0.8' } });
  assert.equal(p.els.capval.textContent, '0.8 A');
  p.els.cap.onchange({ target: Object.assign(p.els.cap, { value: '0.8' }) }); await p.next();
  assert.equal(b.form, 'view=0&rotate=0&view_min=25&palette=3&overlay=1&cap=0.8&brightness=40&speed=50');
  assert.ok(p.els.mins.blurred && p.els.cap.blurred && p.els.bright.blurred, 'used controls let go, so they follow the frame again');
  assert.equal(p.els.status.textContent, 'Showing Nebula, Ocean palette. 31 fps.');
  p.els.save.onclick(); await p.next();
  assert.equal(b.saved, b.form);
  assert.equal(p.els.saved.textContent, 'Saved');
});

test('a reply from before a change does not overwrite it', { skip }, async () => {
  const b = board(), p = openPage(b);
  await p.next();
  p.timers.pop().fn();                               // the next poll goes out...
  const poll = p.pending.shift();
  const old = b.api('');                             // ...and the board answers it with the state as it was
  p.els.views.children[4].onclick();                 // then a tap
  await p.next();
  assert.equal(pressed(p)[4], 'true');
  poll.go(old);                                      // the old poll's reply arrives late
  await p.settle();
  assert.equal(pressed(p)[4], 'true');
});

test('an unreachable frame says so, and the page recovers', { skip }, async () => {
  const p = openPage(board());
  p.pending.shift().fail(); await p.settle();
  assert.equal(p.els.status.textContent, 'Can’t reach the frame.');
  p.timers.pop().fn();
  await p.next();
  assert.equal(p.els.status.textContent, 'Showing Nebula, Nebula palette. 31 fps.');
});

test('the Clock button is off until the frame has the time', { skip }, async () => {
  const b = board(); b.patch = { time_ok: false };
  const p = openPage(b);
  await p.next();
  assert.equal(p.els.views.children[5].disabled, true);
  assert.equal(p.els.views.children[0].disabled, false);
  b.patch = {};
  p.timers.pop().fn(); await p.next();
  assert.equal(p.els.views.children[5].disabled, false);
});
