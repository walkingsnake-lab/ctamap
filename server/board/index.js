'use strict';
// LED board router. server.js hands every /board/* request here; nothing
// else in the app knows about the board. API: docs/board/contract.md.

const crypto = require('crypto');
const { createStore, ValidationError, resolveDir, knobOf, LINE_CODES, CLOCK_FACES, WIDE_FACES, ANALOG_ACCENTS, DIGIT_COLORS, DIGIT_SHADOWS } = require('./state');
const { createTracker } = require('./tracker');
const { createBusTracker } = require('./bus-tracker');
const { busRows, busHalfRows, HEADER: BUS_HEADER } = require('./bus');
const { createMetraSchedule } = require('./metra-schedule');
const { metraView, stopsByLine } = require('./metra');
const { format } = require('./arrivals');
const { stationDestinations } = require('./destinations');
const { createWeather, inUnit, toWx, toScreenWx, rainLine, toDays, toHours, toWeek, toDays3, toDayHours, testWeather, TEST_WX, autoBright } = require('./weather');
const { boardAlertLines, boardAlertWords } = require('./cta-alerts');
const { createNws, pickWarn, warnUntil } = require('./nws');
const { createNwsForecast, withForecast } = require('./nws-forecast');
const { createRadar, packFrame } = require('./radar');
const { createTestRadar } = require('./test-radar');
const { demoArrivals } = require('./demo-arrivals');
const { createMlb, prioritize } = require('./mlb');
const { createLogos } = require('./mlb-logos');
const { createKeys } = require('./keys');
const { createFirmware, FirmwareError, CHANNELS: FW_CHANNELS, MAX_BYTES: MAX_FIRMWARE } = require('./firmware');
const { team } = require('./teams');
const { tzOffset } = require('./time');
const { toSkyline } = require('./skyline');
const { sunPos, sunTime, subsolar } = require('./sun');
const SUN_HORIZON = -0.833; // degrees: sunrise and sunset (the top limb, with refraction)
const { stripBytes } = require('./clouds');
const fs = require('fs');
const path = require('path');
const { render, assets, autoScreen, messageLayout } = require('./render');

const SIM_HTML = fs.readFileSync(path.join(__dirname, 'sim.html'));
const CONTROL_HTML = fs.readFileSync(path.join(__dirname, 'control.html'));
const DRAW_JS = fs.readFileSync(path.join(__dirname, 'draw.js'));
// Set up a board (maker's page only): the shared setup code, and the
// flashing and QR tools bundled by build.js (absent until npm run build).
const SETUP_IMAGE_JS = fs.readFileSync(path.join(__dirname, 'setup-image.js'));
const SETUP_TOOLS_FILE = path.join(__dirname, '..', '..', 'dist', 'setup-tools.min.js');
const SIM_ASSETS = JSON.stringify(assets());
// The control page's picker tiles (scripts/build-control-tiles.js).
const CONTROL_TILES = fs.readFileSync(path.join(__dirname, 'control-tiles.json'));

const MAX_BODY = 8 * 1024;
// Arrivals older than this are stale (red top edge, NO DATA when none are left).
const STALE_S = 180;
// Board endpoint names; the control path must not collide with them.
const RESERVED = new Set(['ping', 'version', 'update', 'select', 'set', 'radar', 'sky', 'logo', 'firmware', 'firmware-upload', 'c']);
// What a per-board control link (/board/c/<link>/) may reach: the control
// page and simulator for its own board. Owner-only endpoints (the board
// list's add/delete/copy, keys, firmware builds, logo uploads, raw captures)
// answer 404 there.
const SCOPED_OK = new Set(['', 'api/metra/stops', 'api/bus/routes', 'api/bus/directions', 'api/bus/stops', 'api/destinations', 'api/boards', 'api/boards/link', 'api/boards/transfer', 'api/health', 'api/state', 'api/update', 'api/stations', 'api/test', 'sim', 'draw.js', 'sim-assets.json', 'sim.png', 'tiles.json']);
// Settings a per-board link may not change: the update channel (a buyer
// stays on stable, or turns updates off).
const SCOPED_FW = ['stable', 'off'];
const MAX_SHEET = 8 * 1024 * 1024; // uploaded logo sheet (PNG)

function send(res, status, body) {
  // With its length, so the board can turn away an oversized body before reading it.
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(text) });
  res.end(text);
}

// The board's /board/update carries only what one screen draws (contract:
// "Sections"): less JSON to parse on a heap that fragments. `for` names that
// screen: the payload's `screen`, or `s` when a button press overrides it.
// While the Cycle takes turns (rot), all its screens' sections ride along.
// Radar goes whole when weather is shown or among the Cycle's screens, else
// just `on`. The simulator's copy (api/update) stays whole.
const SCREENS = ['transit', 'ticker', 'weather', 'baseball', 'clock', 'announce'];
// The transit family, which keeps Train Tracker asked (update(): asksTrains).
// 'bus' and 'metra' count: two panels draw trains beside the buses, and the
// family's views switch with a press.
const TRAIN_SCREENS = ['transit', 'ticker', 'bus', 'metra'];
const SECTIONS = {
  transit: ['header', 'hidden', 'view', 'halves', 'rows', 'wx', 'tv', 'metra'],
  ticker: ['ticker', 'tickerHeader', 'tickerFill'],
  baseball: ['mlb'],
  weather: [],
  clock: ['skyline', 'cface', 'cwx', 'dn', 'ginv', 'steady'],
  announce: ['msg'],
};
function sectionsFor(body, screen) {
  const out = { ...body, for: screen };
  const keep = new Set([screen, ...(body.rot && body.rot.screens.includes(screen) ? body.rot.screens : [])]);
  for (const [sc, keys] of Object.entries(SECTIONS)) if (!keep.has(sc)) for (const k of keys) delete out[k];
  if (!keep.has('weather') && body.radar) out.radar = { on: body.radar.on, visit: null };
  return out;
}

function sendFrame(res, bytes) {
  if (!bytes) return send(res, 404, { err: 'unknown_frame' });
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': bytes.length, 'Cache-Control': 'max-age=3600, immutable' });
  res.end(Buffer.from(bytes));
}

function sendLogo(res, bytes) {
  if (!bytes) return send(res, 404, { err: 'unknown_logo' });
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': bytes.length, 'Cache-Control': 'max-age=86400, immutable' });
  res.end(Buffer.from(bytes));
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > max) { reject(new ValidationError('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sameSecret(given, expected) {
  const a = Buffer.from(String(given || ''));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function readJson(req) {
  const body = await readBody(req, MAX_BODY);
  try { return JSON.parse(body.toString('utf8') || '{}'); }
  catch (e) { throw new ValidationError('body is not valid JSON'); }
}

const nowSecs = () => Math.floor(Date.now() / 1000);

// BOARD_PUBLIC_URL as an origin ("https://host"), or '' when unset or unusable:
// it is written into the control page and into boards' flash.
function publicOrigin(value, log = console) {
  if (!value) return '';
  try {
    const u = new URL(value);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.origin;
  } catch { /* reported below */ }
  log.error('[board] BOARD_PUBLIC_URL is not an http(s) URL; the control page uses its own address');
  return '';
}

function createBoard({
  store = createStore(),
  token = process.env.BOARD_TOKEN || '',
  controlPath = process.env.BOARD_CONTROL_PATH || '',
  // The address boards are set up to call (https://api.trkside.co on Fly),
  // when it isn't the one the control page was opened at. Unset: the page's own.
  boardUrl = process.env.BOARD_PUBLIC_URL || '',
  capture = require('./capture'),
  tracker = null,
  busTracker = null, // Bus Tracker poller and picker lookups (bus-tracker.js); off without CTA_BUS_KEY
  metraSchedule = null, // Metra's static schedule (metra-schedule.js); started the first time a board needs it
  weather = null,
  nws = null,
  nwsForecast = null,
  radar = null,
  mlb = null,
  keys = null,    // per-board tokens and control links (keys.js); default beside the board state
  logos = null,   // prepared team logos (mlb-logos.js); default beside the board state
  firmware = null, // OTA builds (firmware.js); default beside the board state
  deployToken = process.env.FIRMWARE_DEPLOY_TOKEN || '', // CI's token for /board/firmware-upload (beta only)
  alerts = null, // the shared CTA alerts poller (server.js); none in tests unless given
  stations = require('./stations.json'),
  // On Fly (production) a missing BOARD_TOKEN closes the board endpoints to
  // boards without their own key instead of leaving them open.
  production = !!process.env.FLY_APP_NAME,
  log = console,
} = {}) {
  if (!token && production) log.error('[board] BOARD_TOKEN not set: boards without their own key are refused');
  else if (!token) log.warn('[board] BOARD_TOKEN not set; board endpoints are unauthenticated');
  // 22 characters is a 128-bit random base64url string, like a control link.
  if (token && token.length < 22) log.warn('[board] BOARD_TOKEN is shorter than 22 characters: use a longer random one');
  if (controlPath && controlPath.length < 22) log.warn('[board] BOARD_CONTROL_PATH is shorter than 22 characters: anyone who guesses it controls every board');
  if (!controlPath) log.warn('[board] BOARD_CONTROL_PATH not set; control endpoints are disabled');
  boardUrl = publicOrigin(boardUrl, log);
  if (controlPath && (RESERVED.has(controlPath) || controlPath.includes('/'))) {
    log.error('[board] BOARD_CONTROL_PATH collides with a board endpoint or contains "/"; control endpoints are disabled');
    controlPath = '';
  }

  const stationById = new Map(stations.map((st) => [st.mapid, st]));
  const stationList = JSON.stringify(stations
    .map(({ mapid, name, desc, short, wide, lines }) => ({ mapid, name, desc, short, wide, lines }))
    .sort((a, b) => a.desc.localeCompare(b.desc)));
  // Simulator preview settings from the query: mapid, header=0|1, weather=0|1,
  // rtime=0|1 (radar corner: frame time or temperature), bblayout=classic|logos|bands (baseball layout).
  function previewOf(q) {
    const mapid = String(q.mapid || '');
    if (mapid && !stationById.has(mapid)) return { err: `unknown mapid: ${mapid}` };
    const flag = (v) => (v === '1' ? true : v === '0' ? false : null);
    const lg = ['classic', 'logos', 'bands'].includes(q.bblayout) ? q.bblayout : null;
    return { mapid, showHeader: flag(q.header), showWeather: flag(q.weather), radarTime: flag(q.rtime), baseballLayout: lg };
  }
  if (!keys) keys = createKeys({ dir: path.dirname(store.file), log });
  // A board with its own key (keys.js) must send that token; the others,
  // the shared BOARD_TOKEN (or nothing, when it isn't set, except in production).
  const authed = (req, id) => {
    const own = keys.check(String(id || ''), req.headers['x-board-token']);
    if (own !== null) return own;
    return token ? sameSecret(req.headers['x-board-token'], token) : !production;
  };
  // Baseball (MLB Stats API: personal, non-commercial use only) is for the
  // maker's own boards. A board with its own key (one set up for someone
  // else) gets no baseball screen, takeover, games, logos, or settings.
  const sportsOn = (id) => !keys.has(String(id || '')) || keys.mine(String(id || ''));
  const SPORTS_FIELDS = ['baseballLayout', 'bbTeams', 'bbPre', 'bbFinal', 'bbPriority', 'gameEvery', 'logoBright'];
  function checkSportsPatch(id, patch) {
    if (sportsOn(id) || !patch || typeof patch !== 'object') return;
    if (patch.screen === 'baseball' || SPORTS_FIELDS.some((k) => patch[k] !== undefined)) {
      throw new ValidationError('baseball is not available on this board');
    }
  }
  if (!tracker) tracker = createTracker({ log }).start();
  // Metra's schedule downloads only once a board has a Metra station (and
  // the picker asks), so a server without Metra boards never fetches it.
  if (!metraSchedule) metraSchedule = createMetraSchedule({ log });
  const metraModel = () => { metraSchedule.start(); return metraSchedule.get(); };
  if (!busTracker) busTracker = createBusTracker({ log }).start();
  if (!weather) weather = createWeather({ log, cacheFile: path.join(path.dirname(store.file), 'board-weather.json') }).start();
  if (!nws) nws = createNws({ log }).start();
  if (!nwsForecast) nwsForecast = createNwsForecast({ log, cacheFile: path.join(path.dirname(store.file), 'board-nws-forecast.json') }).start();
  if (!radar) radar = createRadar({ weather, log }).start();
  const testRadar = createTestRadar();
  // MLB polls only once a board shows baseball (the maker's own boards).
  if (!mlb) mlb = createMlb({ log });
  let mlbStarted = false;
  const mlbLive = () => { if (!mlbStarted && mlb.start) { mlb.start(); mlbStarted = true; } return mlb; };
  if (!logos) logos = createLogos({ dir: resolveDir(log), log });
  if (!firmware) firmware = createFirmware({ dir: path.dirname(store.file), log });
  // Builds boards are pinned to (state `fw`): never pruned or deleted.
  const pinnedBuilds = () => store.ids().map((id) => store.get(id).fw).filter((f) => f && !FW_CHANNELS.includes(f) && f !== 'off');

  // Logo and band layouts: each side gets its band color (the logo's, or the
  // team color) and, in the logo layout, its logo id (fetched once by the
  // board). The board dims both by mlb.dim.
  function withLogos(g, useLogos) {
    const side = (s) => {
      let l = null;
      try { l = logos.get(s.ab); } catch (e) { log.error('[board] logos:', e.message); }
      return { ...s, lg: l && useLogos ? l.id : null, bd: l ? l.band : s.c || '#8f8f8f' };
    };
    return { ...g, away: side(g.away), home: side(g.home) };
  }

  // 'auto' brightness: full from sunrise to sunset (and until weather data
  // arrives), the board's brightMin overnight. A board with a light sensor
  // follows the sensor instead, from brightMin in the dark to full (`ab`).
  const resolveBright = (b, w, now) => (b.bright === 'off' ? 0 : b.bright === 'auto' ? autoBright(w, now, b.brightMin) : b.bright);
  const autoBrightOf = (b) => (b.bright === 'auto' ? { min: b.brightMin } : null);
  // 'auto' is the Cycle: the first of its screens this board can draw; the
  // board takes turns through them (rot) itself.
  const cycleOf = (b, caps, sports) => b.cycle
    .filter((sc) => canDraw(sc, caps) && (sc !== 'baseball' || sports));
  // 'bus' (the board's buses) and 'metra' (its Metra station) are the
  // transit screen to the board: its rows are the buses (update(), busView)
  // or the `metra` object (metraOn).
  const resolveScreen = (b, cyc) => (b.screen === 'auto' ? cyc[0] || 'transit' : b.screen === 'bus' || b.screen === 'metra' ? 'transit' : b.screen);
  const rotOf = (b, screen, cyc) => (b.screen === 'auto' && cyc.length > 1 && cyc.includes(screen)
    ? { screens: cyc, every: b.autoEvery } : null);
  // Speed settings (contract "anim"): ms, baseball rotation in s.
  const animOf = (b) => ({
    pageHold: b.tickerHold * 1000, slide: b.tickerSlide,
    radarFrame: b.radarFrame, radarHold: b.radarHold * 1000, game: b.gameEvery,
  });
  // Night mode (design spec §10, "Night mode"): every day from nightFrom
  // to nightTo (minutes after midnight, Chicago time) the board shows
  // nightScreen in place of its chosen screen; 'off' keeps the chosen
  // screen on a dark panel (bright 0), leaving the brightness setting as it
  // is. nightWin: the window is on now, with `until`, when it ends (epoch s).
  // A screen chosen during it (knob or phone) holds until then (state
  // nightHold, set by holdNight), and nightOn is null.
  const dayMod = (t) => ((t % 86400) + 86400) % 86400;
  function nightWin(b, now) {
    if (!b.night) return null;
    const from = b.nightFrom, to = b.nightTo;
    if (from === to) return null;
    const local = now + tzOffset(now);
    const m = Math.floor(dayMod(local) / 60);
    if (!(from < to ? m >= from && m < to : m >= from || m < to)) return null;
    let end = local - dayMod(local) + to * 60;
    if (end <= local) end += 86400;
    // Back to epoch s at the offset in force then (a DST change overnight).
    return { until: end - tzOffset(end - tzOffset(now)) };
  }
  const nightOn = (b, now) => { const w = nightWin(b, now); return w && !(b.nightHold > now) ? w : null; };
  const holdNight = (id) => {
    const b = store.get(id);
    const w = b && nightWin(b, nowSecs());
    if (w) store.setNightHold(id, w.until);
  };
  const NO_RADAR = { on: false, frames: [], ft: [], timeBox: null, split: false };

  // Test alerts, set from the simulator: fake major CTA alerts on some lines
  // and/or a fake NWS warning, merged into this board's updates (so the real
  // board shows them too) until they expire. Memory only.
  const TEST_S = 600;
  // Demo arrivals (demo-arrivals.js; the maker's page only): made-up trains
  // on fixed headways in place of Train Tracker's, for photos and video. A
  // test that has them runs this long instead, so a shoot isn't cut off.
  const DEMO_S = 7200;
  const DEMO_ARRIVALS = ['loop'];
  const tests = new Map(); // board id -> { lines, warn, game, radar, weather, arrivals, until }
  function activeTest(id, now) {
    const t = tests.get(id);
    if (t && t.until > now) return t;
    tests.delete(id);
    return null;
  }
  // Test game (simulator): a made-up Cubs game in one state, shown first.
  const GAME_STATES = ['pre', 'live', 'final'];
  // line: a wide board's line score (mlb.js lineScore).
  function testGame(st, now, line = false) {
    const g = { id: 0, st, start: now - 3600, away: { ...team(112), r: 3, w: 92, l: 70 }, home: { ...team(138), r: 2, w: 88, l: 74 } };
    if (st === 'pre') return { ...g, start: now + 25 * 60, away: { ...g.away, r: 0 }, home: { ...g.home, r: 0 } };
    if (line) {
      g.away = { ...g.away, rs: [0, 1, 0, 0, 2, 0, 0], h: 7, e: 0 };
      g.home = { ...g.home, rs: [1, 0, 0, 1, 0, 0], h: 5, e: 1 };
    }
    if (st === 'final') {
      if (line) { g.away.rs.push(0, 0); g.home.rs.push(0, 0, 0); }
      return { ...g, away: { ...g.away, w: 93 }, home: { ...g.home, l: 75 } };
    }
    return { ...g, inn: 7, half: 'T', b: 2, s: 1, o: 2, on: [1, 0, 1] };
  }
  // Test times of day (simulator): the sun's elevation (degrees) and whether
  // it's rising (1) or setting (-1), or solar noon / midnight. The skyline
  // face draws its sky, sun, moon and lights for that moment of today; the
  // clock still shows the real time.
  const TEST_TOD = { day: ['max'], sunrise: [1, 1], golden: [6, -1], sunset: [1, -1], dusk: [-3, -1], twilight: [-6, -1], night: ['min'] };
  // The moment `tod` stands for, near `now`, at a station (now if the sun
  // never gets there, e.g. a 'golden' hour in polar winter; not in Chicago).
  function testSkyNow(tod, st, now) {
    const [target, dir] = TEST_TOD[tod] || [];
    return (target != null && sunTime(now, st.lat, st.lon, target, dir)) || now;
  }
  function validateTest(body) {
    if (!body || typeof body !== 'object') throw new ValidationError('body must be an object');
    const lines = body.lines == null ? [] : body.lines;
    if (!Array.isArray(lines) || !lines.every((l) => LINE_CODES.includes(l))) throw new ValidationError(`lines must be codes from ${LINE_CODES.join(' ')}`);
    const warn = body.warn == null ? null : body.warn;
    if (warn && !(['svr', 'tor'].includes(warn.kind) && ['watch', 'warning'].includes(warn.lvl))) {
      throw new ValidationError('warn must be {kind: svr|tor, lvl: watch|warning}');
    }
    const game = body.game == null ? null : body.game;
    if (game && !GAME_STATES.includes(game)) throw new ValidationError(`game must be one of ${GAME_STATES.join(', ')}`);
    const rad = body.radar == null ? null : body.radar;
    if (rad && !testRadar.KINDS.includes(rad)) throw new ValidationError(`radar must be one of ${testRadar.KINDS.join(', ')}`);
    const wb = body.weather == null ? null : body.weather;
    if (wb != null && typeof wb !== 'object') throw new ValidationError('weather must be {kind, tod}');
    const kind = wb && wb.kind != null ? wb.kind : null, tod = wb && wb.tod != null ? wb.tod : null;
    if (kind != null && !Object.keys(TEST_WX).includes(kind)) throw new ValidationError(`weather.kind must be one of ${Object.keys(TEST_WX).join(', ')}`);
    if (tod != null && !Object.keys(TEST_TOD).includes(tod)) throw new ValidationError(`weather.tod must be one of ${Object.keys(TEST_TOD).join(', ')}`);
    const arr = body.arrivals == null ? null : body.arrivals;
    if (arr != null && !DEMO_ARRIVALS.includes(arr)) throw new ValidationError(`arrivals must be one of ${DEMO_ARRIVALS.join(', ')}`);
    return { lines: [...new Set(lines)], warn: warn && { kind: warn.kind, lvl: warn.lvl }, game, radar: rad, weather: kind || tod ? { kind, tod } : null, arrivals: arr };
  }

  // Board health, sent with the version check about once a minute
  // (contract: /board/version). In memory only: it's a live view.
  const healthOf = new Map(); // board id -> latest report + history bits
  const HEALTH_FIELDS = { hu: 'uptime', hm: 'memFree', hl: 'largestBlock', ho: 'oom', hb: 'budget', hf: 'fails', hr: 'reconnects', hw: 'rssi', ha: 'lux' };
  function noteHealth(id, q, now) {
    if (q.hu == null) return;
    const h = { at: now };
    for (const [k, name] of Object.entries(HEALTH_FIELDS)) {
      const n = Number(q[k]);
      if (q[k] != null && Number.isFinite(n)) h[name] = n;
    }
    const safe = (v) => typeof v === 'string' && /^[A-Za-z0-9_:]{1,64}$/.test(v);
    if (safe(q.he)) h.lastError = q.he;
    if (safe(q.hs)) h.started = q.hs;
    if (safe(q.hd)) h.hardware = q.hd;
    if (safe(q.hv)) h.firmware = q.hv;
    if (safe(q.hx)) h.ota = q.hx;
    // The newest WiFi wipe the board has applied (keys.transfer's stamp).
    if (q.hz != null && Number.isFinite(Number(q.hz))) {
      h.wiped = Number(q.hz);
      keys.applied(id, h.wiped);
    }
    const prev = healthOf.get(id);
    // A stable board hears no offer outside the overnight window, so it stops
    // reporting a rolled-back (or unsigned) build all day: keep the last such
    // note while that build is still the one this board should get.
    if (!h.ota && prev && /^(rolledback|unsigned|nokey):/.test(prev.ota || '')) {
      const b = store.get(id);
      const t = b ? firmware.target(b.fw) : null;
      if (t && prev.ota.split(':')[1] === t.v && h.firmware !== t.v) h.ota = prev.ota;
    }
    // What the firmware can draw beyond the original screens, colon-separated
    // (`skyline`: the clock screen's skyline face). Sent with every report.
    // Its own limit: the S3's list outgrew the 64 characters of `safe`.
    if (typeof q.hk === 'string' && /^[A-Za-z0-9_:]{1,256}$/.test(q.hk)) h.caps = q.hk.split(':');
    // The crash that ended a run, sent by the run after it. Kept after
    // later restarts that weren't crashes, until another crash replaces it.
    if (safe(q.hc)) h.lastCrash = q.hc;
    else if (prev && prev.lastCrash) h.lastCrash = prev.lastCrash;
    h.minMem = Math.min(h.memFree ?? Infinity, prev ? prev.minMem : Infinity);
    if (!Number.isFinite(h.minMem)) delete h.minMem;
    // Uptime going backwards means the board restarted (crash reload, watchdog, power).
    h.restarts = (prev ? prev.restarts : 0) + (prev && h.uptime < prev.uptime ? 1 : 0);
    h.lastRestart = prev && h.uptime < prev.uptime ? now - h.uptime : prev ? prev.lastRestart : null;
    h.since = prev ? prev.since : now;
    healthOf.set(id, h);
  }

  // What the firmware draws: this request's `hk` (the S3 sends it on every
  // update and select), else the last health report's (the simulator and
  // control page). Per request, so there's no flapping after a server restart
  // (health lives in memory) or when another board under the same ID reports
  // without it. Without the clock or announce screen a board gets transit
  // (and no entry on the knob's ring); without the chosen face, the skyline.
  const capOk = (id, q, cap) => {
    // A request that says what its firmware draws is believed over the last
    // health report: after a rollback to a build without a capability, a
    // stale yes would (for `tkm`) fit names to room that build doesn't have.
    if (typeof q.hk === 'string') return q.hk.split(':').includes(cap);
    const h = healthOf.get(id);
    return !!(h && h.caps && h.caps.includes(cap));
  };
  const clockOk = (id, q = {}) => capOk(id, q, 'skyline');
  const announceOk = (id, q = {}) => capOk(id, q, 'announce');
  const canDraw = (screen, caps) => (screen === 'clock' ? caps.clock : screen === 'announce' ? caps.announce : true);
  const forBoard = (body, caps) => (canDraw(body.screen, caps) ? body : { ...body, screen: 'transit' });
  // The board's width (contract "Width"): `w=128` on every update and
  // select from two chained panels; no `w` is 64 (one panel, and S3 builds
  // from before width support). Saved so the simulator, the control page and the next payload
  // know it. Returns the request's width, which that payload is laid out for
  // (two boards flashed with one ID but different widths each get theirs). A
  // width that flips back within COLS_SETTLE_S isn't saved again (no state
  // write on every update), just logged once.
  const COLS_SETTLE_S = 600;
  const colsChanged = new Map();  // id -> { at: when the saved width last changed (s), said: logged }
  function noteCols(id, q) {
    const cols = q.w === '128' ? 128 : 64;
    try {
      const b = store.get(id);
      if (b && (b.cols === 128 ? 128 : 64) !== cols) {
        const last = colsChanged.get(id);
        if (last && nowSecs() - last.at < COLS_SETTLE_S) {
          if (!last.said) log.error(`[board] ${id}: asked at 64 and 128 within ${COLS_SETTLE_S / 60} min; two boards share this ID?`);
          last.said = true;
        } else {
          store.setCols(id, cols);
          colsChanged.set(id, { at: nowSecs(), said: false });
        }
      }
    } catch (e) { log.error('[board] width:', e.message); }
    return cols;
  }
  // A wide-only face (WIDE_FACES: the word clock) counts only on a wide board.
  const wideNow = (id, q) => (typeof q.w === 'string' ? q.w === '128' : (store.get(id) || {}).cols === 128);
  // caps.face(name): whether the firmware draws that clock face; `peek`: it
  // draws the peek chooser, so it gets every screen's sections and every
  // variant's data (`pv`).
  const capsOf = (id, q = {}) => ({ clock: clockOk(id, q), announce: announceOk(id, q), face: (f) => capOk(id, q, f) && (!WIDE_FACES.includes(f) || wideNow(id, q)), peek: capOk(id, q, 'peek'), bus: capOk(id, q, 'bus'), metra: capOk(id, q, 'metra'), menu: capOk(id, q, 'menu'), tkm: capOk(id, q, 'tkm') });

  // The announce screen's message as the board draws it (draw.js
  // messageLayout: the lines for its style), or null when none is set.
  function msgOf(board) {
    if (!board.msg) return null;
    try {
      const lay = messageLayout(board.msg.text, board.msg.style, board.cols);
      return lay ? { id: board.msg.id || 0, style: board.msg.style, ...lay } : null;
    } catch (e) { log.error('[board] message:', e.message); return null; }
  }

  // Last transit view per board and station, for the chrono hysteresis.
  // In memory only: after a restart the view is chosen fresh.
  const views = new Map();
  // Whether the conditions screen showed its RAIN line last time, per
  // `${board id}:${mapid}` (weather.js rainLine(): the buffer between 10%
  // and 20%). In memory only, like the views.
  const rainLines = new Map();

  // The control page's board list: who each board is, where it points, and
  // when it last checked in (null: not since the server started).
  const seenAt = new Map(); // board id -> last version check or update, epoch s
  function boardList() {
    return store.ids().map((id) => {
      const b = store.get(id);
      return { id, label: b.label, station: b.station.name, mapid: b.station.mapid, screen: b.screen, fw: b.fw, ...(keys.wipeOf(id) ? { wiping: true } : {}), seen: seenAt.get(id) ?? null, sports: sportsOn(id), ...(b.cols === 128 ? { cols: 128 } : {}), ...(busTracker.enabled ? { bus: capOk(id, {}, 'bus') ? 'on' : 'fw' } : {}), ...(capOk(id, {}, 'metra') ? { metra: 'on' } : b.metra ? { metra: 'fw' } : {}), ...(keys.mine(id) ? { mine: true } : {}), ...(keys.linkOf(id) ? { link: keys.linkOf(id) } : {}) };
    });
  }
  // A removed board's live state (health, test alerts, chrono views).
  function forget(id) {
    keys.remove(id);
    healthOf.delete(id);
    seenAt.delete(id);
    tests.delete(id);
    colsChanged.delete(id);
    for (const m of [views, rainLines]) for (const k of [...m.keys()]) if (k.startsWith(`${id}:`)) m.delete(k);
  }

  // The day/night face's sun and spot: the subsolar point in tenths of a
  // degree at `now` (t), and the station's pixel on the 5.625° map. A wide
  // board (contract "Width") also gets its pixel on the 4.5° map (hw) and
  // today's sunrise and sunset (sr, ss: WeatherAPI's, as for auto brightness).
  function dayNightOf(st, now, wide = false, w = null) {
    const sun = subsolar(now);
    const here = st && st.lat <= 84.375 && st.lat > -61.875
      ? [Math.min(63, Math.floor((st.lon + 180) / 5.625)), Math.floor((84.375 - st.lat) / 5.625)] : null;
    const out = { dec: Math.round(sun.dec * 10), lon: Math.round(sun.lon * 10), t: Math.floor(now), here };
    if (!wide) return out;
    out.hw = st && st.lat <= 84 && st.lat > -60 ? [Math.min(79, Math.floor((st.lon + 180) / 4.5)), Math.floor((84 - st.lat) / 4.5)] : null;
    if (w && w.sunrise != null && w.sunset != null) { out.sr = w.sunrise; out.ss = w.sunset; }
    else if (st) {
      // Without WeatherAPI's times: today's, worked out from the sun (the
      // top limb at the horizon, -0.833°, as almanacs give them), searched
      // within 12 hours of local noon so both fall on today's date.
      const local = now + tzOffset(now), noon = now - (((local % 86400) + 86400) % 86400) + 43200;
      const sr = sunTime(noon, st.lat, st.lon, SUN_HORIZON, 1), ss = sunTime(noon, st.lat, st.lon, SUN_HORIZON, -1);
      if (sr != null && ss != null) { out.sr = sr; out.ss = ss; }
    }
    return out;
  }
  // The analog face's accent color, or null for the original amber.
  const accentOf = (board) => (board.analogAccent && board.analogAccent !== 'amber' ? ANALOG_ACCENTS[board.analogAccent] || null : null);
  const digitOf = (board) => (board.digitColor && board.digitColor !== 'white' ? DIGIT_COLORS[board.digitColor] || null : null);
  // The big digits' drop shadow: the digit color's partner (on unless set false), or null when off.
  const shadowOf = (board) => (board.digitShadow !== false ? DIGIT_SHADOWS[board.digitColor] || null : null);
  // The analog face's weather (and the wide Seventies face's temperature).
  const cwxOf = (wd) => (wd ? { temp: toWx(wd).temp, icon: toWx(wd).icon } : null);

  // The skyline face's parameters, or null without a station.
  // Without weather the sky still follows the sun: drawn as clear (no
  // clouds or rain to show), not a fixed night.
  const SKY_NO_WX = { code: 0, clouds: 0 };
  function skylineOf(board, w, wd, st, now) {
    if (!st) return null;
    try { return { face: 'skyline', ...toSkyline(w || SKY_NO_WX, {
      lat: st.lat, lon: st.lon, now, temp: wd && board.showTemp !== false ? wd.temp : null,
      boats: board.boats !== false, drift: board.cloudDrift, wheel: board.wheelSpeed,
      ripple: board.rippleSpeed, twinkle: board.twinkle !== false, fall: board.rainSpeed,
      wide: board.cols === 128,   // the two-panel board's sun sets behind other towers (wide-spec §6)
    }) }; }
    catch (e) { log.error('[board] skyline:', e.message); return null; }
  }

  // Every variant's data for the peek chooser: both forecast layouts, and
  // each clock face the board draws (the skyline's parameters, the analog
  // face's weather, the day/night face's sun, the gradient's inversion).
  function peekOf(board, w, wd, st, skyNow, now, caps) {
    const faces = {};
    if (caps.clock) faces.skyline = skylineOf(board, w, wd, st, skyNow);
    if (caps.face('analog') || (board.cols === 128 && caps.face('seventies'))) faces.cwx = cwxOf(wd);
    if (caps.face('daynight')) faces.dn = dayNightOf(st, now, board.cols === 128, w);
    if (caps.face('gradient') && board.gradInvert === true) faces.ginv = true;
    if (caps.face('digits') && board.colonBlink === false) faces.steady = true;
    if (caps.face('analog') && accentOf(board)) faces.cacc = accentOf(board);
    if ((caps.face('digits') || caps.face('daydate')) && digitOf(board)) faces.cdig = digitOf(board);
    if (caps.face('digits') && shadowOf(board)) faces.cshd = shadowOf(board);
    const wide = board.cols === 128;
    return { days: wd ? toDays(wd) : null, hours: wd ? toHours(wd) : null, ...(wide && wd ? { week: toWeek(wd), hours24: toDayHours(wd), ...(toWeek(wd) ? {} : { days3: toDays3(wd) }) } : {}), ...faces };
  }

  async function update(board, id, boot, preview = {}, caps = capsOf(id)) {
    // The clock screen's face: one other than the skyline only for firmware that draws it.
    const face = board.clockFace && board.clockFace !== 'skyline' && caps.face(board.clockFace) ? board.clockFace : 'skyline';
    if (boot) board = store.boot(id);
    // Another station previewed: the board's rows belong to its own station.
    if (preview.mapid && preview.mapid !== board.station.mapid) {
      const st = stationById.get(preview.mapid);
      board = { ...board, station: { mapid: st.mapid, name: st.short }, rows: [] };
    }
    for (const k of ['showHeader', 'showWeather', 'radarTime', 'baseballLayout']) if (preview[k] != null) board = { ...board, [k]: preview[k] };
    // The asking board's width (noteCols), over the saved one.
    if (preview.cols != null) {
      board = { ...board };
      if (preview.cols === 128) board.cols = 128;
      else delete board.cols;
    }
    // Night mode: its screen in place of the chosen one ('off': the chosen
    // screen, dark; see bright below).
    const night = nightOn(board, nowSecs());
    const nightDark = !!night && board.nightScreen === 'off';
    if (night && !nightDark) board = { ...board, screen: board.nightScreen };
    // A board without baseball left on (or copied with) the baseball screen
    // shows transit instead.
    const sports = sportsOn(id);
    if (!sports && board.screen === 'baseball') board = { ...board, screen: 'transit' };
    const st = stationById.get(board.station.mapid);
    // Weather and warnings are nice-to-haves: a failure just leaves them off.
    const soft = (what, p) => p.catch((e) => { log.error(`[board] ${what}:`, e.message); return null; });
    // Buses (design spec §5, "Buses"): for a board that has some, on firmware
    // that draws them (`hk=...:bus`), with a Bus Tracker key set. A 64 board
    // shows them as the 'bus' screen; two panels, beside the trains.
    const buses = busTracker.enabled && caps.bus && Array.isArray(board.buses) && board.buses.length ? board.buses : null;
    // The simulator's tests for this board (they expire on their own). Read
    // once, before the fetches: demo arrivals take Train Tracker's place, so
    // the station isn't asked for (and isn't polled) while they run.
    const test = activeTest(id, nowSecs());
    const demo = !!(test && test.arrivals && st);
    // A board asks Train Tracker (and keeps its station polled) only while it
    // shows the transit family (TRAIN_SCREENS), chosen or as a Cycle turn, on
    // a lit panel; otherwise its payload carries the last arrivals, unpolled
    // (tracker.peek). Boards on the clock or dark overnight cost no CTA calls:
    // the key's daily limit is shared by every board. The simulator and the
    // phone's previews always ask. Decided on the screen the board will draw:
    // `shows` (a press's `s`) over the chosen one; transit for one its
    // firmware can't draw (forBoard) or a Cycle with nothing it can.
    const showing = preview.shows || board.screen;
    const cycNow = showing === 'auto' ? cycleOf(board, caps, sports) : null;
    const drawn = cycNow ? (cycNow.length ? null : 'transit') : canDraw(showing, caps) ? showing : 'transit';
    const asksTrains = !preview.shownOnly || (!nightDark && (drawn
      ? TRAIN_SCREENS.includes(drawn)
      : cycNow.some((sc) => TRAIN_SCREENS.includes(sc))));
    const trains = demo ? null : asksTrains ? tracker.get(board.station.mapid) : (tracker.peek ? tracker.peek(board.station.mapid) : null);
    const [live, base, nwsAlerts, fc, busData] = await Promise.all([
      trains,
      st ? soft('weather', weather.get(st.lat, st.lon)) : null,
      st ? soft('nws', nws.get(st.lat, st.lon)) : null,
      st ? soft('nws-forecast', nwsForecast.get(st.lat, st.lon)) : null,
      buses ? soft('bus', busTracker.get(buses.map((b) => b.stpid))) : null,
    ]);
    const now = nowSecs();
    const data = demo ? { arrivals: demoArrivals(st, now), fetchedAt: now } : live;
    // WeatherAPI conditions with NWS's forecast fields (days, hours, hi/lo,
    // rain chance) laid over them.
    let w = base;
    try { w = withForecast(base, fc, now); } catch (e) { log.error('[board] nws-forecast:', e.message); }
    // Test weather from the simulator (expires with the test alerts): the
    // current conditions forced to one state and/or the sky at a test time
    // of day, on every weather display.
    const tw = test && test.weather && st ? test.weather : null;
    const skyNow = tw && tw.tod ? testSkyNow(tw.tod, st, now) : now;
    if (tw) w = testWeather(tw.kind, w, now, tw.tod || !w ? sunPos(skyNow, st.lat, st.lon).el > -0.83 : w.isDay);
    const stale = !data || now - data.fetchedAt > STALE_S;
    const wd = inUnit(w, board.tempUnit); // temperatures in the board's unit
    const wx = board.showWeather && wd ? toWx(wd) : null;
    // The row cap reserves space for the weather row only when there's weather to show.
    const cfg = { ...board, showWeather: !!wx, lines: st ? st.lines : null };
    let radarState = NO_RADAR;
    // A wide board (cols 128) gets the station's 128-wide frames (contract "Width").
    try { if (st) radarState = radar.want(st.mapid, st.lat, st.lon, { wide: board.cols === 128 }); }
    catch (e) { log.error('[board] radar:', e.message); }
    // Test radar loop from the simulator (expires with the test alerts).
    if (test && test.radar && st) {
      try { radarState = { ...radarState, ...(await testRadar.want(test.radar, st, nowSecs(), { wide: board.cols === 128 })) }; }
      catch (e) { log.error('[board] test radar:', e.message); }
    }
    // The weather screen draws the view chosen (wxView): only the radar view
    // draws the loop, and keeps its frames whatever the weather (an empty map
    // when dry). The other views get no frames.
    const radarView = board.wxView === 'radar';
    // Every kept frame, rain or not, for the peek chooser's radar view.
    const allFrames = { frames: radarState.frames, ft: radarState.ft };
    // The 5-day layout (wxView) draws when wx carries the days.
    const days = board.wxView === '5day' && wd ? toDays(wd) : null;
    const hours = board.wxView === 'hourly' && wd ? toHours(wd) : null;
    // A wide board (contract "Width") also gets the week (today and six
    // days) and the 24-hour slots when NWS has them, and `notop` with its
    // conditions bar off; the 64 fields stay for firmware without them.
    const wide = board.cols === 128;
    const week = wide && days ? toWeek(wd) : null;
    // Without the week (no NWS): the 3-day layout, today and two more.
    const days3 = wide && days && !week ? toDays3(wd) : null;
    const dayHours = wide && hours ? toDayHours(wd) : null;
    // The wide conditions' last line: the next sunrise or sunset (WeatherAPI's
    // times for today; after sunset, tomorrow's sunrise as today's + 1 day).
    const sun = wide && w && w.sunrise != null && w.sunset != null
      ? (now < w.sunrise ? { k: 'rise', t: w.sunrise } : now < w.sunset ? { k: 'set', t: w.sunset } : { k: 'rise', t: w.sunrise + 86400 }) : null;
    // The conditions screen's RAIN line (`rl`), buffered per board and station.
    const rlKey = `${id}:${board.station.mapid}`;
    const rl = wd ? rainLine(rainLines.get(rlKey), wd.pop) : false;
    if (wd) rainLines.set(rlKey, rl);
    if (wd) radarState = { ...radarState, wx: { ...toScreenWx(wd), ...(rl ? { rl: 1 } : {}), ...(board.tempUnit === 'C' ? { c: 1 } : {}), ...(days ? { days } : {}), ...(hours ? { hours } : {}), ...(week ? { week } : {}), ...(days3 ? { days3 } : {}), ...(dayHours ? { hours24: dayHours } : {}), ...(wide && board.wxTop === false ? { notop: 1 } : {}), ...(sun ? { sun } : {}) } };
    let alertLines = new Set(), alertWords = new Map();
    try {
      const list = alerts && alerts.get() ? alerts.get().alerts : [];
      alertLines = boardAlertLines(list);
      alertWords = boardAlertWords(list);
    } catch (e) { log.error('[board] alerts:', e.message); }
    // Test alerts from the simulator (expire on their own).
    if (test) for (const ln of test.lines) { alertLines.add(ln); if (!alertWords.has(ln)) alertWords.set(ln, 'MAJOR DELAYS'); }
    // Games only for a board that shows baseball (chosen, or a Cycle turn);
    // they never take over another screen.
    let games = [];
    const showsBaseball = board.screen === 'baseball' || (board.screen === 'auto' && Array.isArray(board.cycle) && board.cycle.includes('baseball'));
    if (sports && showsBaseball) try {
      games = mlbLive().get('forced', {
        teams: ['cubs', 'sox', 'post'],
        pre: board.bbPre * 60, final: board.bbFinal * 60,
        line: board.cols === 128,
      });
      games = prioritize(games, board.bbPriority, board.bbTeams);
    } catch (e) { log.error('[board] mlb:', e.message); }
    if (sports && test && test.game) games = [testGame(test.game, now, board.cols === 128), ...games];
    let warn = (test && test.warn) || pickWarn(nwsAlerts, now);
    // A wide board spells out when it ends (`until`, epoch s); a test warning
    // runs for the test's 10 minutes.
    if (warn && board.cols === 128) {
      const until = test && test.warn ? test.until : warnUntil(nwsAlerts, now);
      if (until != null) warn = { ...warn, until };
    }
    const cyc = cycleOf(board, caps, sports);
    const screen = resolveScreen(board, cyc);
    if (!radarView) radarState = { ...radarState, frames: [], ft: [] };
    const viewKey = `${id}:${board.station.mapid}`;
    // Two panels have room for the full name (stations.json `wide`), unless
    // the phone set a name of its own.
    const stName = board.cols === 128 && st && st.wide && board.station.name === st.short ? st.wide : board.station.name;
    const busPreds = busData ? busData.preds : [];
    // A 64 board on firmware that draws the ticker's time with a lowercase m
    // (`hk=...:tkm`) gets its ticker names fitted to the room that leaves.
    const tickerM = !!caps.tkm && board.cols !== 128;
    const { view, viewState, rows, ticker, bars, halves, arr } = format(data ? data.arrivals : [], cfg, {
      now, alerts: alertLines, alertWords, prevView: views.get(viewKey), tickerM,
      busRows: buses && board.cols === 128 ? busHalfRows(buses, busPreds, now, 1) : null,
    });
    views.set(viewKey, viewState);
    // The transit screen's own fields, as trains and (a 64 board) as buses:
    // the chosen one goes in the payload, the other in pv.tr for the peek
    // chooser. `stn` differs so the board starts the other's rows fresh.
    const trainView = { tv: null, stn: board.station.mapid, header: bars.showHeader ? stName : null, view, halves: halves || null, rows, ...(arr ? { arr } : {}), wx: bars.showWeather ? wx : null };
    const busScreen = buses && board.cols !== 128
      ? { tv: 'bus', stn: 'bus', header: board.showHeader ? BUS_HEADER : null, view: 'dest', halves: null, rows: busRows(buses, busPreds, now), wx }
      : null;
    const busView = !!busScreen && board.screen === 'bus';
    // Metra (design spec §5, "Metra"): for a board with a Metra station, on
    // firmware that draws it (`hk=...:metra`). Realtime isn't built, so
    // every train is schedule-only ('nokey').
    const metraOk = !!(caps.metra && board.metra && board.metra.stop);
    const metraOn = metraOk && board.screen === 'metra';
    let metra = null;
    if (metraOn) {
      try { metra = metraView(metraModel(), board.metra, now, { cols: board.cols === 128 ? 128 : 64, rt: 'nokey' }); }
      catch (e) { log.error('[board] metra:', e.message); metra = { rt: 'nokey', rows: [], mode: board.cols === 128 ? 'station' : 'one', exp: 1, stn: { name: '', lines: [] } }; }
    }
    // The peek chooser's other transit variants (contract "Peek"): `tr`, the
    // trains or the buses, whichever the payload isn't (with Metra on
    // screen, the trains); `trb`, the buses while Metra is on screen; `mt`,
    // the Metra object while it isn't.
    let peekTransit = {};
    if (caps.peek) {
      if (metraOn) peekTransit = { tr: trainView, ...(busScreen ? { trb: busScreen } : {}) };
      else if (busScreen) peekTransit = { tr: busView ? trainView : busScreen };
      if (metraOk && !metraOn) {
        try { peekTransit.mt = metraView(metraModel(), board.metra, now, { cols: board.cols === 128 ? 128 : 64, rt: 'nokey' }); }
        catch (e) { log.error('[board] metra:', e.message); }
      }
    }
    const tv = metraOn ? { tv: 'metra', stn: 'metra', header: null, view: 'dest', halves: null, rows: [], wx: null } : busView ? busScreen : trainView;
    // The buses view goes stale with Bus Tracker, not Train Tracker.
    const src = busView ? busData : data;
    return {
      v: board.v,
      now,
      tzo: tzOffset(now),
      stn: tv.stn, // the board starts transit and ticker fresh when it changes
      // Buses or Metra on the transit screen (contract "Buses", "Metra");
      // absent for trains.
      ...(metraOn ? { tv: 'metra', metra } : busView ? { tv: 'bus' } : {}),
      // Stops of the board's buses that Bus Tracker no longer knows (for the phone page).
      ...(busData && busData.gone.length ? { busGone: busData.gone } : {}),
      // Two chained panels (contract "Width"): absent on a 64-wide board.
      ...(board.cols === 128 ? { cols: 128 } : {}),
      // Metra's own staleness is in `metra.rt`; its schedule never goes stale.
      age: metraOn ? null : src ? Math.max(0, Math.round(now - src.fetchedAt)) : null,
      stale: metraOn ? 0 : (busView ? !src || now - src.fetchedAt > STALE_S : stale) ? 1 : 0,
      screen,
      rot: rotOf(board, screen, cyc),
      // The knob's ring and where the chosen screen sits on it (S3 chooser).
      knob: knobOf(board, { clock: caps.clock, announce: caps.announce, peek: caps.peek, faces: CLOCK_FACES.filter((f) => f === 'skyline' || caps.face(f)), bus: !!busScreen, metra: metraOk }),
      // Night mode's 'off': a dark panel, whatever the brightness setting
      // (and no light sensor), so the board's first knob turn selects and
      // ends the night (the S3 wakes a panel at 0 that way).
      bright: nightDark ? 0 : resolveBright(board, w, now),
      // Night mode on now: when it ends (epoch s), for the phone.
      ...(night ? { night: night.until } : {}),
      // The knob menu's units icon (caps.menu): the unit the temperatures are in.
      ...(caps.menu ? { tu: board.tempUnit === 'C' ? 'C' : 'F' } : {}),
      // Auto brightness on a board with a light sensor (contract: `ab`).
      ab: nightDark ? null : autoBrightOf(board),
      // Transit header and weather row as fitted to the destinations; the
      // ticker always shows its header (hiding it frees no room it can use).
      header: tv.header,
      // Divider lines under the top bar and over the bottom one, every view.
      headerDivider: board.headerDivider === true,
      tickerHeader: stName,
      // Header clock (transit and ticker) and line-colored labels.
      hclock: board.headerClock !== false,
      // Clock digits roll at each minute (off: they just change).
      croll: board.clockRoll !== false,
      hidden: busView ? [] : bars.hidden,
      view: tv.view,
      // Wide board, split view: the halves' direction labels (contract "Width").
      ...(tv.halves ? { halves: tv.halves } : {}),
      rows: tv.rows,
      // Nothing departing at an end of the line: the trains ending their
      // runs here, drawn under ARRIVING FROM (contract "Arriving rows").
      ...(tv.arr ? { arr: tv.arr } : {}),
      ticker,
      wx: tv.wx,
      warn,
      anim: animOf(board),
      tickerFill: board.tickerFill,
      radar: {
        // `visit`: always null (Rain nearby is retired); older S3 builds read it.
        // The lake mask only with the fill (radarLake 'outline': the shoreline).
        ...radarState, ...(board.radarLake === 'outline' ? { lake: undefined } : {}), visit: null, showTime: board.radarTime !== false, tempShadow: board.tempShadow === true, temp: wd ? toWx(wd).temp : null, icon: wd ? toWx(wd).icon : null,
        // Radar clock: the current time instead of the frame's; conditions under it.
        ...(board.radarClock && board.radarClock !== 'frame' ? { clock: board.radarClock } : {}),
        ...(board.radarCond === true ? { cond: true } : {}),
        // Precip brightness, percent (absent = 100).
        ...(board.radarBright != null && board.radarBright !== 100 ? { rb: board.radarBright } : {}),
      },
      // Clock screen: which face, and the skyline face's drawing parameters
      // (skyline.js; contract "Skyline"; null on the seventies face).
      cface: face,
      skyline: face === 'skyline' ? skylineOf(board, w, wd, st, skyNow) : null,
      // Analog face, and Seventies on a wide board: the temperature and icon
      // (contract "Analog", "Width"); null without weather.
      ...(face === 'analog' || (face === 'seventies' && board.cols === 128) ? { cwx: cwxOf(wd) } : {}),
      // Analog face: the accent color (the second hand, the calendar's day), absent = amber.
      ...(face === 'analog' && accentOf(board) ? { cacc: accentOf(board) } : {}),
      // Big digits and day/date faces: the time's color, absent = white.
      ...((face === 'digits' || face === 'daydate') && digitOf(board) ? { cdig: digitOf(board) } : {}),
      // Big digits face: the drop shadow's color, absent = none.
      ...(face === 'digits' && shadowOf(board) ? { cshd: shadowOf(board) } : {}),
      // Day/night face: the subsolar point and the board's spot (contract "Day/night").
      ...(face === 'daynight' ? { dn: dayNightOf(st, now, board.cols === 128, w) } : {}),
      // Gradient face: lit gradient digits on black (contract "Gradient").
      ...(face === 'gradient' && board.gradInvert === true ? { ginv: true } : {}),
      // Big digits face: a steady colon (contract "Big digits").
      ...(face === 'digits' && board.colonBlink === false ? { steady: true } : {}),
      // Announce screen: the message's lines for its style (contract "Announce").
      msg: msgOf(board),
      // Peek chooser (caps.peek): what the other variants draw from, so the
      // board can draw any of them while the knob turns (contract "Peek").
      ...(caps.peek ? { pv: { ...peekOf(board, w, wd, st, skyNow, now, caps), radar: allFrames, ...peekTransit } } : {}),
      // Baseball: on the maker's boards only (sportsOn); absent on the others.
      ...(sports ? {
        mlb: board.baseballLayout === 'logos' || board.baseballLayout === 'bands'
          ? { layout: board.baseballLayout, dim: board.logoBright / 100, games: games.map((g) => withLogos(g, board.baseballLayout === 'logos')), ...(board.bbPriority === 'all' ? { all: true } : {}) }
          : { layout: 'classic', games, ...(board.bbPriority === 'all' ? { all: true } : {}) },
      } : {}),
    };
  }

  // Logo crops a payload refers to, for server-side renders (sim.png).
  function logoBytes(body) {
    const out = {};
    for (const g of (body.mlb && body.mlb.games) || []) for (const sd of [g.away, g.home]) {
      if (sd.lg && !out[sd.lg]) { const b = logos.bytes(sd.lg); if (b) out[sd.lg] = b; }
    }
    return out;
  }

  async function route(req, res, parsed) {
    const parts = parsed.pathname.split('/').filter(Boolean); // ['board', ...]
    const [, first, ...rest] = parts;
    const method = req.method;

    // ---- board endpoints ----
    if (first === 'ping' && rest.length === 0) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      return send(res, 200, { ok: 1 });
    }

    if (first === 'version' && rest.length === 0) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      const board = store.get(String(parsed.query.b || ''));
      if (!board) return send(res, 404, { err: 'unknown_board' });
      noteHealth(String(parsed.query.b), parsed.query, nowSecs());
      seenAt.set(String(parsed.query.b), nowSecs());
      // An OTA offer when this S3 should run another build (firmware.js).
      let fw = null;
      try { fw = firmware.offer(board, parsed.query, nowSecs()); } catch (e) { log.error('[board] firmware offer:', e.message); }
      // A new owner's transfer: the board forgets its saved WiFi once per stamp (contract "Board keys").
      const wipe = keys.wipeOf(String(parsed.query.b));
      return send(res, 200, { v: board.v, now: nowSecs(), ...(fw ? { fw } : {}), ...(wipe ? { wipe } : {}) });
    }

    // An OTA build (contract: "Firmware"): streamed, exactly `size` bytes.
    if (first === 'firmware' && rest.length === 0) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      if (!store.get(String(parsed.query.b || ''))) return send(res, 404, { err: 'unknown_board' });
      const f = firmware.file(String(parsed.query.v || ''));
      if (!f) return send(res, 404, { err: 'unknown_build' });
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': f.size, 'Cache-Control': 'no-store' });
      const stream = fs.createReadStream(f.path);
      stream.on('error', (e) => { log.error('[board] firmware read failed:', e.message); res.destroy(); });
      stream.pipe(res);
      return;
    }

    if (first === 'update' && rest.length === 0) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      const id = String(parsed.query.b || '');
      // A board ID the server hasn't seen (a newly flashed board) is added
      // as a copy of the default board, so a second board needs no setup here.
      // A board set up for someone else (its own key, not the maker's) starts
      // from the defaults, not a copy of the maker's board.
      const board = store.get(id) || store.register(id, { fresh: keys.has(id) && !keys.mine(id) });
      if (!board) return send(res, 404, { err: 'unknown_board' });
      seenAt.set(id, nowSecs());
      const cols = noteCols(id, parsed.query);
      const caps = capsOf(id, { ...parsed.query, w: String(cols) });  // this request's width, not the saved one
      const asked = SCREENS.includes(parsed.query.s) && !canDraw(parsed.query.s, caps) ? 'transit' : parsed.query.s;
      const over = SCREENS.includes(asked) ? asked : null;
      const body = forBoard(await update(store.get(id), id, parsed.query.boot === '1', { cols, shownOnly: true, ...(over ? { shows: over } : {}) }, caps), caps);
      const shown = over || body.screen;
      return send(res, 200, caps.peek ? { ...body, for: shown } : sectionsFor(body, shown));
    }

    // The knob chose a category (s, one of knob.ring): the same as choosing
    // its screen on the phone (bumps v). Answers with the combined update for
    // the new screen, so the board needs no second request.
    if (first === 'select' && rest.length === 0) {
      if (method !== 'POST') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      const id = String(parsed.query.b || '');
      let board;
      try { board = store.select(id, String(parsed.query.s || ''), parsed.query.v != null ? String(parsed.query.v) : undefined); }
      catch (e) {
        if (e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
        throw e;
      }
      if (!board) return send(res, 404, { err: 'unknown_board' });
      holdNight(id);  // chosen during the night window: it stays until the window ends
      const cols = noteCols(id, parsed.query);
      const caps = capsOf(id, { ...parsed.query, w: String(cols) });  // this request's width, not the saved one
      const body = forBoard(await update(store.get(id), id, false, { cols, shownOnly: true }, caps), caps);
      return send(res, 200, caps.peek ? { ...body, for: body.screen } : sectionsFor(body, body.screen));
    }

    // The knob's menu (design spec §10, "Knob menu") changed a setting: the
    // panel off (k=off), or the temperature unit (k=unit, v F or C). The
    // same as the phone changing it (bumps v); answers like /board/select,
    // with the update that has the change in it.
    if (first === 'set' && rest.length === 0) {
      if (method !== 'POST') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      const id = String(parsed.query.b || '');
      const k = String(parsed.query.k || ''), val = String(parsed.query.v || '');
      const fields = k === 'off' ? { bright: 'off' } : k === 'unit' && (val === 'F' || val === 'C') ? { tempUnit: val } : null;
      if (!fields) return send(res, 400, { err: 'invalid', detail: 'k must be off, or unit with v F or C' });
      if (!store.get(id)) return send(res, 404, { err: 'unknown_board' });
      store.update(id, fields);
      const cols = noteCols(id, parsed.query);
      const caps = capsOf(id, { ...parsed.query, w: String(cols) });
      const body = forBoard(await update(store.get(id), id, false, { cols, shownOnly: true }, caps), caps);
      return send(res, 200, caps.peek ? { ...body, for: body.screen } : sectionsFor(body, body.screen));
    }

    // A cloud strip for the skyline face (contract "Cloud strips"): 1664
    // bytes, immutable (the id names the shape).
    if (first === 'sky' && rest.length === 1) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      if (!store.get(String(parsed.query.b || ''))) return send(res, 404, { err: 'unknown_board' });
      const bytes = stripBytes(rest[0]);
      if (!bytes) return send(res, 404, { err: 'unknown_strip' });
      return sendFrame(res, bytes);
    }

    // One radar frame for the board's station: 2048 bytes, immutable;
    // pk=4: packed to 1024 (radar.packFrame), as the board stores them.
    if (first === 'radar' && rest.length === 1) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      const board = store.get(String(parsed.query.b || ''));
      if (!board) return send(res, 404, { err: 'unknown_board' });
      const bytes = radar.frame(board.station.mapid, rest[0]) || testRadar.frame(rest[0]);
      return sendFrame(res, bytes && parsed.query.pk === '4' ? packFrame(bytes) : bytes);
    }

    // One team logo crop: 24 x 12 RGB (864 bytes), immutable (the id carries a hash).
    if (first === 'logo' && rest.length === 1) {
      if (method !== 'GET') return send(res, 405, { err: 'method' });
      if (!authed(req, parsed.query.b)) return send(res, 401, { err: 'bad_token' });
      if (!sportsOn(parsed.query.b)) return send(res, 404, { err: 'not_found' });
      return sendLogo(res, logos.bytes(rest[0]));
    }

    // CI publishes each signed build of main to beta (contract: "Firmware").
    // Its own token, good for this only; off unless FIRMWARE_DEPLOY_TOKEN is set.
    if (first === 'firmware-upload' && rest.length === 0) {
      if (!deployToken) return send(res, 404, { err: 'not_found' });
      if (method !== 'POST') return send(res, 405, { err: 'method' });
      if (!sameSecret(req.headers['x-deploy-token'], deployToken)) return send(res, 401, { err: 'bad_token' });
      try {
        const body = await readBody(req, MAX_FIRMWARE + 64 * 1024);
        const sig = req.headers['x-firmware-signature'] || null;
        // ?boot=<build>: that build's boot image (after the build itself).
        if (parsed.query.boot != null) {
          firmware.attachBoot(String(parsed.query.boot), body, { sig });
          return send(res, 200, { boot: String(parsed.query.boot) });
        }
        const st = firmware.upload(body, { sig, channel: 'beta', pinned: pinnedBuilds() });
        return send(res, 200, { beta: st.channels.beta });
      } catch (e) {
        if (e instanceof FirmwareError || e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
        throw e;
      }
    }

    // ---- control endpoints, under the secret path ----
    // The owner's control path (every board), or a per-board link
    // (/board/c/<link>/: that board only, `b` forced to it).
    let scope = null;
    let ctl = null;
    if (controlPath && first && sameSecret(first, controlPath)) ctl = rest;
    else if (first === 'c' && rest.length >= 1 && (scope = keys.idForLink(rest[0])) && store.get(scope)) ctl = rest.slice(1);
    if (ctl) {
      const sub = ctl.join('/');
      const isSimFile = ctl[0] === 'api' && (ctl[1] === 'radar' || ctl[1] === 'logo' || ctl[1] === 'sky') && ctl.length === 3;
      if (scope) {
        if (!SCOPED_OK.has(sub) && !isSimFile) return send(res, 404, { err: 'not_found' });
        if (sub === 'api/boards' && method !== 'GET') return send(res, 404, { err: 'not_found' });
        parsed.query.b = scope;
      }

      // Phone control page. Relative URLs need the trailing slash.
      if (sub === '') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        if (!parsed.pathname.endsWith('/')) {
          res.writeHead(301, { Location: parsed.pathname + '/' + (parsed.search || '') });
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        // A per-board link's page knows its board and hides the owner's controls.
        // It also learns the address to give a board it sets up, when that isn't its own.
        const globals = [scope && `window.BOARD_SCOPE = ${JSON.stringify(scope)};`, boardUrl && `window.BOARD_URL = ${JSON.stringify(boardUrl)};`].filter(Boolean).join(' ');
        res.end(globals ? CONTROL_HTML.toString('utf8').replace('<script>', `<script>${globals}</script>\n<script>`) : CONTROL_HTML);
        return;
      }

      // Destinations for the phone page's filter: every destination the
      // station's lines can show, plus any running now or already chosen.
      if (sub === 'api/destinations') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const st = stationById.get(String(parsed.query.mapid || ''));
        if (!st) return send(res, 400, { err: 'invalid', detail: `unknown mapid: ${parsed.query.mapid}` });
        const dests = stationDestinations(st);
        const live = new Set();
        try {
          const data = await tracker.get(st.mapid);
          for (const a of (data && data.arrivals) || []) if (!a.arr) live.add(`${a.ln}:${a.dest}`);  // not trains ending here
        } catch (e) { log.warn('[board] destinations: no live data:', e.message); }
        const board = store.get(String(parsed.query.b || ''));
        const chosen = board && board.station.mapid === st.mapid ? board.rows : [];
        for (const k of [...live, ...chosen]) if (!dests.includes(k)) dests.push(k);
        return send(res, 200, dests.map((key) => {
          const i = key.indexOf(':');
          return { key, ln: key.slice(0, i), name: key.slice(i + 1), live: live.has(key) ? 1 : 0 };
        }));
      }
      // Boards: GET the list; POST {id, from?, label?} to add one (a copy of
      // board `from`, or the defaults); DELETE ?b=<id> to remove one.
      if (sub === 'api/boards') {
        if (method === 'GET') return send(res, 200, scope ? boardList().filter((b) => b.id === scope).map((b) => ({ ...b, link: undefined })) : boardList());
        try {
          if (method === 'POST') {
            const body = await readJson(req);
            if (!body || typeof body !== 'object') throw new ValidationError('body must be an object');
            const from = body.from == null || body.from === '' ? null : String(body.from);
            store.create(String(body.id || ''), { from, label: body.label ?? '' });
            return send(res, 200, boardList());
          }
          if (method === 'DELETE') {
            const id = String(parsed.query.b || '');
            if (!store.remove(id)) return send(res, 404, { err: 'unknown_board' });
            forget(id);
            return send(res, 200, boardList());
          }
        } catch (e) {
          if (e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
          throw e;
        }
        return send(res, 405, { err: 'method' });
      }
      // Copy another board's settings onto this one (?b=<id>&from=<other>).
      if (sub === 'api/boards/copy') {
        if (method !== 'POST') return send(res, 405, { err: 'method' });
        let board;
        try { board = store.copy(String(parsed.query.b || ''), String(parsed.query.from || '')); }
        catch (e) {
          if (e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
          throw e;
        }
        if (!board) return send(res, 404, { err: 'unknown_board' });
        return send(res, 200, board);
      }
      // Board keys (keys.js), owner only. POST api/boards/key?b=<id>: a new
      // token and control link for that board (the token is shown once and
      // goes into its flash; a board running with the old one gets 401s);
      // DELETE: back to the shared token, link revoked. POST
      // api/boards/link?b=<id>: a new control link, the old one stops working.
      // A new owner (contract "Board keys"): POST api/boards/transfer?b=<id>
      // gives a keyed board a new control link (the old one stops working),
      // resets its settings to the defaults (name and firmware setting kept),
      // and (from the maker's page) tells the board to forget its saved WiFi.
      // From the board's own link it only relinks and resets: an old link
      // must not be able to wipe the current owner's WiFi.
      if (sub === 'api/boards/transfer') {
        if (method !== 'POST') return send(res, 405, { err: 'method' });
        const id = String(parsed.query.b || '');
        if (!store.get(id)) return send(res, 404, { err: 'unknown_board' });
        if (!keys.has(id)) return send(res, 400, { err: 'invalid', detail: 'this board has no key; give it one first' });
        store.reset(id);
        const t = keys.transfer(id, { now: nowSecs(), wipe: !scope });
        tests.delete(id);
        log.warn(`[board] board "${id}" transferred to a new owner`);
        return send(res, 200, { id, link: t.link, ...(t.wipe ? { wipe: t.wipe } : {}) });
      }
      if (sub === 'api/boards/key' || sub === 'api/boards/link') {
        const id = String(parsed.query.b || '');
        if (!store.get(id)) return send(res, 404, { err: 'unknown_board' });
        if (sub === 'api/boards/key' && method === 'POST') return send(res, 200, { id, ...keys.issue(id, { mine: parsed.query.mine === '1' }) });
        if (sub === 'api/boards/key' && method === 'DELETE') { keys.remove(id); return send(res, 200, { id, link: null }); }
        if (sub === 'api/boards/link' && method === 'POST') {
          const link = keys.relink(id);
          return link ? send(res, 200, { id, link }) : send(res, 400, { err: 'invalid', detail: 'this board has no key; give it one first' });
        }
        return send(res, 405, { err: 'method' });
      }
      if (sub === 'api/health') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        return send(res, 200, scope ? (healthOf.has(scope) ? { [scope]: healthOf.get(scope) } : {}) : Object.fromEntries(healthOf));
      }
      if (sub === 'api/state') {
        if (method === 'GET') return send(res, 200, scope ? { boards: { [scope]: store.get(scope) } } : store.all());
        if (method === 'POST') {
          const id = String(parsed.query.b || '');
          try {
            const patch = await readJson(req);
            if (scope && patch && patch.fw !== undefined && !SCOPED_FW.includes(patch.fw)) {
              throw new ValidationError(`fw must be one of ${SCOPED_FW.join(', ')}`);
            }
            checkSportsPatch(id, patch);
            const board = store.update(id, patch);
            // Night mode: new times or a new screen start without a hold; a
            // screen chosen during the window stays until it ends.
            if (['night', 'nightFrom', 'nightTo', 'nightScreen'].some((k) => k in patch)) store.setNightHold(id, null);
            if ('screen' in patch) holdNight(id);
            return send(res, 200, board);
          } catch (e) {
            if (e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
            throw e;
          }
        }
        return send(res, 405, { err: 'method' });
      }

      // Same payload as /board/update, for the simulator (the path is the credential).
      if (sub === 'api/update') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const id = String(parsed.query.b || '');
        const board = store.get(id);
        if (!board) return send(res, 404, { err: 'unknown_board' });
        const preview = previewOf(parsed.query);
        if (preview.err) return send(res, 400, { err: 'invalid', detail: preview.err });
        // `hk` previews a capability the board's firmware doesn't report yet
        // (sim?hk=metra).
        return send(res, 200, await update(board, id, false, preview, capsOf(id, { hk: parsed.query.hk })));
      }

      // Cloud strip for the simulator.
      // `ctl`, not `rest`: on a per-board link, rest[0] is the link.
      if (ctl[0] === 'api' && ctl[1] === 'sky' && ctl.length === 3) {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        return sendFrame(res, stripBytes(ctl[2]));
      }

      // Radar frame for the simulator (the path is the credential); `mapid`
      // for a previewed station.
      if (ctl[0] === 'api' && ctl[1] === 'radar' && ctl.length === 3) {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const board = store.get(String(parsed.query.b || ''));
        const mapid = String(parsed.query.mapid || '') || (board && board.station.mapid);
        if (!mapid) return send(res, 404, { err: 'unknown_board' });
        return sendFrame(res, radar.frame(mapid, ctl[2]) || testRadar.frame(ctl[2]));
      }

      // Team logos: GET status; POST a PNG to replace them: the whole sheet,
      // or with ?team=AB (and optional &crop=0-12) one team's logo. Kept
      // beside the board state, never in the repo.
      if (sub === 'api/logos') {
        if (method === 'GET') return send(res, 200, logos.status());
        if (method !== 'POST') return send(res, 405, { err: 'method' });
        let status;
        try {
          const body = await readBody(req, MAX_SHEET);
          const ab = parsed.query.team ? String(parsed.query.team) : null;
          const crop = parsed.query.crop != null && parsed.query.crop !== '' ? Number(parsed.query.crop) : null;
          status = ab ? logos.uploadOne(ab, body, crop) : logos.uploadSheet(body);
        } catch (e) { return send(res, 400, { err: 'invalid', detail: e.message }); }
        return send(res, 200, status);
      }
      // OTA builds: GET the builds and channels; POST a .bin (raw body) to
      // add one, with ?channel=beta|stable to point that channel at it;
      // DELETE ?v=<build> to remove one.
      if (sub === 'api/firmware') {
        try {
          if (method === 'GET') return send(res, 200, firmware.status());
          if (method === 'POST') {
            const body = await readBody(req, MAX_FIRMWARE + 64 * 1024);
            const channel = parsed.query.channel ? String(parsed.query.channel) : null;
            const sig = req.headers['x-firmware-signature'] || null;
            return send(res, 200, firmware.upload(body, { sig, channel, pinned: pinnedBuilds() }));
          }
          if (method === 'DELETE') return send(res, 200, firmware.remove(String(parsed.query.v || ''), pinnedBuilds()));
        } catch (e) {
          if (e instanceof FirmwareError || e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
          throw e;
        }
        return send(res, 405, { err: 'method' });
      }
      // A build's boot image (POST, raw body + X-Firmware-Signature), and
      // what Set up a board flashes: the boot image and the app, i.e. the
      // merged image up to the app's end (GET api/firmware/image?v=).
      if (sub === 'api/firmware/boot' || sub === 'api/firmware/image') {
        const v = String(parsed.query.v || '');
        try {
          if (sub === 'api/firmware/boot' && method === 'POST') {
            return send(res, 200, firmware.attachBoot(v, await readBody(req, 0x20000), { sig: req.headers['x-firmware-signature'] || null }));
          }
          if (sub === 'api/firmware/image' && method === 'GET') {
            const img = firmware.image(v);
            if (!img) return send(res, 404, { err: 'not_found', detail: firmware.has(v) ? `build ${v} has no boot image` : `unknown build: ${v}` });
            res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': img.length, 'Cache-Control': 'no-store' });
            res.end(img);
            return;
          }
        } catch (e) {
          if (e instanceof FirmwareError || e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
          throw e;
        }
        return send(res, 405, { err: 'method' });
      }
      // Point a channel at a build: {channel: beta|stable, v: <build> | null}.
      if (sub === 'api/firmware/channel') {
        if (method !== 'POST') return send(res, 405, { err: 'method' });
        try {
          const body = await readJson(req);
          if (!body || typeof body !== 'object') throw new ValidationError('body must be an object');
          return send(res, 200, firmware.setChannel(String(body.channel || ''), body.v == null ? null : String(body.v)));
        } catch (e) {
          if (e instanceof FirmwareError || e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
          throw e;
        }
      }
      // A logo crop for the simulator (the path is the credential).
      // Baseball logos only for boards with baseball (sportsOn): a buyer's
      // link gets none of the maker's art.
      if (ctl[0] === 'api' && ctl[1] === 'logo' && ctl.length === 3) {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        if (scope && !sportsOn(scope)) return send(res, 404, { err: 'not_found' });
        return sendLogo(res, logos.bytes(ctl[2]));
      }

      // Test alerts for this board: GET the active set, POST to replace it
      // (an empty set clears it).
      if (sub === 'api/test') {
        const id = String(parsed.query.b || '');
        if (!store.get(id)) return send(res, 404, { err: 'unknown_board' });
        const now = nowSecs();
        if (method === 'POST') {
          let t;
          try { t = validateTest(await readJson(req)); }
          catch (e) {
            if (e instanceof ValidationError) return send(res, 400, { err: 'invalid', detail: e.message });
            throw e;
          }
          // Demo arrivals are the maker's tool: a control link can't start them.
          if (scope && t.arrivals) return send(res, 400, { err: 'invalid', detail: 'arrivals is not available on a control link' });
          if (t.lines.length || t.warn || t.game || t.radar || t.weather || t.arrivals) tests.set(id, { ...t, until: now + (t.arrivals ? DEMO_S : TEST_S) });
          else tests.delete(id);
        } else if (method !== 'GET') {
          return send(res, 405, { err: 'method' });
        }
        const t = activeTest(id, now);
        // `arrivals` only on the maker's page: the simulator shows its
        // control when the field is there.
        const own = scope ? {} : { arrivals: (t && t.arrivals) || null };
        return send(res, 200, t ? { lines: t.lines, warn: t.warn, game: t.game || null, radar: t.radar || null, weather: t.weather || null, ...own, left: t.until - now } : { lines: [], warn: null, game: null, radar: null, weather: null, ...own, left: 0 });
      }

      // Station list for the simulator's picker.
      if (sub === 'api/stations') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' });
        res.end(stationList);
        return;
      }

      // Simulator page and the PNG frames it shows.
      if (sub === 'sim') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(SIM_HTML);
        return;
      }
      // Set up a board's scripts (scoped links never reach these: not in SCOPED_OK).
      if (sub === 'setup-image.js' || sub === 'setup-tools.js') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        let js = SETUP_IMAGE_JS;
        if (sub === 'setup-tools.js') {
          try { js = fs.readFileSync(SETUP_TOOLS_FILE); } catch (e) { return send(res, 404, { err: 'not_found', detail: 'not built: run npm run build' }); }
        }
        res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-cache' });
        res.end(js);
        return;
      }
      // The control page's picker tiles: fixed sample renders (base64 PNGs).
      if (sub === 'tiles.json') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' });
        res.end(CONTROL_TILES);
        return;
      }
      // draw.js and the fonts/icons it needs, for the simulator page.
      if (sub === 'draw.js' || sub === 'sim-assets.json') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const js = sub === 'draw.js';
        res.writeHead(200, { 'Content-Type': js ? 'application/javascript' : 'application/json', 'Cache-Control': 'no-cache' });
        res.end(js ? DRAW_JS : SIM_ASSETS);
        return;
      }
      if (sub === 'sim.png') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const id = String(parsed.query.b || '');
        const board = store.get(id);
        if (!board) return send(res, 404, { err: 'unknown_board' });
        const preview = previewOf(parsed.query);
        if (preview.err) return send(res, 400, { err: 'invalid', detail: preview.err });
        // screen=bus or metra: the buses or Metra as the board would draw
        // them (whatever its firmware); screen=transit on a board showing
        // either: its trains.
        const want = String(parsed.query.screen || '');
        const other = want === 'bus' || want === 'metra';
        const as = other || (want === 'transit' && (board.screen === 'bus' || board.screen === 'metra')) ? { ...board, screen: want } : board;
        const body = await update(as, id, false, preview, other ? { ...capsOf(id), [want]: true } : capsOf(id));
        const asked = other ? 'transit' : SCREENS.includes(want) && (want !== 'baseball' || body.mlb) ? want : null;
        const screen = asked || autoScreen(body, body.now);
        const radarMapid = preview.mapid || board.station.mapid;
        const frames = {};
        for (const fid of body.radar.frames) { const b = radar.frame(radarMapid, fid) || testRadar.frame(fid); if (b) frames[fid] = b; }
        const scale = Math.min(16, Math.max(1, parseInt(parsed.query.scale, 10) || 8));
        const frame = render(body, {
          screen,
          page: Math.max(0, parseInt(parsed.query.page, 10) || 0),
          blink: parsed.query.blink === '1',
          frames,
          logos: logoBytes(body),
          clouds: body.skyline && body.skyline.cl ? { [body.skyline.cl.id]: stripBytes(body.skyline.cl.id) } : {},
        });
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
        res.end(parsed.query.led === 'square' ? frame.toSquarePNG(scale) : frame.toPNG(scale));
        return;
      }

      // Raw MLB schedule (as the poller last fetched it) for recording fixtures.
      if (sub === 'api/raw/mlb') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const live = mlbLive();  // the owner asking for it starts the poller (it's lazy)
        const raw = live.raw ? live.raw() : null;
        if (!raw) return send(res, 503, { err: 'not_ready' });
        return send(res, 200, raw);
      }

      // Raw WeatherAPI response for a station's grid cell, for recording
      // fixtures (the response carries no key).
      if (sub === 'api/raw/weather') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const st = stationById.get(String(parsed.query.mapid || ''));
        if (!st) return send(res, 400, { err: 'invalid', detail: `unknown mapid: ${parsed.query.mapid || ''}` });
        if (!weather.raw) return send(res, 503, { err: 'not_ready' });
        try {
          return send(res, 200, await weather.raw(st.lat, st.lon));
        } catch (e) {
          log.error('[board] weather capture failed:', e.message);
          return send(res, 502, { err: 'upstream', detail: e.message });
        }
      }

      // The Metra picker (design spec §5, "Metra"): every line with its
      // stops in order outbound, from the schedule (which this first ask
      // starts downloading).
      if (sub === 'api/metra/stops') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const model = metraModel();
        if (!model) return send(res, 503, { err: 'no_schedule', detail: "Metra's schedule hasn't downloaded yet" });
        return send(res, 200, { lines: stopsByLine(model), through: model.through, published: model.published });
      }
      // The bus picker (design spec §5, "Buses"): every route, a route's
      // directions, its stops that way. Cached a day (bus-tracker.js).
      if (sub === 'api/bus/routes' || sub === 'api/bus/directions' || sub === 'api/bus/stops') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        if (!busTracker.enabled) return send(res, 503, { err: 'no_bus_key' });
        const rt = String(parsed.query.rt || ''), dir = String(parsed.query.dir || '');
        if (sub !== 'api/bus/routes' && !/^[A-Za-z0-9]{1,5}$/.test(rt)) return send(res, 400, { err: 'invalid', detail: 'rt must be a route' });
        if (sub === 'api/bus/stops' && !/^[A-Za-z ]{1,24}$/.test(dir)) return send(res, 400, { err: 'invalid', detail: 'dir must be a direction' });
        try {
          if (sub === 'api/bus/routes') return send(res, 200, { routes: await busTracker.routes() });
          if (sub === 'api/bus/directions') return send(res, 200, { directions: await busTracker.directions(rt) });
          return send(res, 200, { stops: await busTracker.stops(rt, dir) });
        } catch (e) {
          log.error('[board] bus lookup failed:', e.message);
          return send(res, 502, { err: 'upstream', detail: e.message });
        }
      }

      // Raw Bus Tracker response for recording fixtures (owner only):
      // fn=getpredictions&stpid=..., getroutes, getdirections&rt=, getstops&rt=&dir=.
      if (sub === 'api/raw/bus') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const { fn, b: _b, ...params } = parsed.query;
        void _b;
        let up;
        try {
          up = await capture.rawBus(String(fn || ''), params);
        } catch (e) {
          log.error('[board] bus capture failed:', e.message);
          return send(res, 502, { err: 'upstream', detail: e.message });
        }
        res.writeHead(up.status === 200 ? 200 : 502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(up.body);
        return;
      }

      // Raw Train Tracker response for recording fixtures.
      if (sub === 'api/raw/arrivals') {
        if (method !== 'GET') return send(res, 405, { err: 'method' });
        const mapid = String(parsed.query.mapid || '');
        if (!stationById.has(mapid)) return send(res, 400, { err: 'invalid', detail: `unknown mapid: ${mapid}` });
        let up;
        try {
          up = await capture.rawArrivals(mapid);
        } catch (e) {
          log.error('[board] capture failed:', e.message);
          return send(res, 502, { err: 'upstream', detail: e.message });
        }
        res.writeHead(up.status === 200 ? 200 : 502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(up.body);
        return;
      }
    }

    return send(res, 404, { err: 'not_found' });
  }

  return {
    store,
    // Always handles the request; never throws, so a board bug can't take
    // down the map's server.
    async handle(req, res, parsed) {
      try {
        await route(req, res, parsed);
      } catch (e) {
        log.error('[board] request failed:', e && e.stack ? e.stack : e);
        if (!res.headersSent) send(res, 500, { err: 'server' });
        else res.end();
      }
    },
  };
}

module.exports = { createBoard };
