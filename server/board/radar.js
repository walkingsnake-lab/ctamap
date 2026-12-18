'use strict';
// Radar frames for the board (design spec §7, contract "Radar"): NOAA MRMS
// seamless hybrid-scan reflectivity (SeamlessHSR), from NOAA's own files on
// AWS (radar-mrms.js), cropped around each board's station and reduced to a
// 64x32 indexed frame.
//
// When AWS can't give a frame, NWS's map service stands in for it
// (radar-nws.js): MRMS base reflectivity (the only product it serves) as a
// small crop around the stations, its colors read back as dBZ.
//
// Pipeline per frame: stream-decode only the rows around the station
// (radar-png.js) -> lcref-style index (dBZ = index * 0.5 - 32) -> average
// linear reflectivity per LED block -> levels (rain or snow) -> despeckle
// -> location marker. (The index scale is IEM's lcref palette, made from
// the same SeamlessHSR files: the board's first source, and its archive
// frames are still the test fixtures.)
// Memory: one source frame is decoded at a time and never held; each
// processed frame is 2048 bytes.

const https = require('https');
const { decodeRows } = require('./radar-png');
const { createNwsSource, GRID: NWS_GRID } = require('./radar-nws');
const { createMrmsSource } = require('./radar-mrms');

const W = 64, H = 32;
// Wide board (128 x 32; contract "Width", wide-spec §5): the map across all
// 128 columns, the station at WIDE_MX (about 100 mi of the west, where
// weather comes from), row 16. Its location key is the mapid plus "w".
const WIDE_W = 128, WIDE_MX = 69;
const wideKey = (mapid) => `${mapid}w`;
const isWide = (key) => String(key).endsWith('w');
const KM_PER_LED = 1.5 * 1.609344;      // ~1.5 mi per LED
const SPLIT_W = 39;                      // radar width in the split layout: cols 0-38, gray divider at 39, time panel 40-63
const SPLIT_TIME_BOX = [40, 0, W - 40, H];
// Full-width layout: the time stack sits top-right over open water. The
// box must be all water: 24 cols (22px time + margin) x 22 rows (stack on
// rows 2-19 + margin). Built per station by scripts/build-locations.js.
const FULL_TIME_BOX = [40, 0, 24, 22];
const SHORE = 6;
// Loop slots (MRMS files come every 2 minutes): the latest
// 6-minute time expected to exist and the 6-minute slots before it, 30
// minutes end to end. Each 6-minute step adds exactly one new frame and
// drops the oldest, so the board downloads one frame per step.
const STEP = 360;
const LOOP = 6;                          // frames in the loop
const KEEP = 8;                          // frames kept per location (a late frame doesn't evict a slot)
const ON_PX = 30, OFF_PX = 10;           // radar.on hysteresis (colored px); `on` is read only by the retired Rain nearby visit

const RAIN_DBZ = [15, 25, 35, 45, 55];   // -> values 1..5
const SNOW_DBZ = [10, 15, 20];   // -> values 8..10 (provisional; the Feb 2, 2022 storm averaged 11-18 dBZ)
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const FREEZING_CODES = new Set([56, 57, 66, 67]);
const MARKER = 7;
// WeatherAPI thundersnow codes: WMO calls them thunderstorms (95), but
// they're snow (weather.js passes WeatherAPI's code as `wa`).
const THUNDERSNOW = new Set([1279, 1282]);

// Palette index -> linear reflectivity Z. IEM mrms_lcref: dBZ = index * 0.5
// - 32 for 0..254; 255 is missing. Indices up to 65 (<= 0.5 dBZ) are drawn
// black by IEM and count as no echo.
const Z = new Float64Array(256);
for (let i = 66; i < 255; i++) Z[i] = Math.pow(10, (i * 0.5 - 32) / 10);
const dbzOf = (index) => (index === 255 ? null : index * 0.5 - 32);

// "YYYYMMDDHHMM" (UTC) for an epoch second.
const stampOf = (t) => new Date(t * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 12);
const timeOf = (stamp) => Date.UTC(+stamp.slice(0, 4), +stamp.slice(4, 6) - 1, +stamp.slice(6, 8), +stamp.slice(8, 10), +stamp.slice(10, 12)) / 1000;

// ESRI world file: x scale, 2 rotations, y scale, then the center of the
// top-left pixel. (IEM's older files give -130.0/55.0, newer -129.995/54.995.)
function parseWld(text) {
  const v = String(text).trim().split(/\s+/).map(Number);
  if (v.length < 6 || v.some((x) => !Number.isFinite(x)) || !v[0] || !v[3]) throw new Error('bad world file');
  return { dx: v[0], dy: v[3], x0: v[4], y0: v[5] };
}

// Lat/lon of an LED's center, for a station on the marker LED. Same math as
// geometry() below, used by scripts/build-locations.js for the water masks.
function ledCenter(lat, lon, x, y, width = W, mx = Math.floor(width / 2)) {
  const my = Math.floor(H / 2);
  const degLon = KM_PER_LED / (111.32 * Math.cos(lat * Math.PI / 180));
  const degLat = KM_PER_LED / 111.32;
  return [lon + (x - mx) * degLon, lat - (y - my) * degLat];
}

// Per-station layout and masks (server/board/locations/<mapid>.json), or
// the split layout without masks when a station has no file.
const locCache = new Map();
function hexRows(rows, width) {
  const out = new Uint8Array(width * H);
  rows.forEach((hex, y) => { for (let x = 0; x < width; x++) if ((parseInt(hex[x >> 2], 16) >> (3 - (x & 3))) & 1) out[y * width + x] = 1; });
  return out;
}
// The radar's water as 32 hex rows (cols / 4 digits: 16 for the 64 crop, 32
// for the wide one; high bit leftmost), for the payload's `radar.lake`; null
// with no water.
function lakeRows(water, width, cols = W) {
  if (!water || !water.some((v) => v)) return null;
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let n = 0; n < cols / 4; n++) {
      let d = 0;
      for (let b = 0; b < 4; b++) { const x = n * 4 + b; if (x < width && water[y * width + x]) d |= 8 >> b; }
      row += d.toString(16);
    }
    rows.push(row);
  }
  return rows;
}
// A wide key (mapid + "w") gets the file's 128-wide masks (`wide`).
function loadLocation(key) {
  if (locCache.has(key)) return locCache.get(key);
  const wide = isWide(key), mapid = wide ? String(key).slice(0, -1) : key;
  let loc = wide ? { split: false, width: WIDE_W, mx: WIDE_MX, timeBox: null, water: null, shore: null }
    : { split: true, width: SPLIT_W, timeBox: SPLIT_TIME_BOX, water: null, shore: null };
  try {
    const j = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'locations', `${mapid}.json`), 'utf8'));
    if (!wide) {
      loc = { split: j.split, width: j.width, timeBox: j.timeBox, water: hexRows(j.water, j.width), shore: hexRows(j.shore, j.width) };
      loc.lake = lakeRows(loc.water, loc.width);
    }
    else if (j.wide) {
      loc = { ...loc, water: hexRows(j.wide.water, WIDE_W), shore: hexRows(j.wide.shore, WIDE_W) };
      loc.lake = lakeRows(loc.water, WIDE_W, WIDE_W);
    }
  } catch (e) { /* no file: split layout, no masks */ }
  locCache.set(key, loc);
  return loc;
}

// Which source pixels feed which LED, for a station at lat/lon. The station
// lands on the marker LED (center of the radar area, or column mx). Each
// source pixel goes to the LED block containing its center.
function geometry(wld, lat, lon, width = W, mx = Math.floor(width / 2)) {
  const colsPer = KM_PER_LED / (wld.dx * 111.32 * Math.cos(lat * Math.PI / 180));
  const rowsPer = KM_PER_LED / (Math.abs(wld.dy) * 111.32);
  const sx = (lon - wld.x0) / wld.dx, sy = (lat - wld.y0) / wld.dy;
  const my = Math.floor(H / 2);
  const left = sx - (mx + 0.5) * colsPer, top = sy - (my + 0.5) * rowsPer;
  const x0 = Math.ceil(left), x1 = Math.ceil(left + width * colsPer) - 1;
  const y0 = Math.ceil(top), y1 = Math.ceil(top + H * rowsPer) - 1;
  const ledCol = new Int16Array(x1 - x0 + 1);
  for (let c = x0; c <= x1; c++) ledCol[c - x0] = Math.min(width - 1, Math.floor((c - left) / colsPer));
  const ledRow = (y) => Math.min(H - 1, Math.floor((y - top) / rowsPer));
  return { width, mx, my, x0, x1, y0, y1, ledCol, ledRow, colsPer, rowsPer };
}

// Accumulates one location's crop as rows stream by.
function accumulator(geo) {
  const sum = new Float64Array(geo.width * H), cnt = new Uint16Array(geo.width * H);
  return {
    geo,
    row(y, row) {
      const base = geo.ledRow(y) * geo.width;
      for (let c = geo.x0; c <= geo.x1; c++) {
        const k = base + geo.ledCol[c - geo.x0];
        sum[k] += Z[row[c]];
        cnt[k] += 1;
      }
    },
    // Mean dBZ per LED (-Infinity where there's no echo).
    dbz() {
      const out = new Float64Array(geo.width * H);
      for (let k = 0; k < out.length; k++) out[k] = cnt[k] && sum[k] > 0 ? 10 * Math.log10(sum[k] / cnt[k]) : -Infinity;
      return out;
    },
  };
}

// Whole-frame rain/snow decision from the location's current weather
// (contract "Snow mode"). w: parsed WeatherAPI weather (weather.js) or null.
function modeFor(w) {
  if (!w) return 'rain';
  if (SNOW_CODES.has(w.code) || THUNDERSNOW.has(w.wa)) return 'snow';
  if (w.temp <= 32 && !FREEZING_CODES.has(w.code)) return 'snow';
  return 'rain';
}

const isPrecip = (v) => (v >= 1 && v <= 5) || (v >= 8 && v <= 10);

// Mean dBZ grid -> the 2048-byte frame (4096 for a wide crop: 128 x 32):
// levels, water masked, despeckle, shoreline, marker. The time box is not
// cleared: the shoreline (and rain) draw under the time stack. loc:
// loadLocation() result (masks are on the crop's grid). Returns { bytes, colored }.
function toFrame(dbz, geo, mode, loc = null) {
  const levels = mode === 'snow' ? SNOW_DBZ : RAIN_DBZ;
  const first = mode === 'snow' ? 8 : 1;
  const w = geo.width;
  const lv = new Uint8Array(w * H);
  for (let k = 0; k < lv.length; k++) {
    let n = 0;
    while (n < levels.length && dbz[k] >= levels[n]) n++;
    lv[k] = n ? first + n - 1 : 0;
    if (loc && loc.water && loc.water[k]) lv[k] = 0; // water is masked black
  }
  // Despeckle: drop precip pixels with fewer than 2 precip neighbors.
  const OW = Math.max(W, w);  // the frame's width: 64 (a 39-wide split crop on the left), or 128
  const out = new Uint8Array(OW * H);
  let colored = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const v = lv[y * w + x];
    if (!v) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < H && lv[yy * w + xx]) n++;
    }
    if (n >= 2) { out[y * OW + x] = v; colored++; }
  }
  // Shoreline: the lake's edge pixels (water side), always drawn. Water is
  // masked, so rain never covers it.
  if (loc && loc.shore) {
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (loc.shore[y * w + x]) out[y * OW + x] = SHORE;
  }
  // Location marker: a white dot. The pixels around it keep their precip.
  const m = geo.my * OW + geo.mx;
  if (isPrecip(out[m])) colored--;
  out[m] = MARKER;
  return { bytes: out, colored };
}

// Decode one source frame for several locations at once.
// locs: [{ key, lat, lon, width }]. Returns Map key -> dBZ grid + geometry.
// pixels: how a non-palette source's pixels become indices: { gray16 } for
// MRMS's 16-bit PNG, { rgbIndex } (or the function itself) for the NWS
// fallback's colors.
async function crops(png, wld, locs, pixels = null) {
  const { rgbIndex = null, gray16 = null } = typeof pixels === 'function' ? { rgbIndex: pixels } : pixels || {};
  const accs = locs.map((l) => ({ key: l.key, acc: accumulator(geometry(wld, l.lat, l.lon, l.width, l.mx)) }));
  const y0 = Math.min(...accs.map((a) => a.acc.geo.y0));
  const y1 = Math.max(...accs.map((a) => a.acc.geo.y1));
  await decodeRows(png, {
    y0, y1, rgbIndex, gray16,
    onRow: (y, row) => { for (const a of accs) if (y >= a.acc.geo.y0 && y <= a.acc.geo.y1) a.acc.row(y, row); },
  });
  return new Map(accs.map((a) => [a.key, { dbz: a.acc.dbz(), geo: a.acc.geo }]));
}

// ---- network ----

function get(url, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout, headers: { 'User-Agent': 'ctamap-board (github.com/walkingsnake-lab/ctamap)' } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        const e = new Error(`HTTP ${res.statusCode}`);
        e.status = res.statusCode;
        return reject(e);
      }
      resolve(res);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

// The main source: the MRMS file nearest the slot, from AWS.
const fetchFrame = createMrmsSource({ get });

// ---- frame store and poller ----

// A stalled download must not block the poller forever (it runs one fetch
// at a time).
const FRAME_TIMEOUT_MS = 60000;
function withTimeout(promise, ms, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} timed out`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// Keeps processed frames per station for the stations boards are showing.
// One source frame is fetched per pass (newest missing first, then the rest
// of the loop), and only while a board has asked recently.
function createRadar({
  fetch = fetchFrame,
  // Stand-in source when fetch fails: (t, geometries) -> { wld, png, rgbIndex }
  // (radar-nws.js). Default: NWS's map service, with the default fetch only.
  fallback,
  weather = null,          // weather.js poller, for snow mode
  now = () => Date.now() / 1000,
  lag = 120,               // s before a frame is expected in the archive
  retry = 120,             // s before retrying a missing frame
  idle = 120,              // s without a board request before polling stops
  forget = 3600,           // s without one before a location's frames are dropped (memory)
  tick = 20000,            // ms between passes
  frameTimeoutMs = FRAME_TIMEOUT_MS,
  log = console,
} = {}) {
  const locs = new Map();     // mapid -> { lat, lon, wantedAt, frames: Map(stamp -> frame), on }
  const missing = new Map();  // stamp -> retry-after time
  let timer = null, busy = null;
  let nws = null;
  if (fallback === undefined && fetch === fetchFrame) {
    nws = createNwsSource({ get, now, log });
    fallback = nws.fetch;
  }
  let onFallback = false;     // the last frame came from the fallback (logged on change)

  // Loop slots, oldest first, ending at the latest 6-minute time expected
  // to exist.
  function slots() {
    const newest = Math.floor((now() - lag) / STEP) * STEP;
    return Array.from({ length: LOOP }, (_, i) => newest - (LOOP - 1 - i) * STEP).map(stampOf);
  }

  // One source frame: the main source's (AWS), else the fallback's. A slot
  // the main source simply doesn't have yet (404 within a step of when it's
  // due) waits for it, so normal frames all come from one source; an error,
  // or a slot still missing a step later (stalled), goes to the fallback.
  // Both failing throws the fallback's error (a 404 when neither has it).
  async function source(stamp, list) {
    try {
      const src = await fetch(stamp);
      if (onFallback) { onFallback = false; log.warn('[board] radar: MRMS on AWS is back'); }
      return src;
    } catch (e) {
      if (!fallback || (e.status === 404 && now() - timeOf(stamp) < lag + STEP)) throw e;
      const geos = list.map((l) => geometry(NWS_GRID, l.lat, l.lon, l.width, l.mx));
      const src = await fallback(timeOf(stamp), geos).catch((f) => {
        if (e.status !== 404 && f.status === 404) f.status = 0; // the main source's real failure still gets logged
        f.message = `AWS: ${e.message}; NWS: ${f.message}`;
        throw f;
      });
      if (!onFallback && e.status !== 404) { onFallback = true; log.warn(`[board] radar: MRMS on AWS failed (${e.message}); using NWS's map service`); }
      return src;
    }
  }

  async function processStamp(stamp, wanted) {
    const list = wanted.map(([key, l]) => ({ key, lat: l.lat, lon: l.lon, width: loadLocation(key).width, mx: loadLocation(key).mx }));
    const src = await source(stamp, list);
    let out;
    try { out = await crops(src.png, src.wld, list, { rgbIndex: src.rgbIndex || null, gray16: src.gray16 || null }); }
    finally { if (nws) nws.flushUnknown(); }
    for (const [key, l] of wanted) {
      const w = weather ? await weather.get(l.lat, l.lon, { wait: 0 }).catch(() => null) : null;
      const mode = modeFor(w);
      const { dbz, geo } = out.get(key);
      const f = toFrame(dbz, geo, mode, loadLocation(key));
      l.frames.set(stamp, { id: `${key}-${stamp}${mode === 'snow' ? 's' : ''}`, t: timeOf(stamp), mode, src: src.src || 'mrms', ...f });
      // Keep the newest KEEP frames.
      const old = [...l.frames.keys()].sort().slice(0, -KEEP);
      for (const s of old) l.frames.delete(s);
    }
  }

  async function pass() {
    if (busy) return busy;
    const run = (async () => {
      try {
        const t = now();
        // Locations no board has asked for in a while (a station previewed
        // once in the simulator, a board moved) go, frames and all; so do
        // retry marks for slots that left the loop.
        for (const [key, l] of locs) if (t - l.wantedAt > forget) locs.delete(key);
        const inLoop = new Set(slots());
        for (const stamp of missing.keys()) if (!inLoop.has(stamp)) missing.delete(stamp);
        const active = [...locs.entries()].filter(([, l]) => t - l.wantedAt <= idle);
        if (!active.length) return;
        const want = slots();
        // Newest slot first, then backfill.
        for (const stamp of [...want].reverse()) {
          if ((missing.get(stamp) || 0) > t) continue;
          const lacking = active.filter(([, l]) => !l.frames.has(stamp));
          if (!lacking.length) continue;
          try {
            await withTimeout(processStamp(stamp, lacking), frameTimeoutMs, `radar ${stamp}`);
            missing.delete(stamp);
          } catch (e) {
            missing.set(stamp, t + retry);
            if (e.status !== 404) log.error(`[board] radar ${stamp} failed: ${e.message}`);
          }
          break; // one source frame per pass
        }
        for (const [s, until] of missing) if (until < t - 3600) missing.delete(s);
      } catch (e) {
        log.error('[board] radar pass failed:', e && e.stack ? e.stack : e);
      }
    })();
    // Clear after assigning: a pass with nothing to do finishes synchronously,
    // so clearing inside it would run before `busy` is set and leave the
    // poller stuck "busy" forever.
    busy = run;
    run.then(() => { if (busy === run) busy = null; });
    return run;
  }

  return {
    // Marks the station wanted and returns the payload's `radar` object.
    // wide (a 128-wide board): the frames are the station's 128-wide crops
    // (`wide: 1`); `on` still comes from the 64 crop.
    want(mapid, lat, lon, { wide = false } = {}) {
      const loop = (key) => {
        if (!locs.has(key)) locs.set(key, { lat, lon, wantedAt: 0, frames: new Map(), on: false });
        const l = locs.get(key);
        l.wantedAt = now();
        const oldest = timeOf(slots()[0]);
        const inLoop = [...l.frames.values()].filter((f) => f.t >= oldest).sort((a, b) => a.t - b.t);
        const latest = inLoop[inLoop.length - 1];
        // One source per loop: the fallback draws a different product (base
        // reflectivity, ~1.5 dB weaker), so a loop mixing them would pulse.
        // While the sources change over, the loop is just the newest's frames.
        const frames = latest ? inLoop.filter((f) => f.src === latest.src) : inLoop;
        if (!latest) l.on = false;
        else if (latest !== l.judged) {
          // Hysteresis on the newest frame's precip pixel count.
          if (!l.on && latest.colored >= ON_PX) l.on = true;
          else if (l.on && latest.colored < OFF_PX) l.on = false;
          l.judged = latest;
        }
        return { on: l.on, frames: frames.map((f) => f.id), ft: frames.map((f) => f.t) };
      };
      const narrow = loop(mapid);
      const loc = loadLocation(mapid);
      if (!wide) return { ...narrow, timeBox: loc.timeBox, split: loc.split, ...(loc.lake ? { lake: loc.lake } : {}) };
      const w = loop(wideKey(mapid));
      const wl = loadLocation(wideKey(mapid)).lake;
      return { on: narrow.on, frames: w.frames, ft: w.ft, timeBox: loc.timeBox, split: loc.split, wide: 1, ...(wl ? { lake: wl } : {}) };
    },
    // A kept frame's bytes for this station, or null.
    frame(mapid, id) {
      for (const key of [mapid, wideKey(mapid)]) {
        const l = locs.get(key);
        if (l) for (const f of l.frames.values()) if (f.id === id) return f.bytes;
      }
      return null;
    },
    pass,
    slots,
    start() {
      if (!timer) {
        timer = setInterval(() => { pass(); }, tick);
        timer.unref();
      }
      return this;
    },
    stop() { clearInterval(timer); timer = null; },
  };
}

// A frame packed for the board: two pixels a byte, the left one in the high
// nibble (values are 0-10). 1024 bytes instead of 2048, so the board's
// frame buffers take half the memory (and the download is half the size).
function packFrame(bytes) {
  const out = new Uint8Array(bytes.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = (bytes[2 * i] << 4) | bytes[2 * i + 1];
  return out;
}

module.exports = { packFrame,
  parseWld, geometry, accumulator, modeFor, toFrame, crops, createRadar,
  ledCenter, loadLocation, stampOf, timeOf, dbzOf, W, H, WIDE_W, WIDE_MX, wideKey, SPLIT_W, SPLIT_TIME_BOX, FULL_TIME_BOX, SHORE, ON_PX, MARKER,
};
