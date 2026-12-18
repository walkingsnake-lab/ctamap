'use strict';
// The board router (server/board/index.js): auth, routes, the control API, /board/update basics, screen modes, and when the pollers are asked. Topic files: index-*.test.js; harness: test-helpers/board-server.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize } = require('./arrivals');
const {
  quiet, fakeMlb, FULL, serve, morseJson, fakeRadar, fakeTracker, post,
} = require('./test-helpers/board-server');

test('ping needs no token', async () => {
  const s = await serve();
  const r = await s.req('/board/ping');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: 1 });
  assert.equal(r.headers.get('cache-control'), 'no-store');
  await s.close();
});

test('version requires the token and a known board', async () => {
  const s = await serve();
  assert.equal((await s.req('/board/version?b=home')).status, 401);
  assert.equal((await s.req('/board/version?b=home', { headers: { 'X-Board-Token': 'nope' } })).status, 401);
  const unknown = await s.req('/board/version?b=nope', { headers: { 'X-Board-Token': 'tok' } });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.err, 'unknown_board');
  const ok = await s.req('/board/version?b=home', { headers: { 'X-Board-Token': 'tok' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.v, 1);
  assert.ok(Math.abs(ok.body.now - Date.now() / 1000) < 5);
  await s.close();
});

test('update: the board gets only the shown screen\'s sections; a button press asks for its screen', async () => {
  const now = Math.floor(Date.now() / 1000);
  const radar = { on: true, frames: ['40100-1'], ft: [now], timeBox: [40, 0, 24, 22], split: false };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), radar: fakeRadar(radar) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async (q = '') => (await s.req('/board/update?b=home' + q, h)).body;
  let b = await get(); // transit (auto, no game)
  assert.equal(b.for, 'transit');
  assert.ok('rows' in b && 'view' in b);
  assert.ok(!('ticker' in b) && !('mlb' in b));
  assert.deepEqual(b.radar, { on: true, visit: null }); // not the weather screen: just `on`
  for (const k of ['v', 'now', 'tzo', 'screen', 'bright', 'warn', 'anim']) assert.ok(k in b, k);
  b = await get('&s=ticker'); // a button press on the board
  assert.equal(b.for, 'ticker');
  assert.ok('ticker' in b && 'tickerHeader' in b && !('rows' in b));
  b = await get('&s=weather');
  assert.deepEqual(b.radar.frames, []); // raining, but conditions stay conditions
  assert.ok(!('rows' in b) && !('ticker' in b));
  b = await get('&s=bogus');
  assert.equal(b.for, 'transit');
  await s.close();
});

test('health rides on the version check and shows on the control API', async () => {
  const s = await serve();
  const h = { headers: { 'X-Board-Token': 'tok' } };
  assert.deepEqual((await s.req('/board/secret123/api/health')).body, {});
  await s.req('/board/version?b=home', h); // no health fields: nothing stored
  assert.deepEqual((await s.req('/board/secret123/api/health')).body, {});
  await s.req('/board/version?b=home&hu=3600&hb=1100&ho=2&hf=5&hr=1&hm=26000&hl=4032&hw=-61&he=radar:MemoryError', h);
  let r = (await s.req('/board/secret123/api/health')).body.home;
  assert.deepEqual({ ...r, at: 0, since: 0 }, {
    at: 0, since: 0, uptime: 3600, budget: 1100, oom: 2, fails: 5, reconnects: 1, memFree: 26000, largestBlock: 4032, rssi: -61,
    lastError: 'radar:MemoryError', minMem: 26000, restarts: 0, lastRestart: null,
  });
  // A light sensor's reading (lux).
  await s.req('/board/version?b=home&hu=3700&hb=1100&ho=2&hf=5&hr=1&ha=0.42', h);
  assert.equal((await s.req('/board/secret123/api/health')).body.home.lux, 0.42);
  // Uptime going backwards is a restart; the lowest free memory is kept;
  // an error string that isn't plain letters is dropped.
  await s.req('/board/version?b=home&hu=30&hb=1000&ho=0&hf=0&hr=0&hm=28000&he=%3Cscript%3E', h);
  r = (await s.req('/board/secret123/api/health')).body.home;
  assert.equal(r.restarts, 1);
  assert.equal(r.minMem, 26000);
  assert.equal(r.lastError, undefined);
  assert.ok(Math.abs(r.lastRestart - (Date.now() / 1000 - 30)) < 5);
  // A crash reload: what started the run and the crash that ended the last
  // one. The crash stays through a later restart that wasn't one.
  await s.req('/board/version?b=home&hu=5&hs=SUPERVISOR_RELOAD&hc=MemoryError:player:312:quiet_ms', h);
  r = (await s.req('/board/secret123/api/health')).body.home;
  assert.equal(r.restarts, 2);
  assert.equal(r.started, 'SUPERVISOR_RELOAD');
  assert.equal(r.lastCrash, 'MemoryError:player:312:quiet_ms');
  await s.req('/board/version?b=home&hu=2&hs=POWER_ON&hc=%3Cx%3E', h);
  r = (await s.req('/board/secret123/api/health')).body.home;
  assert.equal(r.started, 'POWER_ON');
  assert.equal(r.lastCrash, 'MemoryError:player:312:quiet_ms');
  // Hardware and firmware build; anything but plain letters is dropped.
  await s.req('/board/version?b=home&hu=60&hd=adafruit_matrixportal_s3&hv=a1b2c3d_dirty', h);
  r = (await s.req('/board/secret123/api/health')).body.home;
  assert.equal(r.hardware, 'adafruit_matrixportal_s3');
  assert.equal(r.firmware, 'a1b2c3d_dirty');
  await s.req('/board/version?b=home&hu=61&hv=a%20b', h);
  r = (await s.req('/board/secret123/api/health')).body.home;
  assert.equal(r.firmware, undefined);
  await s.close();
});

test('without BOARD_TOKEN, board endpoints are open', async () => {
  const s = await serve({ token: '' });
  assert.equal((await s.req('/board/version?b=home')).status, 200);
  await s.close();
});

test('control API reads and updates state; a phone change bumps the version', async () => {
  const s = await serve();
  const all = await s.req('/board/secret123/api/state');
  assert.equal(all.status, 200);
  assert.ok(all.body.boards.home);

  const upd = await s.req('/board/secret123/api/state?b=home', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ screen: 'ticker' }),
  });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.screen, 'ticker');

  const v = await s.req('/board/version?b=home', { headers: { 'X-Board-Token': 'tok' } });
  assert.equal(v.body.v, 2);
  await s.close();
});

test('control API rejects bad input with 400', async () => {
  const s = await serve();
  const bad = await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: '{"screen":"buses"}' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.err, 'invalid');
  const notJson = await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: 'nope' });
  assert.equal(notJson.status, 400);
  await s.close();
});

test('wrong control path, missing control path, and unknown routes are 404', async () => {
  const s = await serve();
  assert.equal((await s.req('/board/secret124/api/state')).status, 404);
  assert.equal((await s.req('/board/nothing')).status, 404);
  await s.close();
  const off = await serve({ controlPath: '' });
  assert.equal((await off.req('/board/secret123/api/state')).status, 404);
  await off.close();
});

test('a control path that collides with an endpoint disables control', async () => {
  const s = await serve({ controlPath: 'ping' });
  assert.deepEqual((await s.req('/board/ping')).body, { ok: 1 });
  assert.equal((await s.req('/board/ping/api/state')).status, 404);
  await s.close();
});

test('wrong methods get 405', async () => {
  const s = await serve();
  assert.equal((await s.req('/board/ping', { method: 'POST' })).status, 405);
  assert.equal((await s.req('/board/secret123/api/state', { method: 'DELETE' })).status, 405);
  await s.close();
});

test('raw arrivals capture passes the upstream body through, behind the control path', async () => {
  const calls = [];
  const capture = {
    rawArrivals: async (mapid) => { calls.push(mapid); return { status: 200, body: '{"ctatt":{"errCd":"0"}}' }; },
  };
  const s = await serve({ capture });
  const r = await s.req('/board/secret123/api/raw/arrivals?mapid=40100');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ctatt: { errCd: '0' } });
  assert.deepEqual(calls, ['40100']);
  assert.equal((await s.req('/board/secret123/api/raw/arrivals?mapid=99999')).status, 400);
  assert.equal((await s.req('/board/wrong/api/raw/arrivals?mapid=40100')).status, 404);
  assert.deepEqual(calls, ['40100']);
  await s.close();
});

test('raw arrivals capture reports upstream failures as 502', async () => {
  const s = await serve({ capture: { rawArrivals: async () => { throw new Error('timeout'); } } });
  const r = await s.req('/board/secret123/api/raw/arrivals?mapid=40100');
  assert.equal(r.status, 502);
  assert.equal(r.body.err, 'upstream');
  await s.close();
});

test('update: auth, unknown board, and no Train Tracker data yet', async () => {
  const s = await serve({ tracker: fakeTracker(null), mlb: fakeMlb([{ id: 7, st: 'pre', start: 1, away: {}, home: {} }]) });
  assert.equal((await s.req('/board/update?b=home')).status, 401);
  assert.equal((await s.req('/board/update?b=Bad_ID', { headers: { 'X-Board-Token': 'tok' } })).status, 404);
  assert.equal((await s.req('/board/update?b=home', { headers: { 'X-Board-Token': 'tok' } })).status, 200);
  // Everything but the trains still works; transit says NO DATA.
  const r = await s.req(FULL);
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.age, r.body.stale, r.body.rows, r.body.ticker], [null, 1, [], []]);
  s.store.update('home', { screen: 'baseball' });
  assert.equal((await s.req(FULL)).body.mlb.games.length, 1);
  await s.close();
});

test('update: arrivals older than 3 minutes are stale; the times themselves are unchanged', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const at = (fetchedAt) => fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  let s = await serve({ tracker: at(now - 170) });
  let b = (await s.req(FULL)).body;
  assert.equal(b.stale, 0);
  const fresh = b.rows;
  await s.close();
  s = await serve({ tracker: at(now - 190) });
  b = (await s.req(FULL)).body;
  assert.equal(b.stale, 1);
  assert.deepEqual(b.rows.map((r) => r.s), fresh.map((r) => r.s));
  await s.close();
});

test('update: payload shape for the default Morse board', async () => {
  const now = Math.floor(Date.now() / 1000);
  // Shift the Morse fixture so its arrivals are in the future relative to now.
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const tracker = fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now - 7 });
  const s = await serve({ tracker });
  const r = await s.req(FULL);
  assert.equal(r.status, 200);
  const b = r.body;
  assert.deepEqual(tracker.asked, ['40100']);
  assert.equal(b.v, 1);
  assert.ok(Math.abs(b.now - now) < 5);
  assert.ok(b.tzo === -5 * 3600 || b.tzo === -6 * 3600);
  assert.ok(b.age >= 7 && b.age < 12);
  assert.equal(b.screen, 'transit');
  assert.equal(b.bright, 100);
  assert.equal(b.header, 'MORSE');
  assert.deepEqual(b.rows.map((x) => x.lbl), ['HOWARD', '95TH']);
  assert.equal(b.ticker.length, 6);
  assert.equal(b.wx, null);
  assert.equal(b.radar.on, false);
  // The skyline (the clock screen's section, drawn for the time of day even
  // without weather) reaches a board only on the clock screen (sections).
  const { skyline, ...rest } = b;
  assert.equal(skyline.face, 'skyline');
  assert.ok(JSON.stringify(rest).length < 1200, `payload ${JSON.stringify(rest).length} bytes`);
  await s.close();
});

test('update: speed settings and ticker fill are sent as anim (ms) and tickerFill', async () => {
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  let b = (await s.req(FULL)).body;
  assert.deepEqual(b.anim, { pageHold: 8000, slide: 1200, radarFrame: 500, radarHold: 4000, game: 60 });
  assert.equal(b.tickerFill, 55);
  s.store.update('home', { tickerHold: 5, tickerSlide: 800, radarFrame: 700, radarHold: 2, gameEvery: 90, tickerFill: 40 });
  b = (await s.req(FULL)).body;
  assert.deepEqual(b.anim, { pageHold: 5000, slide: 800, radarFrame: 700, radarHold: 2000, game: 90 });
  assert.equal(b.tickerFill, 40);
  await s.close();
});

test('update: boot=1 keeps the screen and brightness (Off too) and bumps v; settings flow through', async () => {
  const tracker = fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) });
  const s = await serve({ tracker });
  s.store.update('home', { screen: 'ticker', bright: 'off', showHeader: false });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  let b = (await s.req(FULL)).body;
  assert.equal(b.screen, 'ticker');
  assert.equal(b.bright, 0);
  assert.equal(b.header, null);
  assert.equal(b.tickerHeader, 'MORSE');   // the ticker header ignores the toggle
  assert.deepEqual(b.rows, []);
  b = (await s.req('/board/update?b=home&boot=1', h)).body;
  assert.equal(b.screen, 'ticker');
  assert.equal(b.bright, 0); // Off stays off through a restart
  assert.equal(b.v, 3);
  await s.close();
});

test('control page is served at the secret path, with a trailing-slash redirect', async () => {
  const s = await serve({ tracker: fakeTracker(null) });
  const base = `http://127.0.0.1:${s.port}`;
  const page = await fetch(`${base}/board/secret123/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(await page.text(), /apple-mobile-web-app-capable/);
  const bare = await fetch(`${base}/board/secret123?b=home`, { redirect: 'manual' });
  assert.equal(bare.status, 301);
  assert.equal(bare.headers.get('location'), '/board/secret123/?b=home');
  assert.equal((await fetch(`${base}/board/wrong/`)).status, 404);
  await s.close();
});

test('destinations: every destination the lines can show, plus live and chosen ones', async () => {
  const live = [{ ln: 'RD', dest: 'Howard' }, { ln: 'RD', dest: 'Granville' }];
  const s = await serve({ tracker: fakeTracker({ arrivals: live, fetchedAt: 0 }) });
  // Belmont: Purple's rush-only Linden/Loop are offered even with none running.
  const b = await s.req('/board/secret123/api/destinations?b=home&mapid=41320');
  assert.equal(b.status, 200);
  assert.deepEqual(b.body.map((d) => d.key), ['RD:Howard', 'RD:95th', 'BR:Kimball', 'BR:Loop', 'PR:Linden', 'PR:Loop', 'RD:Granville']);
  assert.deepEqual(b.body[0], { key: 'RD:Howard', ln: 'RD', name: 'Howard', live: 1 });
  assert.equal(b.body[1].live, 0);
  // Howard: trains ending at Howard aren't offered.
  const h = await s.req('/board/secret123/api/destinations?mapid=40900');
  assert.ok(!h.body.some((d) => d.name === 'Howard' && !d.live));
  assert.ok(h.body.some((d) => d.key === 'YL:Skokie'));
  // A chosen row is kept even if it isn't a usual destination.
  s.store.update('home', { rows: ['RD:Howard', 'RD:Loyola'] });
  const m = await s.req('/board/secret123/api/destinations?b=home&mapid=40100');
  assert.ok(m.body.some((d) => d.key === 'RD:Loyola'));
  assert.equal((await s.req('/board/secret123/api/destinations?mapid=1')).status, 400);
  await s.close();
});

test('changing the station resets the destination filter unless rows are sent too', async () => {
  const s = await serve({ tracker: fakeTracker(null) });
  s.store.update('home', { rows: ['RD:Howard'] });
  s.store.update('home', { station: { mapid: '40100' } }); // same station: kept
  assert.deepEqual(s.store.get('home').rows, ['RD:Howard']);
  s.store.update('home', { station: { mapid: '41320' } });
  assert.deepEqual(s.store.get('home').rows, []);
  s.store.update('home', { station: { mapid: '40100' }, rows: ['RD:95th'] });
  assert.deepEqual(s.store.get('home').rows, ['RD:95th']);
  await s.close();
});

test('Night mode: its screen in the window, every day; Off is a dark panel; a choice holds until it ends', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { tzOffset } = require('./time');
  const m = Math.floor((((now + tzOffset(now)) % 86400) + 86400) % 86400 / 60); // Chicago minute now
  const at = (d) => (((m + d) % 1440) + 1440) % 1440;
  const state = { on: true, frames: ['40100-1'], ft: [now], timeBox: [40, 0, 24, 22], split: false };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), radar: fakeRadar(state, {}) });
  const post = (body) => s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify(body) });
  const get = async () => (await s.req(FULL)).body;
  const h = { headers: { 'X-Board-Token': 'tok' } };
  // Off by default (11 PM to 6 AM, a dark panel, when turned on).
  const d = s.store.get('home');
  assert.deepEqual([d.night, d.nightFrom, d.nightTo, d.nightScreen], [false, 1380, 360, 'off']);
  let b = await get();
  assert.deepEqual([b.screen, b.night], ['transit', undefined]);
  // Rain nearby is gone: no visit, no frames off the weather screen, its settings refused.
  assert.deepEqual([b.radar.visit, b.radar.frames], [null, []]);
  for (const bad of [{ wxVisit: 'rain' }, { radarEvery: 4 }, { radarFor: 60 }]) assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await s.req('/board/secret123/api/rain?b=home', { method: 'POST', body: '{"hold":null}' })).status, 404);
  // A window that holds now, across midnight or not: the night screen.
  assert.equal((await post({ night: true, nightFrom: at(-60), nightTo: at(60), nightScreen: 'clock' })).status, 200);
  b = (await s.req('/board/update?b=home&hk=skyline', h)).body;
  assert.equal(b.screen, 'clock');
  const end = now - (now % 60) + 60 * 60; // nightTo, an hour from this minute
  assert.ok(Math.abs(b.night - end) <= 60, `ends at ${b.night}, want about ${end}`);
  assert.equal(s.store.get('home').screen, 'transit', 'the chosen screen is kept');
  // The knob ring follows the screen shown.
  assert.equal(b.knob.ring[b.knob.at], 'clock');
  // Outside the window: the chosen screen.
  await post({ nightFrom: at(60), nightTo: at(120) });
  assert.deepEqual([(await get()).screen, (await get()).night], ['transit', undefined]);
  // Same From and To: never.
  await post({ nightFrom: at(0), nightTo: at(0) });
  assert.equal((await get()).night, undefined);
  // Off: the chosen screen on a dark panel, the brightness setting untouched
  // (a light sensor too: no `ab`, so the knob can wake it).
  await post({ nightFrom: at(-60), nightTo: at(60), nightScreen: 'off' });
  b = await get();
  assert.deepEqual([b.screen, b.bright, b.ab], ['transit', 0, null]);
  assert.equal(s.store.get('home').bright, 'auto');
  // The knob's first turn selects (the S3 wakes a panel at 0 that way): the
  // choice holds until the window ends, then the night comes back the next day.
  b = (await s.req('/board/select?b=home&s=weather', { method: 'POST', ...h })).body;
  assert.deepEqual([b.screen, b.night], ['weather', undefined]);
  assert.ok(b.bright > 0);
  const hold = s.store.get('home').nightHold;
  assert.ok(Math.abs(hold - end) <= 60, `held till ${hold}`);
  assert.equal((await get()).screen, 'weather');
  // A screen chosen on the phone holds too; changing the night settings drops the hold.
  await post({ nightScreen: 'clock' });
  assert.equal(s.store.get('home').nightHold, undefined);
  assert.equal((await get()).night > now, true);
  await post({ screen: 'ticker' });
  assert.deepEqual([(await get()).screen, typeof s.store.get('home').nightHold], ['ticker', 'number']);
  // Choosing outside the window sets no hold.
  await post({ nightFrom: at(60), nightTo: at(120) });
  await post({ screen: 'transit' });
  assert.equal(s.store.get('home').nightHold, undefined);
  // Validation.
  for (const bad of [{ night: 1 }, { nightFrom: 1440 }, { nightTo: -1 }, { nightFrom: 1.5 }, { nightScreen: 'radar' }]) assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
  await s.close();
});

test('select: the knob sets a category and gets the new screen\'s update back', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = (method = 'POST') => ({ method, headers: { 'X-Board-Token': 'tok' } });
  assert.equal((await s.req('/board/select?b=home&s=weather', { method: 'POST' })).status, 401);
  assert.equal((await s.req('/board/select?b=home&s=weather', h('GET'))).status, 405);
  assert.equal((await s.req('/board/select?b=nope&s=weather', h())).status, 404);
  const bad = await s.req('/board/select?b=home&s=baseball', h());
  assert.equal(bad.status, 400);
  assert.match(bad.body.detail, /transit, weather, cycle/);
  assert.equal((await s.req('/board/select?b=home&s=sports', h())).status, 400, 'sports is phone-only');
  // Every update carries the ring and the chosen screen's place on it.
  let b = (await s.req('/board/update?b=home', h('GET'))).body;
  assert.deepEqual(b.knob, { ring: ['transit', 'weather', 'cycle'], at: 0 });
  const v = b.v;
  b = (await s.req('/board/select?b=home&s=weather', h())).body;
  assert.deepEqual([b.screen, b.for, b.knob.at, b.v], ['weather', 'weather', 1, v + 1]);
  assert.ok(b.radar && !('rows' in b), 'only the weather sections');
  assert.equal(s.store.get('home').screen, 'weather');
  b = (await s.req('/board/select?b=home&s=transit', h())).body;
  assert.deepEqual([b.screen, b.knob.at], ['transit', 0]);
  assert.ok('rows' in b && !('mlb' in b));
  // CYCLE opens the Cycle (screen 'auto').
  assert.equal((await s.req('/board/select?b=home&s=cycle', h())).status, 200);
  assert.equal(s.store.get('home').screen, 'auto');
  // A board that's off: any knob choice turns it back on (Auto).
  s.store.update('home', { bright: 'off' });
  await s.req('/board/select?b=home&s=transit', h());
  assert.equal(s.store.get('home').bright, 'auto');
  // Baseball chosen on the phone: the knob opens on TRANSIT.
  s.store.update('home', { screen: 'baseball' });
  assert.equal((await s.req('/board/update?b=home', h('GET'))).body.knob.at, 0);
  await s.close();
});

test('set: the knob menu turns the panel off or switches the unit, and gets the update back', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const h = (method = 'POST') => ({ method, headers: { 'X-Board-Token': 'tok' } });
  assert.equal((await s.req('/board/set?b=home&k=off', { method: 'POST' })).status, 401);
  assert.equal((await s.req('/board/set?b=home&k=off', h('GET'))).status, 405);
  assert.equal((await s.req('/board/set?b=nope&k=off', h())).status, 404);
  for (const q of ['k=bright&v=50', 'k=unit', 'k=unit&v=K', 'k=screen&v=weather', '']) {
    assert.equal((await s.req(`/board/set?b=home&${q}`, h())).status, 400, q);
  }
  // Only firmware with the menu is told the unit.
  let b = (await s.req('/board/update?b=home', h('GET'))).body;
  assert.ok(!('tu' in b));
  b = (await s.req('/board/update?b=home&hk=peek:menu', h('GET'))).body;
  assert.equal(b.tu, 'F');
  const v = b.v;
  b = (await s.req('/board/set?b=home&k=unit&v=C&hk=peek:menu', h())).body;
  assert.deepEqual([b.tu, b.v, b.screen, b.for], ['C', v + 1, 'transit', 'transit']);
  assert.equal(s.store.get('home').tempUnit, 'C');
  b = (await s.req('/board/set?b=home&k=unit&v=F&hk=peek:menu', h())).body;
  assert.equal(b.tu, 'F');
  // Off is the phone's Off: brightness 0 and no auto brightness; a knob choice wakes it.
  b = (await s.req('/board/set?b=home&k=off&hk=peek:menu', h())).body;
  assert.deepEqual([b.bright, b.ab == null], [0, true]);
  assert.equal(s.store.get('home').bright, 'off');
  await s.req('/board/select?b=home&s=transit', h());
  assert.equal(s.store.get('home').bright, 'auto');
  await s.close();
});

test('a new board ID registers itself on its first update, as a copy of home', async () => {
  const s = await serve();
  const T = { headers: { 'X-Board-Token': 'tok' } };
  await s.req('/board/secret123/api/state?b=home', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ station: { mapid: '40380' }, tickerHold: 12 }) });
  // Without the token nothing is created.
  assert.equal((await s.req('/board/update?b=office')).status, 401);
  assert.equal(s.store.get('office'), null);
  // The version check alone doesn't create a board.
  assert.equal((await s.req('/board/version?b=office', T)).status, 404);
  const r = await s.req('/board/update?b=office', T);
  assert.equal(r.status, 200);
  const office = s.store.get('office');
  assert.deepEqual([office.station.mapid, office.tickerHold, office.v, office.bright], ['40380', 12, 1, 'auto']);
  // From then on the two boards are independent.
  await s.req('/board/secret123/api/state?b=office', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ station: { mapid: '40100' } }) });
  assert.equal(s.store.get('home').station.mapid, '40380');
  assert.equal(s.store.get('office').station.mapid, '40100');
  await s.close();
});

test('control API: list, add (copy or defaults), label, and delete boards', async () => {
  const s = await serve();
  const J = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await s.req('/board/secret123/api/state?b=home', J('POST', { station: { mapid: '40380' }, label: 'Kitchen' }));
  let r = await s.req('/board/secret123/api/boards');
  assert.deepEqual(r.body, [{ id: 'home', label: 'Kitchen', station: 'CLARK/LAKE', mapid: '40380', screen: 'transit', fw: 'stable', seen: null, sports: true }]);
  r = await s.req('/board/secret123/api/boards', J('POST', { id: 'desk', from: 'home', label: 'Desk' }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((b) => [b.id, b.label, b.mapid]), [['home', 'Kitchen', '40380'], ['desk', 'Desk', '40380']]);
  r = await s.req('/board/secret123/api/boards', J('POST', { id: 'bare' }));
  assert.equal(r.body[2].mapid, '40100'); // defaults: Morse
  for (const bad of [{ id: 'desk' }, { id: 'Bad ID' }, { id: 'x', from: 'nope' }, { id: 'y', label: 'x'.repeat(25) }]) {
    assert.equal((await s.req('/board/secret123/api/boards', J('POST', bad))).status, 400, JSON.stringify(bad));
  }
  // Copy settings onto an existing board; its name stays.
  r = await s.req('/board/secret123/api/boards/copy?b=bare&from=home', { method: 'POST' });
  assert.deepEqual([r.status, r.body.station.mapid, r.body.label, r.body.v], [200, '40380', '', 2]);
  assert.equal((await s.req('/board/secret123/api/boards/copy?b=bare&from=bare', { method: 'POST' })).status, 400);
  assert.equal((await s.req('/board/secret123/api/boards/copy?b=nope&from=home', { method: 'POST' })).status, 404);
  // Seen after a version check.
  await s.req('/board/version?b=desk', { headers: { 'X-Board-Token': 'tok' } });
  r = await s.req('/board/secret123/api/boards');
  assert.ok(r.body.find((b) => b.id === 'desk').seen > 0);
  // Delete; the last board stays.
  assert.equal((await s.req('/board/secret123/api/boards?b=desk', { method: 'DELETE' })).status, 200);
  assert.equal((await s.req('/board/secret123/api/boards?b=desk', { method: 'DELETE' })).status, 404);
  assert.equal((await s.req('/board/secret123/api/boards?b=bare', { method: 'DELETE' })).status, 200);
  r = await s.req('/board/secret123/api/boards?b=home', { method: 'DELETE' });
  assert.equal(r.status, 400);
  assert.match(r.body.detail, /only board/);
  assert.equal((await s.req('/board/secret123/api/boards', { method: 'PUT' })).status, 405);
  await s.close();
});

test('Train Tracker is asked only while a board shows the transit family; the rest read the cache', async () => {
  const now = Math.floor(Date.now() / 1000);
  const tracker = fakeTracker({ arrivals: [], fetchedAt: now });
  const s = await serve({ tracker });
  const H = { headers: { 'X-Board-Token': 'tok' } };
  // An S3 that draws the clock and announce screens (hk).
  const asks = async (q) => {
    const before = tracker.asked.length;
    if (q.startsWith('/board/update')) q += '&hk=skyline:announce';
    assert.equal((await s.req(q, H)).status, 200);
    return tracker.asked.length > before;
  };
  s.store.update('home', { screen: 'transit' });
  assert.equal(await asks('/board/update?b=home'), true);
  s.store.update('home', { screen: 'clock' });
  assert.equal(await asks('/board/update?b=home'), false);
  assert.ok(tracker.peeked.length > 0, 'the last arrivals still ride along');
  assert.equal(await asks('/board/update?b=home&s=transit'), true, 'a button press asking for transit');
  assert.equal(await asks('/board/update?b=home&s=ticker'), true);
  s.store.update('home', { screen: 'auto', cycle: ['clock', 'weather'] });
  assert.equal(await asks('/board/update?b=home'), false);
  s.store.update('home', { cycle: ['transit', 'weather'] });
  assert.equal(await asks('/board/update?b=home'), true, 'trains take a Cycle turn');
  // The phone's simulator always asks (it previews any screen).
  s.store.update('home', { screen: 'weather' });
  assert.equal(await asks('/board/update?b=home'), false);
  assert.equal(await asks('/board/secret123/api/update?b=home'), true);
  // A board that can't draw its screen shows transit, so it asks: a board
  // that reports no capabilities (no hk) on the clock, or a Cycle of screens it can't draw.
  s.store.update('home', { screen: 'clock' });
  const noCaps = async () => { const before = tracker.asked.length; await s.req('/board/update?b=home', H); return tracker.asked.length > before; };
  assert.equal(await noCaps(), true, 'a board with no capabilities on the clock shows transit');
  s.store.update('home', { screen: 'auto', cycle: ['clock', 'announce'] });
  assert.equal(await noCaps(), true, 'a Cycle it can draw none of');
  assert.equal(await asks('/board/update?b=home'), false, 'the same Cycle on an S3 that draws them');
  // The knob choosing transit asks, in the select's own answer.
  const before = tracker.asked.length;
  assert.equal((await s.req('/board/select?b=home&s=transit', { method: 'POST', ...H })).status, 200);
  assert.ok(tracker.asked.length > before);
  await s.close();
});

test('night mode: a dark panel or a clock overnight asks Train Tracker nothing', async () => {
  const tracker = fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) });
  const s = await serve({ tracker });
  const H = { headers: { 'X-Board-Token': 'tok' } };
  // A window covering the whole day, so it's on whenever the test runs.
  const S3 = '/board/update?b=home&hk=skyline:announce';
  s.store.update('home', { screen: 'transit', night: true, nightFrom: 0, nightTo: 1439, nightScreen: 'off' });
  await s.req(S3, H);
  s.store.update('home', { nightScreen: 'clock' });
  await s.req(S3, H);
  assert.deepEqual(tracker.asked, []);
  // A board with no capabilities draws no clock: its night clock is transit, so it asks.
  await s.req('/board/update?b=home', H);
  assert.equal(tracker.asked.length, 1);
  s.store.update('home', { night: false });
  await s.req(S3, H);
  assert.equal(tracker.asked.length, 2);
  await s.close();
});

test('tkm: a 64 board whose firmware draws the ticker\'s lowercase m gets the longer names', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = [{ ln: 'GR', dest: 'Ashl/63', full: 'Ashland/63rd', known: true, dir: 5, t: now + 300, s: 0, rn: '101' }];
  const s = await serve({ tracker: fakeTracker({ arrivals, fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  // Firmware from before draws `min`: the name cut to the 32 px beside it.
  let b = (await s.req('/board/update?b=home&s=ticker', h)).body;
  assert.deepEqual(b.ticker.map((x) => x.d), ['Ashl/6']);
  b = (await s.req('/board/update?b=home&s=ticker&hk=skyline:peek', h)).body;
  assert.deepEqual(b.ticker.map((x) => x.d), ['Ashl/6']);
  // With the capability: fitted to 41 px. No payload field goes with it.
  b = (await s.req('/board/update?b=home&s=ticker&hk=peek:tkm', h)).body;
  assert.deepEqual(b.ticker.map((x) => x.d), ['Ashl/63']);
  assert.equal('tkm' in b, false);
  // Two panels: the full name.
  b = (await s.req('/board/update?b=home&s=ticker&hk=peek:tkm&w=128', h)).body;
  assert.deepEqual(b.ticker.map((x) => x.d), ['Ashland/63rd']);
  // A health report with the capability, then a rollback to a build
  // without it: the request's own list wins, so the name is cut again.
  await s.req('/board/version?b=home&hk=peek:tkm&hu=60&hm=100000', h);
  b = (await s.req('/board/update?b=home&s=ticker&hk=peek', h)).body;
  assert.deepEqual(b.ticker.map((x) => x.d), ['Ashl/6']);
  // No list at all (the simulator, the control page): the last report's.
  await s.req('/board/version?b=home&hk=peek:tkm&hu=120&hm=100000', h);
  b = (await s.req('/board/update?b=home&s=ticker', h)).body;
  assert.deepEqual(b.ticker.map((x) => x.d), ['Ashl/63']);
  await s.close();
});
