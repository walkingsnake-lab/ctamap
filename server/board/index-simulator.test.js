'use strict';
// The board router: the simulator page and its test modes (preview, test radar, alerts, weather, demo arrivals).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { normalize } = require('./arrivals');
const {
  quiet, FULL, serve, morseJson, fakeWeather, fakeTracker, post,
} = require('./test-helpers/board-server');

test('simulator page, PNG frames, and update proxy live under the control path', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const s = await serve({ tracker: fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now }) });
  const page = await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Board simulator/);
  const png = await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&screen=ticker&scale=4`);
  assert.equal(png.headers.get('content-type'), 'image/png');
  const buf = Buffer.from(await png.arrayBuffer());
  assert.equal(buf.subarray(1, 4).toString(), 'PNG');
  assert.equal(buf.readUInt32BE(16), 256); // 64 px * scale 4
  const upd = await s.req('/board/secret123/api/update?b=home');
  assert.equal(upd.status, 200);
  assert.equal(upd.body.header, 'MORSE');
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/wrong/sim`)).status, 404);
  await s.close();
});

test('simulator: station list and previewing another station without changing the board', async () => {
  const tracker = fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) });
  const s = await serve({ tracker });
  const list = await s.req('/board/secret123/api/stations');
  assert.equal(list.status, 200);
  assert.ok(list.body.length > 100);
  assert.ok(list.body.some((x) => x.mapid === '40100' && x.desc === 'Morse (Red Line)' && x.name === 'Morse' && x.lines.join() === 'RD'));
  const prev = await s.req('/board/secret123/api/update?b=home&mapid=40850');
  assert.equal(prev.body.header, 'HW LIBRARY');
  assert.deepEqual(tracker.asked, ['40850']);
  assert.equal(s.store.get('home').station.mapid, '40100'); // board unchanged
  assert.equal((await s.req('/board/secret123/api/update?b=home&mapid=99999')).status, 400);
  const png = await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&mapid=40850`);
  assert.equal(png.status, 200);
  await s.close();
});

test('simulator serves draw.js and the assets it runs on', async () => {
  const s = await serve({ tracker: fakeTracker(null) });
  const js = await fetch(`http://127.0.0.1:${s.port}/board/secret123/draw.js`);
  assert.equal(js.headers.get('content-type'), 'application/javascript');
  assert.match(await js.text(), /BoardDraw/);
  const assets = await s.req('/board/secret123/sim-assets.json');
  assert.ok(assets.body.fonts.small['65']); // 'A'
  assert.ok(assets.body.icons.ICONS.sun);
  assert.equal(assets.body.glyphs.CLOCK, 0xe006);
  await s.close();
});

test('simulator preview: header and weather toggles without changing the board', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const w = parse(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8')));
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w) });
  let b = (await s.req('/board/secret123/api/update?b=home')).body;
  assert.equal(b.header, 'MORSE');
  assert.ok(b.wx);
  b = (await s.req('/board/secret123/api/update?b=home&header=0&weather=0')).body;
  assert.equal(b.header, null);
  assert.equal(b.wx, null);
  assert.equal(s.store.get('home').showHeader, true); // board unchanged
  assert.equal(s.store.get('home').showWeather, true);
  s.store.update('home', { showHeader: false });
  assert.equal((await s.req('/board/secret123/api/update?b=home&header=1')).body.header, 'MORSE');
  // Radar corner preview: rtime=0 shows the temperature, board unchanged.
  assert.equal(b.radar.showTime, true);
  const r = (await s.req('/board/secret123/api/update?b=home&rtime=0')).body.radar;
  assert.equal(r.showTime, false);
  assert.equal(r.temp, Math.round(w.temp));
  assert.equal(s.store.get('home').radarTime, true);
  // Radar clock now and conditions: sent only when set.
  assert.equal(r.clock, undefined);
  assert.equal(r.cond, undefined);
  s.store.update('home', { radarClock: 'now', radarCond: true });
  const r2 = (await s.req('/board/secret123/api/update?b=home')).body.radar;
  assert.deepEqual([r2.clock, r2.cond, r2.showTime], ['now', true, true]);
  assert.equal(r2.rb, undefined);
  s.store.update('home', { radarBright: 60 });
  assert.equal((await s.req('/board/secret123/api/update?b=home')).body.radar.rb, 60);
  const png = await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&header=1&weather=0`);
  assert.equal(png.status, 200);
  await s.close();
});

test('simulator test radar: a recorded storm or snowstorm loops at the board station, frames served by id', async () => {
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const post = async (body) => {
    const r = await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  assert.equal((await post({ radar: 'hail' })).status, 400);
  s.store.update('home', { wxView: 'radar' }); // the loop shows on the radar view only
  const r = (await post({ radar: 'storm' })).body;
  assert.equal(r.radar, 'storm');
  let b = (await s.req(FULL)).body;
  assert.equal(b.radar.on, true);
  assert.equal(b.radar.frames.length, 6);
  assert.deepEqual(b.radar.ft.map((t, i) => (i ? t - b.radar.ft[i - 1] : 0)), [0, 360, 360, 360, 360, 360]);
  const frames = [];
  for (const id of b.radar.frames) {
    const f = await fetch(`http://127.0.0.1:${s.port}/board/radar/${id}?b=home`, h);
    assert.equal(f.status, 200);
    frames.push(Buffer.from(await f.arrayBuffer()));
  }
  const rain = (f) => [...f].filter((v) => v >= 1 && v <= 5).length;
  assert.ok(frames.every((f) => f.length === 2048 && rain(f) > 100), 'storm in every frame');
  assert.notDeepEqual(frames[0], frames[5], 'the loop moves');
  await post({ radar: 'snow' });
  b = (await s.req(FULL)).body;
  const snow = Buffer.from(await (await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/radar/${b.radar.frames[2]}?b=home`)).arrayBuffer());
  assert.ok([...snow].some((v) => v >= 8 && v <= 10), 'snow levels');
  await post({});
  b = (await s.req(FULL)).body;
  assert.deepEqual([b.radar.on, b.radar.frames], [false, []]);
  await s.close();
});

test('demo arrivals: made-up trains take Train Tracker\'s place for two hours, from the maker\'s page only', async () => {
  const now = Math.floor(Date.now() / 1000);
  const real = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...real.map((a) => a.t)) + 120;
  const tracker = fakeTracker({ arrivals: real.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now - 500 });
  const s = await serve({ tracker });
  const post = (base, body) => fetch(`http://127.0.0.1:${s.port}${base}api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  // Train Tracker's data here is old: the real payload is stale.
  assert.equal((await s.req(FULL)).body.stale, 1);
  let r = await post('/board/secret123/', { arrivals: 'loop' });
  assert.equal(r.status, 200);
  let t = await r.json();
  assert.equal(t.arrivals, 'loop');
  assert.ok(t.left > 7190 && t.left <= 7200);
  // The board's update: fresh trains both ways, three times a row, and the
  // station isn't asked of Train Tracker while they run.
  const asked = tracker.asked.length;
  const b = (await s.req(FULL)).body;
  assert.equal(tracker.asked.length, asked);
  assert.deepEqual([b.stale, b.age], [0, 0]);
  assert.deepEqual(b.rows.map((x) => [x.ln, x.lbl]), [['RD', 'HOWARD'], ['RD', '95TH']]);
  assert.ok(b.rows.every((x) => x.t.length === 3 && x.t.every((at) => at >= b.now - 30 && at <= b.now + 1500)));
  assert.ok(b.ticker.length > 0);
  // The board's own endpoint carries them too, and the next update lists the same trains.
  const own = (await s.req('/board/update?b=home', { headers: { 'X-Board-Token': 'tok' } })).body;
  assert.deepEqual(own.rows.map((x) => x.t), b.rows.map((x) => x.t));
  // Other tests ride along and keep the two hours.
  t = await (await post('/board/secret123/', { arrivals: 'loop', lines: ['RD'] })).json();
  assert.deepEqual([t.arrivals, t.lines], ['loop', ['RD']]);
  assert.ok(t.left > 7190);
  assert.ok((await s.req(FULL)).body.rows.every((x) => x.a === 1));
  assert.equal((await post('/board/secret123/', { arrivals: 'hold' })).status, 400);
  // A control link (someone else's board) can't start them and isn't shown the field,
  // but its own tests still work (and replace the maker's).
  const key = (await s.req('/board/secret123/api/boards/key?b=home', { method: 'POST' })).body;
  const link = `/board/c/${key.link}/`;
  assert.ok(!('arrivals' in (await s.req(`${link}api/test`)).body));
  r = await post(link, { arrivals: 'loop' });
  assert.equal(r.status, 400);
  assert.match((await r.json()).detail, /control link/);
  assert.equal((await s.req('/board/secret123/api/test?b=home')).body.arrivals, 'loop');
  t = await (await post(link, { lines: ['RD'] })).json();
  assert.ok(!('arrivals' in t) && t.left <= 600);
  assert.equal((await s.req('/board/secret123/api/test?b=home')).body.arrivals, null);
  // Cleared: Train Tracker's trains are back.
  await post('/board/secret123/', { arrivals: 'loop' });
  await post('/board/secret123/', {});
  const c = (await s.req(FULL)).body;
  assert.equal(c.stale, 1);
  assert.ok(tracker.asked.length > asked);
  await s.close();
});

test('simulator test alerts: fake line alerts and a weather warning, merged into updates, then expire', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const s = await serve({ tracker: fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const post = (body) => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.deepEqual((await s.req('/board/secret123/api/test?b=home')).body, { lines: [], warn: null, game: null, radar: null, weather: null, arrivals: null, left: 0 });
  let r = await post({ lines: ['RD'], warn: { kind: 'tor', lvl: 'warning' } });
  assert.equal(r.status, 200);
  const t = await r.json();
  assert.deepEqual([t.lines, t.warn], [['RD'], { kind: 'tor', lvl: 'warning' }]);
  assert.ok(t.left > 590 && t.left <= 600);
  // The real board's update carries them.
  const b = (await s.req(FULL)).body;
  assert.ok(b.rows.every((x) => x.a === 1));
  assert.ok(b.ticker.every((x) => x.a === 1));
  assert.deepEqual(b.warn, { kind: 'tor', lvl: 'warning' });
  // Bad input is rejected; an empty set clears.
  assert.equal((await post({ lines: ['XX'] })).status, 400);
  assert.equal((await post({ warn: { kind: 'hail', lvl: 'warning' } })).status, 400);
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=nope`)).status, 404);
  r = await post({ lines: [], warn: null });
  assert.deepEqual((await r.json()).lines, []);
  const c = (await s.req(FULL)).body;
  assert.ok(c.rows.every((x) => x.a === 0));
  assert.equal(c.warn, null);
  await s.close();
});

test('simulator test weather: a forced state and time of day reach every weather display, without real weather', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const post = (body) => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const upd = async () => (await s.req('/board/secret123/api/update?b=home')).body;
  // No WEATHERAPI_KEY here: no weather at all, so the skyline is the clear
  // sky for the time of day.
  assert.equal((await upd()).skyline.st, 'clear');
  let r = await post({ weather: { kind: 'snow heavy', tod: 'night' } });
  assert.deepEqual((await r.json()).weather, { kind: 'snow heavy', tod: 'night' });
  let b = await upd();
  assert.deepEqual([b.skyline.st, b.skyline.pcp, b.skyline.lit], ['snow', { k: 's', n: 20 }, 1]);
  assert.deepEqual([b.radar.wx.icon, b.radar.wx.word, b.radar.wx.temp], ['snow', 'SNOW', 24]);
  assert.equal(b.wx.word, 'SNOW');
  assert.equal(b.radar.wx.days, undefined);
  // Clear at midday: the sun is up; at night the moon icon.
  await post({ weather: { kind: 'clear', tod: 'day' } });
  b = await upd();
  assert.equal(b.skyline.st, 'clear');
  assert.ok(b.skyline.sun);
  assert.equal(b.radar.wx.icon, 'sun');
  await post({ weather: { kind: 'clear', tod: 'night' } });
  b = await upd();
  assert.equal(b.radar.wx.icon, 'moon');
  assert.equal(b.skyline.sun, null);
  assert.ok(b.skyline.win > 99);
  // The 5-day layout gets made-up days around the state.
  s.store.update('home', { wxView: '5day' });
  await post({ weather: { kind: 'storm' } });
  b = await upd();
  assert.equal(b.skyline.storm, 1);
  assert.equal(b.radar.wx.days.length, 5);
  assert.ok(b.radar.wx.days.every((d) => d.icon === 'storm'));
  // Bad input is rejected; an empty set clears.
  assert.equal((await post({ weather: { kind: 'hail' } })).status, 400);
  assert.equal((await post({ weather: { tod: 'noon' } })).status, 400);
  assert.equal((await post({ weather: 'snow' })).status, 400);
  await post({});
  b = await upd();
  assert.equal(b.skyline.st, 'clear', 'cleared: back to no weather, the clear sky');
  assert.equal(b.radar.wx, undefined);
  await s.close();
});
