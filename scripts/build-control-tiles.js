#!/usr/bin/env node
'use strict';
// The control page's picker tiles and screen thumbnails: one 64x32 render per
// option (Rows, Ticker, Buses, Metra, the two transit layouts, each weather view, each
// clock face), and a 128x32 one (`w:<tile>`) for wide boards, drawn by the reference renderer from fixed sample payloads
// (the parity scenarios in firmware/tests/scenarios.js), so a tile looks the
// same whatever the board is doing. Saved as PNGs (one pixel per LED; the page
// scales them up square) in server/board/control-tiles.json, served at
// `tiles.json`.
//
//   node scripts/build-control-tiles.js
//
// server/board/control-tiles.test.js fails when the saved tiles no longer
// match what the renderer draws: run this again after draw.js changes.

const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const { build } = require('../firmware/tests/scenarios');
const B = path.join(__dirname, '..', 'server', 'board');
const draw = require(path.join(B, 'render'));
const { normalize, format } = require(path.join(B, 'arrivals'));
const { parseCtaTime, tzOffset } = require(path.join(B, 'time'));

const OUT = path.join(__dirname, '..', 'server', 'board', 'control-tiles.json');

// Transit tiles: Morse's recorded arrivals, no alerts (the scenarios mostly
// carry alerts, for testing).
const WX = { icon: 'pcloudy_day', temp: 63, word: 'PT CLOUDY', hi: 69, lo: 51 };
function transit() {
  const json = JSON.parse(fs.readFileSync(path.join(B, 'fixtures', 'tt-arrivals', 'morse-2026-10-03-2316.json'), 'utf8'));
  const now = parseCtaTime(json.ctatt.tmst);
  const r = format(normalize(json, { log: { warn() {}, error() {} } }), { rows: [], showHeader: true, showWeather: true }, { now, alerts: new Set() });
  return { v: 1, now, tzo: tzOffset(now), screen: 'transit', bright: 100, header: 'MORSE', tickerHeader: 'MORSE',
    view: r.view, rows: r.rows, ticker: r.ticker, wx: r.bars.showWeather ? WX : null, warn: null, hclock: true };
}
// The Buses tile: three made-up buses at the same moment.
function buses() {
  const p = transit();
  const at = (...m) => m.map((x) => p.now + x * 60 - 20);
  const bus = (lbl, t) => ({ ln: 'BUS', lbl, t, s: t.map(() => 0), a: 0, k: 1 });
  return { ...p, tv: 'bus', stn: 'bus', header: 'BUSES', view: 'dest', rows: [bus('22 SB', at(6, 14)), bus('147 SB', at(1, 13)), bus('96 WB', [])] };
}
// The Metra tile: made-up trains at a through station (one direction on
// a 64, inbound | outbound on two panels).
function metra(cols) {
  const p = transit();
  const row = (t, d, h) => ({ ln: 'UP-N', c: '#008000', t: p.now + t * 60 - 20, s: 1, d, ...(h != null ? { h } : {}) });
  const stn = { name: 'RAVINIA PK', lines: [{ n: 'UP-N', c: '#008000' }] };
  const m = cols === 128
    ? { rt: 'nokey', mode: 'station', halves: ['INBOUND', 'OUTBOUND'], blk: 0, stn, rows: [row(4, 'CHICAGO', 0), row(34, 'CHICAGO', 0), row(94, 'CHICAGO', 0), row(12, 'WAUKEGAN', 1), row(42, 'KENOSHA', 1), row(72, 'WAUKEGAN', 1)] }
    : { rt: 'nokey', mode: 'one', label: 'OUTBOUND', blk: 0, stn, rows: [row(12, 'WAUKEGAN'), row(42, 'KENOSHA'), row(72, 'WAUKEGAN')] };
  return { ...p, tv: 'metra', stn: 'metra', rows: [], metra: m, ...(cols === 128 ? { cols } : {}) };
}
const OWN = {
  metra: () => draw.render(metra(64), { screen: 'transit' }),
  rows: () => draw.render(transit(), { screen: 'transit' }),
  ticker: () => draw.render(transit(), { screen: 'ticker' }),
  bus: () => draw.render(buses(), { screen: 'transit' }),
  // Wide only: the middle 64 columns of 9:42 PM.
  'face-words': () => {
    const now = Date.parse('2026-11-02T03:42:00Z') / 1000;
    const f = draw.render({ screen: 'clock', cface: 'words', cols: 128, tzo: tzOffset(now), now, bright: 100 }, { now });
    const px = new Uint8Array(64 * 32 * 3);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) px.set(f.get(x + 32, y), (y * 64 + x) * 3);
    return { px };
  },
};

// Tile name -> [scenario name, render index].
const PICKS = {
  'wx-now': ['weather screen normal', 0],
  'wx-5day': ['weather 5-day normal', 0],
  'wx-hourly': ['weather hourly normal', 0],
  'wx-radar': ['radar 40100-202008102100', 0],
  'face-skyline': ['skyline clear night', 0],
  'face-seventies': ['seventies 9:42', 0],
  'face-analog': ['analog 9:42:37 PM', 0],
  'face-daynight': ['daynight evening', 0],
  'face-gradient': ['gradient 12:58 fills the width', 0],
  'face-digits': ['digits 9:42', 0],
  'face-daydate': ['daydate wednesday 10:07 AM', 0],
};

// Wide boards (cols 128): the same tiles at 128 x 32, named `w:<tile>`; the
// page uses them on a wide board.
const WIDE_OWN = {
  'w:metra': () => draw.render(metra(128), { screen: 'transit' }),
  'w:face-words': () => {
    const now = Date.parse('2026-11-02T03:42:00Z') / 1000;
    return draw.render({ screen: 'clock', cface: 'words', cols: 128, tzo: tzOffset(now), now, bright: 100 }, { now });
  },
};
const WIDE_PICKS = {
  'w:rows': ['wide transit dest belmont-2026-10-03-2316.json rows header=true wx=true', 0],
  'w:ticker': ['wide ticker morse-2026-10-03-2316.json', 0],
  'w:wx-now': ['wide weather conditions, sunrise', 0],
  'w:wx-5day': ['wide weather week', 0],
  'w:wx-hourly': ['wide weather 24 hours', 0],
  'w:wx-radar': ['wide radar 40100-202008102100', 0],
  'w:face-skyline': ['wide skyline clear night', 0],
  'w:face-seventies': ['wide seventies 9:42', 0],
  'w:face-analog': ['wide analog November 1st', 0],
  'w:face-daynight': ['wide daynight evening', 0],
  'w:face-gradient': ['wide gradient 12:58', 0],
  'w:face-digits': ['wide digits 9:42', 0],
  'w:face-daydate': ['wide daydate 9:42 PM', 0],
};

function png(px, w = 64) {
  const rgb = Buffer.from(px, 'base64');
  const img = new PNG({ width: w, height: 32 });
  for (let i = 0; i < w * 32; i++) {
    const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
    // Unlit LEDs as the page's previews draw them.
    const off = !r && !g && !b;
    img.data[i * 4] = off ? 13 : r;
    img.data[i * 4 + 1] = off ? 13 : g;
    img.data[i * 4 + 2] = off ? 13 : b;
    img.data[i * 4 + 3] = 255;
  }
  return PNG.sync.write(img, { colorType: 2 }).toString('base64');
}

async function tiles() {
  const scenarios = new Map((await build()).map((s) => [s.name, s]));
  const out = {};
  for (const [name, fn] of Object.entries(OWN)) out[name] = png(Buffer.from(fn().px).toString('base64'));
  for (const [name, [scenario, i]] of Object.entries(PICKS)) {
    const s = scenarios.get(scenario);
    if (!s || !s.renders || !s.renders[i]) throw new Error(`no scenario render "${scenario}" #${i} for tile ${name}`);
    out[name] = png(s.renders[i].px);
  }
  for (const [name, fn] of Object.entries(WIDE_OWN)) out[name] = png(Buffer.from(fn().px).toString('base64'), 128);
  for (const [name, [scenario, i]] of Object.entries(WIDE_PICKS)) {
    const s = scenarios.get(scenario);
    if (!s || !s.renders || !s.renders[i]) throw new Error(`no scenario render "${scenario}" #${i} for tile ${name}`);
    if (Buffer.from(s.renders[i].px, 'base64').length !== 128 * 32 * 3) throw new Error(`tile ${name}: "${scenario}" isn't 128 wide`);
    out[name] = png(s.renders[i].px, 128);
  }
  return out;
}

module.exports = { tiles, PICKS, WIDE_PICKS, OUT };

if (require.main === module) {
  tiles().then((t) => {
    fs.writeFileSync(OUT, JSON.stringify(t, null, 1) + '\n');
    console.log(`wrote ${Object.keys(t).length} tiles to ${path.relative(process.cwd(), OUT)}`);
  }).catch((e) => { console.error(e); process.exit(1); });
}
