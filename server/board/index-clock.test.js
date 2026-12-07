'use strict';
// The board router: capability-gated screens: clock faces, announce, the peek chooser, cloud strips.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  FULL, serve, fakeWeather, fakeTracker, fetchRaw, post,
} = require('./test-helpers/board-server');

test('clock screen: only for boards whose firmware draws it (hk=skyline); the skyline section rides with it', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const w = parse({ ...om, current: { ...om.current, cloud: 30 } });
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async (q = '') => (await s.req('/board/update?b=home' + q, h)).body;
  s.store.update('home', { screen: 'clock' });

  // No capability reported yet: transit instead, no CLOCK on the knob.
  let b = await get();
  assert.equal(b.screen, 'transit');
  assert.equal(b.for, 'transit');
  assert.equal(b.skyline, undefined);
  assert.deepEqual(b.knob.ring, ['transit', 'weather', 'cycle']);
  assert.equal((await get('&s=clock')).for, 'transit', 'a press asking for clock gets transit too');

  // The S3 firmware reports it can draw the skyline.
  await s.req('/board/version?b=home&hu=60&hk=skyline', h);
  b = await get();
  assert.equal(b.screen, 'clock');
  assert.equal(b.for, 'clock');
  assert.equal(b.rows, undefined, 'transit sections stay home');
  assert.deepEqual(b.knob, { ring: ['transit', 'weather', 'clock', 'cycle'], at: 2 });
  assert.equal(b.skyline.face, 'skyline');
  assert.equal(b.skyline.st, 'partly');
  assert.equal(b.skyline.temp, 63);
  assert.ok(Array.isArray(b.skyline.sky) && b.skyline.sky.length >= 2);
  assert.equal(b.skyline.wat.length, 3);
  assert.deepEqual([b.skyline.wheel, b.skyline.rip, b.skyline.twk, b.skyline.fall], [30000, 500, 1, 200], 'motion defaults');
  // The board's skyline settings reach the payload; hiding the temperature sends none.
  s.store.update('home', { wheelSpeed: 'off', rippleSpeed: 'fast', twinkle: false, rainSpeed: 'slow', showTemp: false });
  b = await get();
  assert.deepEqual([b.skyline.wheel, b.skyline.rip, b.skyline.twk, b.skyline.fall, b.skyline.temp], [0, 250, 0, 400, null]);
  s.store.update('home', { showTemp: true });
  // A later report without hk (e.g. older firmware after a rollback) turns it off again.
  await s.req('/board/version?b=home&hu=90', h);
  assert.equal((await get()).screen, 'transit');

  // The simulator's copy keeps the screen and the whole payload.
  const full = (await s.req(FULL)).body;
  assert.equal(full.screen, 'clock');
  assert.equal(full.skyline.face, 'skyline');
  await s.close();
});

test('health keeps the S3 firmware\'s whole capability list, so the simulator draws the board\'s clock face', async () => {
  // The firmware's own list (app.h CAPS), longer than the 64 characters other health fields allow.
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'firmware-s3', 'ctaboard', 'src', 'app.h'), 'utf8');
  const caps = src.match(/CAPS = "([^"]+)"/)[1];
  assert.ok(caps.length > 64, 'the case this test is for');
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { screen: 'clock', clockFace: 'gradient' });
  await s.req(`/board/version?b=home&hu=60&hk=${caps}`, h);
  assert.deepEqual((await s.req('/board/secret123/api/health')).body.home.caps, caps.split(':'));
  const full = (await s.req(FULL)).body;
  assert.equal(full.screen, 'clock');
  assert.equal(full.cface, 'gradient', 'not the skyline fallback');
  // Still only capability names: anything else is dropped.
  await s.req('/board/version?b=home&hu=70&hk=skyline:<b>', h);
  assert.deepEqual((await s.req('/board/secret123/api/health')).body.home.caps, undefined);
  await s.close();
});

test('clock screen: other screens leave the skyline out; the knob can choose CLOCK', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(parse(om)) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  await s.req('/board/version?b=home&hu=60&hk=skyline', h);
  assert.equal((await s.req('/board/update?b=home', h)).body.skyline, undefined);
  const r = await s.req('/board/select?b=home&s=clock', { method: 'POST', headers: { 'X-Board-Token': 'tok' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.screen, 'clock');
  assert.equal(r.body.skyline.st, 'clear', 'the fixture: sunny, 0% cloud');
  assert.equal(s.store.get('home').screen, 'clock');
  await s.close();
});

test('clock screen, seventies face: only for firmware that reports it; others keep the skyline', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(parse(om)) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { screen: 'clock', clockFace: 'seventies' });
  // Firmware with the skyline only: the skyline face, with its section.
  let b = (await s.req('/board/update?b=home&hk=skyline', h)).body;
  assert.equal(b.screen, 'clock');
  assert.equal(b.cface, 'skyline');
  assert.equal(b.skyline.face, 'skyline');
  // Firmware with the seventies face: no skyline section to parse.
  b = (await s.req('/board/update?b=home&hk=skyline:seventies', h)).body;
  assert.equal(b.cface, 'seventies');
  assert.equal(b.skyline, null);
  const sel = await s.req('/board/select?b=home&s=clock&hk=skyline:seventies', { method: 'POST', headers: { 'X-Board-Token': 'tok' } });
  assert.equal(sel.body.cface, 'seventies');
  // Other screens leave cface out.
  s.store.update('home', { screen: 'transit' });
  assert.equal((await s.req('/board/update?b=home&hk=skyline:seventies', h)).body.cface, undefined);
  // Back to the skyline face.
  s.store.update('home', { screen: 'clock', clockFace: 'skyline' });
  b = (await s.req('/board/update?b=home&hk=skyline:seventies', h)).body;
  assert.equal(b.cface, 'skyline');
  assert.equal(b.skyline.face, 'skyline');
  await s.close();
});

test('clock screen, big digits and day/date faces: sent only to firmware that draws them, with no face sections', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async (hk) => (await s.req(`/board/update?b=home&hk=${hk}`, h)).body;
  for (const face of ['digits', 'daydate']) {
    s.store.update('home', { screen: 'clock', clockFace: face });
    assert.equal((await get('skyline:seventies:analog:daynight:gradient')).cface, 'skyline', `${face}: older firmware keeps the skyline`);
    const b = await get('skyline:seventies:analog:daynight:gradient:digits:daydate');
    assert.equal(b.cface, face);
    assert.equal(b.skyline, null, 'no skyline drawing');
    assert.equal(b.cwx, undefined);
    assert.equal(b.dn, undefined);
    assert.equal(b.steady, undefined, 'the colon blinks by default');
  }
  s.store.update('home', { colonBlink: false });
  assert.equal((await get('skyline:digits:daydate')).steady, undefined, 'only the big digits face');
  s.store.update('home', { clockFace: 'digits' });
  assert.equal((await get('skyline:digits:daydate')).steady, true, 'Blinking colon off: steady');
  await s.close();
});

test('clock screen, analog and day/night faces: their sections, only for firmware that draws them', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(parse(om)) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async (hk) => (await s.req(`/board/update?b=home&hk=${hk}`, h)).body;
  const ALL = 'skyline:seventies:analog:daynight';
  s.store.update('home', { screen: 'clock', clockFace: 'analog' });
  let b = await get('skyline');
  assert.equal(b.cface, 'skyline', 'older firmware keeps the skyline');
  assert.equal(b.cwx, undefined);
  b = await get(ALL);
  assert.equal(b.cface, 'analog');
  assert.equal(b.skyline, null);
  assert.deepEqual(Object.keys(b.cwx).sort(), ['icon', 'temp']);
  assert.equal(typeof b.cwx.temp, 'number');
  assert.equal(b.dn, undefined);
  s.store.update('home', { clockFace: 'daynight' });
  b = await get(ALL);
  assert.equal(b.cface, 'daynight');
  assert.equal(b.cwx, undefined);
  assert.ok(Number.isInteger(b.dn.dec) && Math.abs(b.dn.dec) <= 235, 'declination in tenths of a degree');
  assert.ok(Number.isInteger(b.dn.lon) && b.dn.lon >= -1800 && b.dn.lon <= 1800);
  assert.ok(Math.abs(b.dn.t - now) < 5);
  assert.deepEqual(b.dn.here, [16, 7], 'Morse (42.008 N, 87.666 W) on the 5.625° map');
  s.store.update('home', { clockFace: 'gradient' });
  assert.equal((await get(ALL)).cface, 'skyline', 'the gradient needs its own capability');
  b = await get(ALL + ':gradient');
  assert.equal(b.cface, 'gradient');
  assert.equal(b.ginv, undefined, 'cut-out digits by default');
  s.store.update('home', { gradInvert: true });
  assert.equal((await get(ALL + ':gradient')).ginv, true);
  assert.equal(b.dn, undefined);
  assert.equal(b.cwx, undefined);
  s.store.update('home', { screen: 'transit' });
  b = await get(ALL);
  assert.equal(b.dn, undefined, 'other screens leave it out');
  await s.close();
});

test('clock screen: decided per request from the update\'s own hk, so it never flaps', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(parse(om)) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { screen: 'clock' });
  // No health report at all (e.g. right after a server restart): the update's hk is enough.
  let b = (await s.req('/board/update?b=home&hk=skyline', h)).body;
  assert.equal(b.screen, 'clock');
  assert.deepEqual(b.knob.ring, ['transit', 'weather', 'clock', 'cycle']);
  // Another board under the same ID reports health without hk: the S3's own requests still get clock.
  await s.req('/board/version?b=home&hu=60', h);
  for (let i = 0; i < 5; i++) assert.equal((await s.req('/board/update?b=home&hk=skyline', h)).body.screen, 'clock');
  assert.equal((await s.req('/board/update?b=home', h)).body.screen, 'transit', 'a board without hk gets transit');
  // A button press asking for clock, and the knob choosing it.
  assert.equal((await s.req('/board/update?b=home&hk=skyline&s=clock', h)).body.for, 'clock');
  const sel = await s.req('/board/select?b=home&s=clock&hk=skyline', { method: 'POST', headers: { 'X-Board-Token': 'tok' } });
  assert.equal(sel.body.screen, 'clock');
  await s.close();
});

test('cloud strips: the board fetches one by id with its token; the simulator by its path', async () => {
  const s = await serve();
  const h = { headers: { 'X-Board-Token': 'tok' } };
  assert.equal((await fetchRaw(s, '/board/sky/o1?b=home')).status, 401);
  const ok = await fetchRaw(s, '/board/sky/o1?b=home', h);
  assert.equal(ok.status, 200);
  assert.equal(ok.bytes.length, 1664);
  assert.match(ok.headers.get('cache-control'), /immutable/);
  assert.equal((await fetchRaw(s, '/board/sky/zz?b=home', h)).status, 404);
  const sim = await fetchRaw(s, '/board/secret123/api/sky/p1');
  assert.equal(sim.status, 200);
  assert.equal(sim.bytes.length, 1664);
  await s.close();
});

test('announce screen: only for firmware that reports it (hk=...:announce); the msg section rides with it', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async (q = '') => (await s.req('/board/update?b=home' + q, h)).body;
  s.store.update('home', { screen: 'announce', msg: { text: 'Dinner at 7\nbring wine', style: 'type' } });

  // Firmware without it: transit, no ANNOUNCE on the knob, no msg.
  let b = await get('&hk=skyline');
  assert.equal(b.screen, 'transit');
  assert.equal(b.msg, undefined);
  assert.deepEqual(b.knob.ring, ['transit', 'weather', 'clock', 'cycle']);
  assert.equal((await get('&hk=skyline&s=announce')).for, 'transit', 'a press asking for announce gets transit too');

  b = await get('&hk=skyline:seventies:announce');
  assert.equal(b.screen, 'announce');
  assert.equal(b.for, 'announce');
  assert.equal(b.rows, undefined, 'transit sections stay home');
  assert.deepEqual(b.knob, { ring: ['transit', 'weather', 'clock', 'announce', 'cycle'], at: 3 });
  assert.deepEqual(b.msg, { id: s.store.get('home').msg.id, style: 'type', lines: ['Dinner at 7', 'bring wine'] });
  // Other screens leave it out; the simulator's copy keeps it.
  s.store.update('home', { screen: 'transit' });
  assert.equal((await get('&hk=skyline:seventies:announce')).msg, undefined);
  assert.equal((await s.req(FULL)).body.msg.style, 'type');

  // The knob can choose ANNOUNCE.
  const sel = await s.req('/board/select?b=home&s=announce&hk=skyline:seventies:announce', { method: 'POST', headers: { 'X-Board-Token': 'tok' } });
  assert.equal(sel.status, 200);
  assert.equal(sel.body.screen, 'announce');
  assert.equal(sel.body.msg.lines.length, 2);

  // No message yet: the board gets msg null (its call to action).
  s.store.update('home', { msg: null });
  assert.equal((await get('&hk=announce')).msg, null);
  await s.close();
});

test('announce: the control page sets the message; a message that does not fit is a 400', async () => {
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) }) });
  const post = (body) => s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify(body) });
  let r = await post({ msg: { text: 'Yay!', style: 'big' }, screen: 'announce' });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.msg.text, r.body.screen], ['Yay!', 'announce']);
  r = await post({ msg: { text: 'Hooray for everyone', style: 'big' } });
  assert.equal(r.status, 400);
  assert.match(r.body.detail, /doesn't fit the big style/);
  // A wide board (cols 128) takes messages that fit its width, laid out across both panels.
  s.store.setCols('home', 128);
  r = await post({ msg: { text: 'Welcome home', style: 'big' } });
  assert.equal(r.status, 200);
  const wide = await s.req('/board/update?b=home&w=128&hk=announce', { headers: { 'X-Board-Token': 'tok' } });
  assert.deepEqual([wide.body.cols, wide.body.msg.lines, wide.body.msg.x3], [128, ['Welcome home'], undefined]);
  r = await post({ msg: { text: 'Go Cubs', style: 'big' } });
  assert.equal((await s.req('/board/update?b=home&w=128&hk=announce', { headers: { 'X-Board-Token': 'tok' } })).body.msg.x3, 1);
  // sim.png draws it on request.
  const png = await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&screen=announce&scale=1`);
  assert.equal(png.status, 200);
  assert.equal(png.headers.get('content-type'), 'image/png');
  await s.close();
});

test('peek: firmware that draws the peek chooser gets every section, each variant\'s data and the knob\'s variants', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(parse(om)) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const HK = 'skyline:seventies:analog:daynight:gradient:announce:peek';
  s.store.update('home', { screen: 'transit', clockFace: 'analog', msg: { text: 'Hi', style: 'note' } });
  const res = await s.req(`/board/update?b=home&hk=${HK}`, h);
  const b = res.body;
  assert.equal(b.for, 'transit');
  // Every screen's sections, not just the shown one's.
  for (const k of ['rows', 'ticker', 'msg', 'cface']) assert.ok(k in b, k);
  assert.ok(b.radar.timeBox, 'the whole radar section');
  // Every variant's data: both forecast layouts and each face.
  assert.ok('days' in b.pv && 'hours' in b.pv);
  assert.equal(b.pv.skyline.face, 'skyline');
  assert.equal(b.pv.cwx.temp, b.cwx.temp);
  assert.deepEqual(Object.keys(b.pv.dn).sort(), ['dec', 'here', 'lon', 't']);
  assert.equal(b.pv.ginv, undefined, 'gradient not inverted');
  assert.deepEqual(b.knob, {
    ring: ['transit', 'weather', 'clock', 'announce', 'cycle'], at: 0,
    vars: [['transit', 'ticker'], ['now', '5day', 'hourly', 'radar'], ['skyline', 'seventies', 'analog', 'daynight', 'gradient'], [], []],
    sel: [0, 0, 2, 0, 0],
  });
  // Only the faces the firmware draws.
  const less = (await s.req('/board/update?b=home&hk=skyline:peek', h)).body;
  assert.deepEqual(less.knob.vars[2], ['skyline']);
  assert.equal(less.pv.dn, undefined);
  // The knob picks a variant with its category.
  const sel = await s.req(`/board/select?b=home&s=clock&v=daynight&hk=${HK}`, { method: 'POST', headers: { 'X-Board-Token': 'tok' } });
  assert.equal(sel.status, 200);
  assert.deepEqual([sel.body.screen, sel.body.cface, sel.body.knob.sel[2]], ['clock', 'daynight', 3]);
  assert.ok('rows' in sel.body, 'still every section');
  assert.equal((await s.req(`/board/select?b=home&s=clock&v=nixie&hk=${HK}`, { method: 'POST', headers: { 'X-Board-Token': 'tok' } })).status, 400);
  // Boards without peek are unchanged: sections, no pv, no variants.
  const old = (await s.req('/board/update?b=home&hk=skyline', h)).body;
  assert.equal(old.pv, undefined);
  assert.deepEqual(Object.keys(old.knob), ['ring', 'at']);
  await s.close();
});

test('skyline: a 128 board\'s glitter path is decided for the wide outline, a 64 board\'s for its own', async (t) => {
  // Oct 31, 2026, the half hour before sunset: on the 64 the low sun is behind St. Regis; on the 128 it sets 64 px
  // further right, where it shows between the towers for some of those minutes.
  const start = Date.parse('2026-10-31T22:15:00Z');
  t.mock.timers.enable({ apis: ['Date'], now: start });
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const w = parse({ ...om, current: { ...om.current, cloud: 0, condition: { ...om.current.condition, code: 1000 } } });
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: start / 1000 }), weather: fakeWeather(w) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { screen: 'clock' });
  await s.req('/board/version?b=home&hu=60&hk=skyline', h);
  await s.req('/board/update?b=two&w=128', h);
  await s.req('/board/version?b=two&hu=60&hk=skyline&w=128', h);
  let differ = 0, seen = 0;
  for (let m = 0; m <= 30; m++) {
    t.mock.timers.setTime(start + m * 60000);
    const a = (await s.req('/board/update?b=home', h)).body, b = (await s.req('/board/update?b=two&w=128', h)).body;
    assert.equal(b.cols, 128);
    assert.equal(a.skyline.face, 'skyline');
    if (a.skyline.sun) assert.deepEqual({ ...b.skyline.sun, x: 0 }, { ...a.skyline.sun, x: 0 }, 'the same sun (its column may differ: the wide board keeps it off its seams)');
    if (a.skyline.sun) seen++;
    if (!!a.skyline.gl !== !!b.skyline.gl) differ++;
  }
  assert.ok(seen > 10, 'the sun was up');
  assert.ok(differ > 0, 'the wide board decides its own glitter path');
});
