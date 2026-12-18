#!/usr/bin/env node
'use strict';
// Row labels and the third time (design spec §5, Rows; Dec 17, 2026): what
// the server sends, drawn by the reference renderer, beside the two-times-
// everywhere option that wasn't taken. Made-up times.
//   node scripts/mock-row-labels.js   -> docs/board/mockups/rows-review/labels-64.png

const fs = require('fs');
const path = require('path');
const { render } = require('../server/board/render');
const { Frame } = require('../server/board/raster');
const { format } = require('../server/board/arrivals');

const OUT = path.join(__dirname, '..', 'docs', 'board', 'mockups', 'rows-review', 'labels-64.png');
const now = 1795563720; // 5:42
const WX = { icon: 'cloudy', temp: 41, word: 'CLOUDY', hi: 44, lo: 35 };
const base = { v: 1, now, tzo: -21600, screen: 'transit', bright: 100, view: 'dest', hclock: true, warn: null, radar: { on: false, visit: null }, wx: WX, ticker: [] };
const trains = (ln, dest, dir, mins) => mins.map((m, i) => ({ ln, dest, known: true, dir, t: now + m * 60 - 20, s: 0, rn: `${ln}${dest}${i}` }));
const BLUE = [...trains('BL', "O'Hare", 1, [2, 9, 17]), ...trains('BL', 'Forest Pk', 5, [4, 12, 21])];
const GREEN = [...trains('GR', 'Harlem', 1, [3, 13, 24]), ...trains('GR', 'Ashl/63', 5, [6, 16, 27]), ...trains('GR', 'Cg Grove', 5, [11, 22, 31])];
const rowsOf = (arrivals, alerts = []) => format(arrivals, { rows: [], showHeader: true, showWeather: true }, { now, alerts: new Set(alerts) }).rows;
// The option not taken: every row cut to two times.
const two = (rows) => rows.map((r) => ({ ...r, t: r.t.slice(0, 2), s: r.s.slice(0, 2) }));
const draw = (header, rows) => render({ ...base, header, rows }, { now });

const mocks = [
  ['BUILT: BLUE', draw('DAMEN', rowsOf(BLUE))],
  ['BUILT: GREEN', draw('INDIANA', rowsOf(GREEN))],
  ['BLUE, ALERT', draw('DAMEN', rowsOf(BLUE, ['BL']))],
  ['NOT TAKEN: ALL 2', draw('DAMEN', two(rowsOf(BLUE)))],
  ['NOT TAKEN: ALL 2', draw('INDIANA', two(rowsOf(GREEN)))],
  ['GREEN, ALERT', draw('INDIANA', rowsOf(GREEN, ['GR']))],
];

const GAP = 6, TH = 8, PW = 64, PH = 32, COLS = 3;
const sheet = new Frame(COLS * PW + (COLS + 1) * GAP, Math.ceil(mocks.length / COLS) * (TH + PH + GAP) + GAP);
mocks.forEach(([title, f], i) => {
  const ox = GAP + (i % COLS) * (PW + GAP), oy = GAP + Math.floor(i / COLS) * (TH + PH + GAP);
  sheet.text('small', title, ox, oy + 5, '#808080');
  // Unlit LEDs a step above the page, so each panel's edge shows.
  for (let y = 0; y < PH; y++) for (let x = 0; x < f.w; x++) {
    const p = f.get(x, y);
    sheet.set(ox + x, oy + TH + y, p[0] || p[1] || p[2] ? p : [5, 5, 5]);
  }
});
fs.writeFileSync(OUT, sheet.toPNG(6, [0, 0, 0]));
console.log(`wrote ${path.relative(process.cwd(), OUT)}`);
