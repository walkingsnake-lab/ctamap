'use strict';
// The board router: weather, NWS warnings and forecasts, and radar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { normalize } = require('./arrivals');
const {
  quiet, FULL, serve, fakeRadar, fakeWeather, fakeTracker, post,
} = require('./test-helpers/board-server');

test('raw weather capture: the station cell\'s WeatherAPI response, behind the control path', async () => {
  const asked = [];
  const weather = { get: async () => null, raw: async (lat, lon) => { asked.push([lat, lon]); return { current: { temp_f: 50 } }; } };
  const s = await serve({ weather });
  const r = await s.req('/board/secret123/api/raw/weather?mapid=40100');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { current: { temp_f: 50 } });
  assert.deepEqual(asked, [[42.008362, -87.665909]]); // the station; createWeather maps it to its cell
  assert.equal((await s.req('/board/secret123/api/raw/weather?mapid=99999')).status, 400);
  assert.equal((await s.req('/board/wrong/api/raw/weather?mapid=40100')).status, 404);
  await s.close();
  const down = await serve({ weather: { get: async () => null, raw: async () => { throw new Error('HTTP 403'); } } });
  const d = await down.req('/board/secret123/api/raw/weather?mapid=40100');
  assert.equal(d.status, 502);
  assert.equal(d.body.err, 'upstream');
  await down.close();
});

test('update: weather row, auto brightness, and alert flags', async () => {
  const fx = (f) => path.join(__dirname, 'fixtures', f);
  const { parse } = require('./weather');
  const { parseAlerts } = require('./cta-alerts');
  const now = Math.floor(Date.now() / 1000);
  const json = JSON.parse(fs.readFileSync(fx('tt-arrivals/clark-lake-2026-10-03-2317.json'), 'utf8'));
  const arrivals = normalize(json, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const w = { ...parse(JSON.parse(fs.readFileSync(fx('weatherapi/morse-cell-2026-10-04-1045.json'), 'utf8'))), sunrise: now - 100, sunset: now + 100 };
  const weather = fakeWeather(w);
  // The recorded Orange/Green minor delay, rated major so it blinks.
  const xml = fs.readFileSync(fx('cta-alerts/2026-10-04-1057.xml'), 'utf8').replace('<SeverityCSS>minor</SeverityCSS>', '<SeverityCSS>major</SeverityCSS>');
  const alerts = { get: () => ({ alerts: parseAlerts(xml), fetchedAt: now }) };
  const s = await serve({ tracker: fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now }), weather, alerts });
  s.store.update('home', { station: { mapid: '40380' } }); // Clark/Lake
  s.store.update('home', { rows: ["BL:O'Hare", 'GR:Harlem'] }); // 2 destinations: everything fits
  const h = { headers: { 'X-Board-Token': 'tok' } };
  let b = (await s.req(FULL)).body;
  assert.deepEqual(weather.asked.at(-1), [41.885737, -87.630886]); // the station's coordinates
  assert.deepEqual(b.wx, { icon: 'sun', temp: 63, word: 'SUNNY', hi: 69, lo: 51 });
  assert.equal(b.header, 'CLARK/LAKE');
  assert.deepEqual(b.hidden, []);
  assert.equal(b.bright, 100);
  // All 5 destinations: weather and header are hidden to fit them as rows;
  // the ticker keeps its header.
  s.store.update('home', { rows: [] });
  b = (await s.req(FULL)).body;
  assert.equal(b.view, 'dest');
  assert.equal(b.rows.length, 5);
  assert.deepEqual([b.header, b.wx, b.tickerHeader], [null, null, 'CLARK/LAKE']);
  assert.deepEqual(b.hidden, ['weather', 'header']);
  // Green has a major delay; Blue only has a planned schedule change.
  for (const r of b.rows) assert.equal(r.a, r.ln === 'GR' ? 1 : 0, `${r.ln} ${r.lbl}`);
  assert.ok(b.ticker.every((x) => x.a === (x.ln === 'GR' || x.ln === 'OR' ? 1 : 0)));
  // Weather row off: no wx either way.
  s.store.update('home', { showWeather: false });
  b = (await s.req(FULL)).body;
  assert.equal(b.wx, null);
  // Overnight: auto brightness dims.
  w.sunset = now - 1;
  b = (await s.req(FULL)).body;
  assert.equal(b.bright, 40);
  assert.deepEqual(b.ab, { min: 40 });
  // The night level is also the light sensor's dark-room level; day stays full.
  s.store.update('home', { brightMin: 20 });
  b = (await s.req(FULL)).body;
  assert.equal(b.bright, 20);
  assert.deepEqual(b.ab, { min: 20 });
  w.sunset = now + 3600;
  assert.equal((await s.req(FULL)).body.bright, 100);
  w.sunset = now - 1;
  // Fixed or off: the sensor doesn't apply.
  s.store.update('home', { bright: 70 });
  b = (await s.req(FULL)).body;
  assert.equal(b.bright, 70);
  assert.equal(b.ab, null);
  assert.equal(b.warn, null);
  await s.close();
});

test('update: an NWS warning in effect is sent as warn, even with the weather row off', async () => {
  const now = Math.floor(Date.now() / 1000);
  const iso = (t) => new Date(t * 1000).toISOString();
  const nwsJson = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'nws', 'svr-warning-expired-2026-10-03-jax.json'), 'utf8'));
  const f = nwsJson.features[0].properties;
  Object.assign(f, { event: 'Tornado Warning', onset: iso(now - 60), ends: iso(now + 600), expires: iso(now + 600) });
  f.parameters.VTEC = ['/O.NEW.KLOT.TO.W.0001.000000T0000Z-000000T0000Z/'];
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), nws: fakeWeather(require('./nws').parse(nwsJson)) });
  s.store.update('home', { showWeather: false });
  const b = (await s.req(FULL)).body;
  assert.deepEqual(b.warn, { kind: 'tor', lvl: 'warning' });
  assert.equal(b.wx, null);
  await s.close();
});

test('radar: frames by ID behind the token; auto stays on transit even when it rains', async () => {
  const now = Math.floor(Date.now() / 1000);
  const bytes = new Uint8Array(2048); bytes[16 * 64 + 20] = 7; bytes[0] = 3;
  const state = { on: true, frames: ['40100-202610041600'], ft: [now - 60], timeBox: [40, 0, 24, 32], split: true };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), radar: fakeRadar(state, { '40100/40100-202610041600': bytes }) });
  const base = `http://127.0.0.1:${s.port}`;
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const b = (await s.req(FULL)).body;
  assert.equal(b.screen, 'transit'); // no automatic switching
  assert.deepEqual({ ...b.radar, temp: undefined, icon: undefined }, { ...state, frames: [], ft: [], visit: null, showTime: true, tempShadow: false, temp: undefined, icon: undefined });
  assert.equal((await fetch(`${base}/board/radar/40100-202610041600?b=home`)).status, 401);
  const r = await fetch(`${base}/board/radar/40100-202610041600?b=home`, h);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'application/octet-stream');
  assert.match(r.headers.get('cache-control'), /immutable/);
  const got = new Uint8Array(await r.arrayBuffer());
  assert.equal(got.length, 2048);
  assert.equal(got[0], 3);
  // pk=4: packed for the board, two pixels a byte, left in the high nibble.
  const pr = await fetch(`${base}/board/radar/40100-202610041600?b=home&pk=4`, h);
  assert.equal(pr.headers.get('content-length'), '1024');
  const packed = new Uint8Array(await pr.arrayBuffer());
  assert.deepEqual([...packed].flatMap((b) => [b >> 4, b & 15]), [...got]);
  assert.equal((await fetch(`${base}/board/radar/40100-209901010000?b=home`, h)).status, 404);
  // Simulator copy, and a PNG of the radar screen.
  assert.equal((await fetch(`${base}/board/secret123/api/radar/40100-202610041600?b=home`)).status, 200);
  const png = await fetch(`${base}/board/secret123/sim.png?b=home&screen=weather&scale=2`);
  assert.equal(png.status, 200);
  // A forced screen still wins over auto.
  s.store.update('home', { screen: 'transit' });
  assert.equal((await s.req(FULL)).body.screen, 'transit');
  await s.close();
});

test('update: weather screen gets conditions always, radar frames only while rain is in the box', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const w = parse(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8')));
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const screenWx = { icon: 'sun', temp: 63, word: 'SUNNY', hi: 69, lo: 51, feels: 63, wind: 'NW 9', pop: 10 };
  let s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w) });
  s.store.update('home', { showWeather: false });
  let b = (await s.req(FULL)).body;
  assert.equal(b.wx, null); // weather row off...
  assert.deepEqual(b.radar.wx, screenWx); // ...but the weather screen still gets conditions
  await s.close();
  // Weather back on: the strip comes back; no `key` (the key layout is gone).
  s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w) });
  s.store.update('home', { showWeather: true });
  b = (await s.req(FULL)).body;
  assert.equal(b.key, undefined);
  assert.equal(b.wx.temp, 63);
  await s.close();
  // Frames kept but no rain in the box: no frames sent, so the screen shows the weather.
  s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w), radar: fakeRadar({ on: false, frames: ['x'], ft: [now], timeBox: [40, 0, 24, 22], split: false }) });
  b = (await s.req(FULL)).body;
  assert.deepEqual(b.radar.frames, []);
  assert.deepEqual(b.radar.ft, []);
  assert.deepEqual(b.radar.wx, screenWx);
  await s.close();
  // Rain in the box: conditions stay conditions (Nov 26, 2026: no radar
  // takeover), so no frames; the radar view gets them.
  s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w), radar: fakeRadar({ on: true, frames: ['x'], ft: [now], timeBox: [40, 0, 24, 22], split: false }) });
  b = (await s.req(FULL)).body;
  assert.deepEqual(b.radar.frames, []);
  assert.deepEqual(b.radar.wx, screenWx);
  for (const wxView of ['5day', 'hourly']) {
    s.store.update('home', { screen: 'weather', wxView });
    assert.deepEqual((await s.req(FULL)).body.radar.frames, [], wxView);
  }
  s.store.update('home', { wxView: 'radar' });
  b = (await s.req(FULL)).body;
  assert.deepEqual([b.radar.frames, b.radar.vo], [['x'], undefined]);
  // A Cycle's weather turn: frames only for the radar view.
  s.store.update('home', { screen: 'auto', cycle: ['transit', 'weather'], wxView: 'now' });
  assert.deepEqual((await s.req(FULL)).body.radar.frames, []);
  s.store.update('home', { wxView: 'radar' });
  assert.deepEqual((await s.req(FULL)).body.radar.frames, ['x']);
  await s.close();
});

test('update: the conditions RAIN line (rl) is buffered per board and station', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const w = parse(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8')));
  let pop = 15;
  const weather = { get: async () => ({ ...w, pop }) };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather });
  const rl = async () => (await s.req(FULL)).body.radar.wx.rl;
  assert.equal(await rl(), undefined); // 15%: not yet
  pop = 25; assert.equal(await rl(), 1); // shows from 20%
  pop = 12; assert.equal(await rl(), 1); // stays through the buffer
  pop = 9; assert.equal(await rl(), undefined); // gone below 10%
  pop = 15; assert.equal(await rl(), undefined); // and needs 20% again
  // A new station starts fresh.
  pop = 12;
  s.store.update('home', { station: { mapid: 40900, name: 'HOWARD' } });
  assert.equal(await rl(), undefined);
  await s.close();
});

test('update: the 5-day setting sends the next days with the weather screen conditions', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const w = parse(raw); // Monday light rain 71.4, Tuesday partly cloudy 66
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w) });
  assert.equal((await s.req(FULL)).body.radar.wx.days, undefined); // conditions by default
  s.store.update('home', { wxView: '5day' });
  assert.deepEqual((await s.req(FULL)).body.radar.wx.days, [{ d: 'MO', icon: 'rain', hi: 71 }, { d: 'TU', icon: 'pcloudy_day', hi: 66 }]);
  // The board's own sections: the days ride with the weather screen only.
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const get = async (q) => (await fetch(`http://127.0.0.1:${s.port}/board/update?b=home${q}`, h)).json();
  assert.equal((await get('&s=weather')).radar.wx.days.length, 2);
  assert.equal(((await get('&s=transit')).radar.wx || {}).days, undefined);
  await s.close();
});

test('update: the hourly setting sends the four hourly columns with the weather screen conditions', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const h0 = Math.floor(now / 3600) * 3600;
  const time = Array.from({ length: 13 }, (_, i) => h0 + i * 3600);
  const w = { ...parse(raw), hrs: time.map((t, i) => ({ time: t, temp: 50 + i, code: 3, isDay: true })) };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w) });
  assert.equal((await s.req(FULL)).body.radar.wx.hours, undefined);
  s.store.update('home', { wxView: 'hourly' });
  const hours = (await s.req(FULL)).body.radar.wx.hours;
  assert.deepEqual(hours.map((x) => x.t), [52, 54, 56, 58]);
  assert.ok(hours.every((x) => x.icon === 'cloudy' && /^\d{1,2}[AP]$/.test(x.h)));
  assert.equal((await s.req(FULL)).body.radar.wx.days, undefined);
  await s.close();
});

test('update: NWS forecasts drive the 5-day layout over WeatherAPI\'s days', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { parse } = require('./weather');
  const nf = require('./nws-forecast');
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'weatherapi', 'morse-cell-2026-10-04-1045.json'), 'utf8'));
  const w = parse(raw);
  // The Morse NWS fixtures, moved by whole days so the recorded Sunday is today.
  const nws = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'nws-forecast', f), 'utf8'));
  const f = nf.parse({ forecast: nws('morse-2026-10-11-1406-forecast.json'), hourly: nws('morse-2026-10-11-1404-hourly.json') });
  const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(t * 1000));
  let shift = Math.round((now - f.periods[0].s) / 86400) * 86400;
  while (day(f.periods[0].s + shift) > day(now)) shift -= 86400;
  while (day(f.periods[0].s + shift) < day(now)) shift += 86400;
  const move = (p) => ({ ...p, s: p.s + shift, e: p.e + shift });
  const fc = { periods: f.periods.map(move), hours: f.hours.map(move) };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), weather: fakeWeather(w), nwsForecast: fakeWeather(fc) });
  s.store.update('home', { wxView: '5day' });
  const days = (await s.req(FULL)).body.radar.wx.days;
  assert.deepEqual(days.map((x) => [x.icon, x.hi]), [['pcloudy_day', 83], ['sun', 81], ['rain', 67], ['rain', 64], ['rain', 58]]);
  await s.close();
});

test('weather icons are static: no radar.iconAnim, and the old per-layout settings are rejected', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }) });
  const post = (body) => s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify(body) });
  assert.equal((await s.req(FULL)).body.radar.iconAnim, undefined);
  for (const key of ['iconsNow', 'icons5day', 'iconsHourly', 'iconsRadar']) assert.equal((await post({ [key]: 'animated' })).status, 400);
  await s.close();
});

test('radar view (wxView radar): the frames ride along when dry too; peek boards get every kept frame in pv.radar', async () => {
  const now = Math.floor(Date.now() / 1000);
  const dry = { on: false, frames: ['40100-a', '40100-b'], ft: [now - 400, now - 40], timeBox: [40, 0, 24, 22], split: false };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), radar: fakeRadar(dry) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { screen: 'weather' });
  // Conditions: dry, so no frames (the weather layout).
  let b = (await s.req('/board/update?b=home', h)).body;
  assert.deepEqual(b.radar.frames, []);
  // Radar view: the loop whatever the weather.
  s.store.update('home', { wxView: 'radar' });
  b = (await s.req('/board/update?b=home', h)).body;
  assert.deepEqual([b.radar.on, b.radar.frames], [false, ['40100-a', '40100-b']]);
  assert.deepEqual(b.radar.ft, dry.ft);
  // Peek: every kept frame in pv.radar, whatever the view; the weather variants include radar.
  s.store.update('home', { wxView: 'now' });
  b = (await s.req('/board/update?b=home&hk=skyline:peek', h)).body;
  assert.deepEqual(b.radar.frames, []);
  assert.deepEqual(b.pv.radar, { frames: dry.frames, ft: dry.ft });
  assert.deepEqual(b.knob.vars[1], ['now', '5day', 'hourly', 'radar']);
  const sel = await s.req('/board/select?b=home&s=weather&v=radar&hk=skyline:peek', { method: 'POST', headers: { 'X-Board-Token': 'tok' } });
  assert.deepEqual([sel.body.radar.frames, sel.body.knob.sel[1]], [dry.frames, 3]);
  await s.close();
});

test('radarLake: the lake mask goes out with fill (the default), not with outline', async () => {
  const now = Math.floor(Date.now() / 1000);
  const lake = Array.from({ length: 32 }, () => '00000000ffffffff');
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), radar: fakeRadar({ on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, lake }) });
  assert.equal(s.store.get('home').radarLake, 'fill');
  assert.deepEqual((await s.req('/board/secret123/api/update?b=home')).body.radar.lake, lake);
  s.store.update('home', { radarLake: 'outline' });
  assert.equal('lake' in (await s.req('/board/secret123/api/update?b=home')).body.radar, false);
  await s.close();
});
