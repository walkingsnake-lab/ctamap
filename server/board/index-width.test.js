'use strict';
// The board router: two-panel (128-wide) boards (contract "Width").
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { normalize } = require('./arrivals');
const {
  quiet, serve, morseJson, fakeWeather, fakeTracker, post,
} = require('./test-helpers/board-server');

test('width: w=128 on update and select makes a wide board (cols 128); no w is 64', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const s = await serve({ tracker: fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  // A 64 board's payload is as before: no cols.
  let b = (await s.req('/board/update?b=home', h)).body;
  assert.equal('cols' in b, false);
  assert.equal(s.store.get('home').cols, undefined);
  // Two panels: the same request says so, and its own payload carries it.
  const v = s.store.get('home').v;
  b = (await s.req('/board/update?b=home&w=128', h)).body;
  assert.equal(b.cols, 128);
  assert.equal(s.store.get('home').cols, 128);
  assert.equal(s.store.get('home').v, v, 'the width is no settings change');
  // Transit for the width: Morse's Red Line reaches the Loop, so the split
  // (the default), inbound | outbound, with no station line.
  assert.equal(b.view, 'split');
  assert.deepEqual(b.halves, ['INBOUND', 'OUTBOUND']);
  assert.deepEqual(b.rows.map((r) => [r.h, r.lbl]), [[0, '95TH'], [1, 'HOWARD']]);
  assert.equal(b.header, null);
  const J0 = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await s.req('/board/secret123/api/state?b=home', J0('POST', { wideLayout: 'rows' }));
  b = (await s.req('/board/update?b=home&w=128', h)).body;
  assert.deepEqual([b.view, 'halves' in b, b.rows[1].lbl, b.rows[0].t.length], ['dest', false, '95TH/DAN RYAN', 5]);
  // Off the transit screen, the halves go with the rest of its section.
  await s.req('/board/secret123/api/state?b=home', J0('POST', { wideLayout: 'split' }));
  assert.equal('halves' in (await s.req('/board/update?b=home&w=128&s=ticker', h)).body, false);
  // The simulator, the control page's renders and the board list know it.
  assert.equal((await s.req('/board/secret123/api/update?b=home')).body.cols, 128);
  const png = await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&screen=transit&scale=2`);
  assert.equal(Buffer.from(await png.arrayBuffer()).readUInt32BE(16), 256); // 128 px * scale 2
  assert.equal((await s.req('/board/secret123/api/boards')).body.find((x) => x.id === 'home').cols, 128);
  // Select answers for the width too.
  b = (await s.req('/board/select?b=home&s=weather&w=128', { method: 'POST', ...h })).body;
  assert.equal(b.cols, 128);
  // Radar: the wide board asks for the 128-wide crops.
  assert.equal(s.radar.wants[s.radar.wants.length - 1], true);
  assert.equal((await s.req('/board/update?b=home&w=128&s=weather', h)).body.radar.wide, 1);
  // Back on one panel (a board set up again): no w. Its payload
  // is 64 at once; so soon after the last change (two boards on one ID?)
  // the saved width waits, then follows.
  b = (await s.req('/board/update?b=home', h)).body;
  assert.equal('cols' in b, false);
  assert.equal(s.store.get('home').cols, 128, 'not saved yet');
  b = (await s.req('/board/update?b=home&w=128', h)).body;
  assert.equal(b.cols, 128);
  const realNow = Date.now;
  Date.now = () => realNow() + 601 * 1000;
  try { b = (await s.req('/board/update?b=home', h)).body; } finally { Date.now = realNow; }
  assert.equal('cols' in b, false);
  assert.equal(s.store.get('home').cols, undefined, 'settled: saved');
  assert.equal('cols' in (await s.req('/board/secret123/api/boards')).body.find((x) => x.id === 'home'), false);
  // Only 128 is wide; the phone can't set it.
  await s.req('/board/update?b=home&w=96', h);
  assert.equal(s.store.get('home').cols, undefined);
  const J = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await s.req('/board/secret123/api/state?b=home', J('POST', { cols: 128 }))).status, 400);
  await s.close();
});

test('width: two panels show the full station name unless the phone set one', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const J = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await s.req('/board/secret123/api/state?b=home', J({ station: { mapid: '41280' } }));
  // The ticker's header comes with the ticker's section (s=ticker).
  const names = async (q) => [(await s.req(`/board/update?b=home${q}`, h)).body.header, (await s.req(`/board/update?b=home${q}&s=ticker`, h)).body.tickerHeader];
  assert.deepEqual(await names(''), ['JEFF PARK', 'JEFF PARK']);
  assert.deepEqual(await names('&w=128'), ['JEFFERSON PARK', 'JEFFERSON PARK']);
  assert.equal(s.store.get('home').station.name, 'JEFF PARK', 'the saved name stays the 64 one');
  // A name of the phone's own shows on both widths.
  await s.req('/board/secret123/api/state?b=home', J({ station: { mapid: '41280', name: 'JEFF PK' } }));
  assert.deepEqual(await names('&w=128'), ['JEFF PK', 'JEFF PK']);
  // The control page's list carries both.
  const st = (await s.req('/board/secret123/api/stations')).body.find((x) => x.mapid === '41280');
  assert.deepEqual([st.short, st.wide], ['JEFF PARK', 'JEFFERSON PARK']);
  await s.close();
});

test('width: wide boards get the week, 24 hours, the next sun time, and notop with the top bar off', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const post = (body) => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const upd = async (w) => (await s.req(`/board/update?b=home&s=weather&hk=skyline:peek${w ? '&w=128' : ''}`, h)).body;
  await post({ weather: { kind: 'rain' } });
  s.store.update('home', { screen: 'weather', wxView: '5day' });
  let b = await upd(false);
  assert.equal(b.radar.wx.days.length, 5);
  assert.equal('week' in b.radar.wx || 'sun' in b.radar.wx || 'notop' in b.radar.wx, false, 'a 64 board gets the 64 fields only');
  assert.equal('week' in b.pv, false);
  b = await upd(true);
  assert.equal(b.radar.wx.days.length, 5, 'the 64 days stay, for firmware without the week');
  assert.equal(b.radar.wx.week.length, 7);
  assert.deepEqual(Object.keys(b.radar.wx.week[0]).sort(), ['d', 'hi', 'icon', 'lo']);
  assert.equal(b.pv.week.length, 7);
  assert.equal(b.pv.hours24.length, 8, 'the peek chooser gets both');
  assert.ok(['rise', 'set'].includes(b.radar.wx.sun.k));
  assert.equal(b.radar.wx.notop, undefined);
  s.store.update('home', { wxView: 'hourly', wxTop: false });
  b = await upd(true);
  assert.equal(b.radar.wx.week, undefined);
  assert.equal(b.radar.wx.hours24.length, 8);
  assert.deepEqual(Object.keys(b.radar.wx.hours24[0]).sort(), ['h', 'icon', 'p', 't']);
  assert.equal(b.radar.wx.notop, 1);
  await post({});
  await s.close();
});

test('width: wide transit gets the warning\'s end (warn.until) and alert words; a 64 board neither', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const s = await serve({ tracker: fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now }) });
  const post = (body) => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const upd = async (w) => (await s.req(`/board/update?b=home&s=transit${w ? '&w=128' : ''}`, h)).body;
  s.store.update('home', { screen: 'transit', wideLayout: 'rows' });
  await post({ lines: ['RD'], warn: { kind: 'tor', lvl: 'warning' }, weather: { kind: 'clear' } });
  let b = await upd(false);
  assert.deepEqual(b.warn, { kind: 'tor', lvl: 'warning' }, 'the 64 warning is unchanged');
  assert.ok(b.rows.every((r) => r.aw === undefined));
  b = await upd(true);
  assert.ok(b.warn.until > now && b.warn.until <= Math.floor(Date.now() / 1000) + 600, 'a test warning ends with the test');  // the clock may tick past `now` mid-test
  assert.ok(b.rows.some((r) => r.aw === 'MAJOR DELAYS'), 'test alerts read MAJOR DELAYS');
  await post({});
  await s.close();
});

test('width: wide day/night gets its spot on the 4.5° map and sunrise/sunset; wide Seventies gets the temperature', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const wx = parse(om);
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(wx) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const ALL = 'skyline:seventies:analog:daynight';
  const get = async (w) => (await s.req(`/board/update?b=home&hk=${ALL}${w ? '&w=128' : ''}`, h)).body;
  s.store.update('home', { screen: 'clock', clockFace: 'daynight' });
  let b = await get(false);
  assert.equal('hw' in b.dn || 'sr' in b.dn || 'ss' in b.dn, false, 'a 64 board gets the 64 fields only');
  b = await get(true);
  assert.deepEqual(b.dn.here, [16, 7]);
  assert.deepEqual(b.dn.hw, [20, 9], 'Morse (42.008 N, 87.666 W) on the 4.5° map');
  assert.ok(wx.sunrise && wx.sunset);
  assert.equal(b.dn.sr, wx.sunrise);
  assert.equal(b.dn.ss, wx.sunset);
  assert.equal(b.cwx, undefined);
  s.store.update('home', { clockFace: 'seventies' });
  b = await get(true);
  assert.deepEqual(Object.keys(b.cwx).sort(), ['icon', 'temp']);
  assert.equal(b.dn, undefined);
  s.store.setCols('home', 64);
  assert.equal((await get(false)).cwx, undefined, 'Seventies at 64 has no temperature');
  await s.close();
});

test('width: without weather, wide day/night works out today\'s sunrise and sunset; the skyline still follows the sun', async () => {
  const { tzOffset } = require('./time');
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async () => (await s.req('/board/update?b=home&hk=skyline:seventies:analog:daynight&w=128', h)).body;
  s.store.update('home', { screen: 'clock', clockFace: 'daynight' });
  const b = await get();
  assert.ok(b.dn.sr != null && b.dn.ss != null, 'sunrise and sunset without WeatherAPI');
  const day = (t) => Math.floor((t + tzOffset(t)) / 86400);
  assert.equal(day(b.dn.sr), day(now), 'today\'s sunrise');
  assert.equal(day(b.dn.ss), day(now), 'today\'s sunset');
  const len = b.dn.ss - b.dn.sr;
  assert.ok(len > 9 * 3600 && len < 15.5 * 3600, `Chicago day length ${len / 3600} h`);
  s.store.update('home', { clockFace: 'skyline' });
  const sk = (await s.req('/board/update?b=home&hk=skyline', h)).body.skyline;
  assert.ok(sk && sk.face === 'skyline' && Array.isArray(sk.sky), 'a sky for the time of day, not none');
  await s.close();
});

test('width: without NWS a wide board\'s 5-day view gets days3 (today and two more), not the week', async () => {
  const { parse } = require('./weather');
  const om = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(parse(om)) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { screen: 'weather', wxView: '5day' });
  const wide = (await s.req('/board/update?b=home&hk=skyline&w=128', h)).body;
  assert.equal(wide.radar.wx.week, undefined);
  assert.deepEqual(wide.radar.wx.days3.map((x) => x.d), ['SUNDAY', 'MONDAY', 'TUESDAY']);
  const narrow = (await s.req('/board/update?b=home&hk=skyline', h)).body;
  assert.equal(narrow.radar.wx.days3, undefined, 'a 64 board keeps its 5-day');
  await s.close();
});

test('width: the word clock goes only to wide boards that draw it; the analog accent is sent as cacc', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const HK = 'skyline:seventies:analog:daynight:gradient:digits:daydate:words:peek';
  const get = async (q) => (await s.req(`/board/update?b=home&${q}`, h)).body;
  s.store.update('home', { screen: 'clock', clockFace: 'words' });
  assert.equal((await get(`hk=${HK}&w=128`)).cface, 'words');
  assert.equal((await get(`hk=${HK.replace(':words', '')}&w=128`)).cface, 'skyline', 'firmware without it gets the skyline');
  let b = await get(`hk=${HK}`);
  assert.equal(b.cface, 'skyline', 'a 64 board gets the skyline');
  assert.equal(b.knob.vars[2].includes('words'), false, 'and no WORDS on the knob');
  b = await get(`hk=${HK}&w=128`);
  assert.equal(b.knob.vars[2].includes('words'), true);
  s.store.update('home', { clockFace: 'analog' });
  b = await get(`hk=${HK}&w=128`);
  assert.equal(b.cacc, undefined, 'amber is the default: no cacc');
  assert.equal(b.pv.cacc, undefined);
  s.store.update('home', { analogAccent: 'mint' });
  b = await get(`hk=${HK}&w=128`);
  assert.equal(b.cacc, '#2fe08a');
  assert.equal(b.pv.cacc, '#2fe08a', 'the peek chooser draws the analog face with it too');
  s.store.update('home', { clockFace: 'gradient' });
  assert.equal((await get(`hk=${HK}&w=128`)).cacc, undefined, 'other faces leave it out');
  // Digit color: big digits and day/date only; white (the default) sends nothing.
  s.store.update('home', { clockFace: 'digits' });
  b = await get(`hk=${HK}`);
  assert.equal(b.cdig, undefined);
  assert.equal(b.pv.cdig, undefined);
  s.store.update('home', { digitColor: 'coral' });
  b = await get(`hk=${HK}`);
  assert.deepEqual([b.cdig, b.pv.cdig], ['#ff5a4e', '#ff5a4e']);
  s.store.update('home', { clockFace: 'daydate' });
  assert.equal((await get(`hk=${HK}`)).cdig, '#ff5a4e');
  s.store.update('home', { clockFace: 'analog' });
  assert.equal((await get(`hk=${HK}`)).cdig, undefined, 'other faces leave it out');
  b = await get('hk=skyline:analog:peek');
  assert.equal(b.pv.cdig, undefined, 'firmware without either face gets no cdig');
  // Digit shadow: big digits only, the digit color's partner; on by default, off sends nothing.
  s.store.update('home', { clockFace: 'digits', digitColor: 'white' });
  b = await get(`hk=${HK}`);
  assert.deepEqual([b.cdig, b.cshd, b.pv.cshd], [undefined, '#3a4a78', '#3a4a78'], 'white digits, slate shadow');
  s.store.update('home', { digitShadow: false });
  b = await get(`hk=${HK}`);
  assert.deepEqual([b.cshd, b.pv.cshd], [undefined, undefined], 'off');
  s.store.update('home', { digitShadow: true });
  s.store.update('home', { digitColor: 'amber' });
  b = await get(`hk=${HK}`);
  assert.deepEqual([b.cdig, b.cshd, b.pv.cshd], ['#ffb000', '#a82c00', '#a82c00']);
  s.store.update('home', { clockFace: 'daydate' });
  b = await get(`hk=${HK}`);
  assert.deepEqual([b.cdig, b.cshd, b.pv.cshd], ['#ffb000', undefined, '#a82c00'], 'day/date has no shadow; the chooser still gets it for big digits');
  b = await get('hk=skyline:analog:peek');
  assert.equal(b.pv.cshd, undefined, 'firmware without big digits gets no cshd');
  await s.close();
});
