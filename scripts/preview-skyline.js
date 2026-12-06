#!/usr/bin/env node
'use strict';
// Skyline clock face previews: the server's parameters (skyline.js) drawn by
// the reference renderer (draw.js renderSkyline), as the board will show them.
//
//   node scripts/preview-skyline.js
//
// Writes docs/board/previews/skyline-states.png (every weather kind by day and
// by night), skyline-dusk.png (Oct 31, 2026, 5:00-6:50 PM, clear),
// skyline-motion.png (boats, rain, lightning over time), and for the wide
// board skyline-wide-states.png, skyline-wide-sunsets.png (the sun going
// down on Dec 21, Mar 20 and Jun 21: the check that the right panel's towers
// leave it in view) and skyline-wide-beam.png (the lighthouse's lamp
// through one turn).

const fs = require('fs');
const path = require('path');
const { render } = require('../server/board/render');
const { toSkyline } = require('../server/board/skyline');
const { stripBytes } = require('../server/board/clouds');
const { Frame } = require('../server/board/raster');
const { sunPos } = require('../server/board/sun');
const { sheet } = require('./mock-weather-lake');

const OUT = path.join(__dirname, '..', 'docs', 'board', 'previews');
const PLACE = { lat: 41.8917, lon: -87.590 };
const at = (iso) => Date.parse(iso) / 1000;
const DAY = at('2026-10-31T19:05:00Z'), NIGHT = at('2026-11-01T02:42:00Z');

function frame(w, now, { ms, warn = null, temp = 52, blink = false, wide = false } = {}) {
  const skyline = toSkyline({ temp, ...w }, { ...PLACE, now, temp, wide });
  const p = { now, screen: 'clock', bright: 100, warn, skyline, ...(wide ? { cols: 128 } : {}) };
  const clouds = skyline.cl ? { [skyline.cl.id]: stripBytes(skyline.cl.id) } : {};
  return render(p, { screen: 'clock', now, ms: ms != null ? ms : now * 1000 + 300, blink, clouds });
}
const label = (now) => new Date((now - 5 * 3600) * 1000).toISOString().slice(11, 16);
// A sheet of 128-wide frames, each under its title.
function wideSheet(cells, cols, scale) {
  const G = 4, TH = 8, rows = Math.ceil(cells.length / cols);
  const s = new Frame(cols * 128 + (cols + 1) * G, rows * (32 + TH + G) + G);
  cells.forEach(([title, f], i) => {
    const ox = G + (i % cols) * (128 + G), oy = G + Math.floor(i / cols) * (32 + TH + G);
    s.text('small', title, ox, oy + 5, '#606060');
    for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) s.set(ox + x, oy + TH + y, f.get(x, y));
  });
  return s.toPNG(scale);
}
// The evening moment the sun is `el` degrees up on the day of `noon` (a UTC time near local noon).
function sunAt(noon, el) {
  for (let t = at(noon); t < at(noon) + 12 * 3600; t += 20) if (sunPos(t, PLACE.lat, PLACE.lon).el <= el) return t;
  return at(noon) + 6 * 3600;
}

const KINDS = [
  ['CLEAR', { code: 0, clouds: 5 }], ['PARTLY', { code: 2, clouds: 35 }], ['MOSTLY', { code: 3, clouds: 70 }], ['OVERCAST', { code: 3, clouds: 95 }],
  ['RAIN', { code: 63, clouds: 100 }], ['SNOW', { code: 73, clouds: 100 }], ['FOG', { code: 45, clouds: 100 }], ['STORM', { code: 95, clouds: 100 }],
];

if (require.main === module) {
  fs.mkdirSync(OUT, { recursive: true });
  const states = [];
  for (const [name, w] of KINDS) {
    states.push([`${name}  DAY`, frame(w, DAY, { temp: name === 'SNOW' ? 28 : 52 })]);
    states.push([`${name}  NIGHT`, frame(w, NIGHT, { temp: name === 'SNOW' ? 26 : 48, ms: name === 'STORM' ? stormPeak(NIGHT) : undefined })]);
  }
  states.push(['TORNADO WARNING', frame({ code: 95, clouds: 100 }, NIGHT, { warn: { kind: 'tor', lvl: 'warning' } })]);
  states.push(['SEVERE TSTORM WATCH', frame({ code: 2, clouds: 40 }, DAY, { warn: { kind: 'svr', lvl: 'watch' } })]);
  fs.writeFileSync(path.join(OUT, 'skyline-states.png'), sheet(states, 2, 6));

  const dusk = [];
  for (let m = 0; m <= 110; m += 10) { const t = at('2026-10-31T22:00:00Z') + m * 60; dusk.push([label(t), frame({ code: 0, clouds: 5 }, t)]); }
  fs.writeFileSync(path.join(OUT, 'skyline-dusk.png'), sheet(dusk, 3, 6));

  const q = at('2026-10-31T19:00:00Z');            // 2:00 PM: the sailboat's quarter; 2:15 the speedboat's
  const motion = [
    ['SAIL 2:00:20', frame({ code: 0, clouds: 5 }, q, { ms: (q + 20) * 1000 })],
    ['SAIL 2:00:40', frame({ code: 0, clouds: 5 }, q, { ms: (q + 40) * 1000 })],
    ['SPEED OUT 2:15:05', frame({ code: 0, clouds: 5 }, q + 900, { ms: (q + 905) * 1000 })],
    ['SPEED BACK 2:15:24', frame({ code: 0, clouds: 5 }, q + 900, { ms: (q + 924) * 1000 })],
    ['RAIN +0 S', frame({ code: 63, clouds: 100 }, DAY, { ms: DAY * 1000 })],
    ['RAIN +1 S', frame({ code: 63, clouds: 100 }, DAY, { ms: DAY * 1000 + 1000 })],
  ];
  const sp = stormPeak(NIGHT);
  for (const dt of [-100, 0, 300, 800]) motion.push([`STRIKE ${(dt / 1000 + 0.15).toFixed(2)} S`, frame({ code: 95, clouds: 100 }, NIGHT, { ms: sp + dt })]);
  fs.writeFileSync(path.join(OUT, 'skyline-motion.png'), sheet(motion, 2, 6));

  // The wide board (wide-spec §6): the scene on the left panel, the lighthouse on the right.
  const wstates = [];
  for (const [name, w] of KINDS) {
    wstates.push([`${name}  DAY`, frame(w, DAY, { temp: name === 'SNOW' ? 28 : 52, wide: true })]);
    wstates.push([`${name}  NIGHT`, frame(w, NIGHT, { temp: name === 'SNOW' ? 26 : 48, ms: name === 'STORM' ? stormPeak(NIGHT) : undefined, wide: true })]);
  }
  fs.writeFileSync(path.join(OUT, 'skyline-wide-states.png'), wideSheet(wstates, 2, 5));
  const sunsets = [];
  for (const [name, noon] of [['DEC 21', '2026-12-21T18:00:00Z'], ['MAR 20', '2026-03-20T18:00:00Z'], ['JUN 21', '2026-06-21T18:00:00Z']]) {
    for (const el of [10, 8, 6, 4, 2, 0]) { const t = sunAt(noon, el); const f = frame({ code: 0, clouds: 0 }, t, { wide: true, temp: 60 }); sunsets.push([`${name}  SUN ${el}  ${toSkyline({ temp: 60, code: 0, clouds: 0 }, { ...PLACE, now: t, temp: 60, wide: true }).gl ? 'PATH' : 'NO PATH'}`, f]); }
  }
  fs.writeFileSync(path.join(OUT, 'skyline-wide-sunsets.png'), wideSheet(sunsets, 2, 5));
  const turn = Math.ceil(NIGHT * 1000 / 6000) * 6000;
  const beam = [0, 1000, 1500, 2100, 2600, 3000, 3400, 3900, 4400, 5000].map((dt) => [`BEAM ${(dt / 1000).toFixed(1)} S`, frame({ code: 0, clouds: 0 }, NIGHT, { ms: turn + dt, wide: true })]);
  fs.writeFileSync(path.join(OUT, 'skyline-wide-beam.png'), wideSheet(beam, 2, 5));
  console.log('wrote skyline-states.png, skyline-dusk.png, skyline-motion.png, skyline-wide-states.png, skyline-wide-sunsets.png, skyline-wide-beam.png to', path.relative(process.cwd(), OUT));
}

// A moment 0.15 s into a lightning strike near `now` (its peak).
function stormPeak(now) {
  const { strikeLevel } = require('../server/board/render');
  for (let ms = now * 1000; ms < now * 1000 + 60000; ms += 10) if (strikeLevel(ms) >= 0.99) return ms;
  return now * 1000;
}
