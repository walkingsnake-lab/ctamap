#!/usr/bin/env node
'use strict';
// The 64 ticker's lowercase m and the status red (design spec §4, §6;
// Dec 17, 2026), drawn by the reference renderer: what firmware from before
// draws (`min`, the older short names) beside what a build with the `tkm`
// capability draws. Made-up times.
//   node scripts/mock-ticker-m.js   -> docs/board/mockups/rows-review/ticker-m-64.png

const fs = require('fs');
const path = require('path');
const { render } = require('../server/board/render');
const { Frame } = require('../server/board/raster');
const { format } = require('../server/board/arrivals');

const OUT = path.join(__dirname, '..', 'docs', 'board', 'mockups', 'rows-review', 'ticker-m-64.png');
const now = 1795563720; // 5:42
const base = { v: 1, now, tzo: -21600, bright: 100, view: 'dest', hclock: true, warn: null, radar: { on: false, visit: null }, wx: null };
const train = (ln, dest, dir, m, rn) => ({ ln, dest, known: true, dir, t: now + m * 60 - 20, s: 0, rn });
const GREEN = [train('GR', 'Ashl/63', 5, 12, '1'), train('GR', 'Cg Grove', 5, 22, '2')];
const BLUE = [train('BL', 'Forest Pk', 5, 12, '3'), train('BL', 'Rosemont', 1, 24, '4')];
const SOON = [train('BL', 'Forest Pk', 5, 0.5, '5'), train('PK', '54/Crmk', 5, 9, '6')];
const cfg = { rows: [], showHeader: true, showWeather: false };
const ticker = (header, arrivals, tkm, alerts = []) => {
  const r = format(arrivals, cfg, { now, tickerM: tkm, alerts: new Set(alerts) });
  return render({ ...base, screen: 'ticker', header, rows: r.rows, ticker: r.ticker, ...(tkm ? { tkm: true } : {}) }, { now });
};
const rows = (header, arrivals, alerts, extra = {}) => {
  const r = format(arrivals, cfg, { now, alerts: new Set(alerts) });
  return render({ ...base, screen: 'transit', header, rows: r.rows, ticker: [], ...extra }, { now });
};

const mocks = [
  ['BEFORE: min', ticker('INDIANA', GREEN, false)],
  ['BEFORE: min', ticker('DAMEN', BLUE, false)],
  ['BEFORE: min', ticker('DAMEN', SOON, false)],
  ['BUILT: m', ticker('INDIANA', GREEN, true)],
  ['BUILT: m', ticker('DAMEN', BLUE, true)],
  ['BUILT: m', ticker('DAMEN', SOON, true)],
  ['RED: ALERT', rows('DAMEN', [...BLUE, train('BL', "O'Hare", 1, 3, '7')], ['BL'])],
  ['RED: STALE LINE', rows('DAMEN', BLUE, [], { stale: 1 })],
  ['RED: TICKER ALERT', ticker('DAMEN', BLUE, true, ['BL'])],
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
