'use strict';
// Screens for the product-page renders (hardware/bar-sleeve-case/src/render_site.py):
//
//   node scripts/site-screens.js
//
// Draws a handful of the parity scenarios (firmware/tests/scenarios.js) with the
// reference renderer and writes each as a PNG, one pixel per LED, into
// hardware/bar-sleeve-case/site-screens/. They are what the board draws for those
// payloads, so the renders show real screens. Run it again after a layout change.

const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const { build } = require('../firmware/tests/scenarios');
const { render } = require('../server/board/render');

const OUT = path.join(__dirname, '..', 'hardware', 'bar-sleeve-case', 'site-screens');
// file name: [scenario name, which of its renders, optional change to its payload]. The changes keep the made-up
// data consistent with the page's copy (the hero's "eight minutes"; a high of 63 that the hourly and 5-day agree with).
const min = (p, ...m) => m.map((x) => p.now + Math.round(x * 60));
const HOURS = [{ h: '3P', icon: 'sun', t: 62 }, { h: '6P', icon: 'cloudy', t: 59 }, { h: '9P', icon: 'pcloudy_night', t: 54 }, { h: '12A', icon: 'moon', t: 51 }];
const DAYS = [{ d: 'MO', hi: 64, icon: 'sun' }, { d: 'TU', hi: 67, icon: 'sun' }, { d: 'WE', hi: 58, icon: 'rain' }, { d: 'TH', hi: 52, icon: 'cloudy' }, { d: 'FR', hi: 55, icon: 'pcloudy_day' }];
const wx = (p, k, v) => ({ ...p, radar: { ...p.radar, wx: { ...p.radar.wx, [k]: v } } });
const PICK = {
  // Howard in 8, 17 and 26 minutes; 95th in 4 and 14, both live (the recording's 95th times are schedule-based)
  trains: ['transit morse-2026-10-03-2316.json header=true wx=true', 0, (p) => ({
    ...p, rows: [{ ...p.rows[0], t: min(p, 7.6, 16.6, 25.6), s: [0, 0, 0] }, { ...p.rows[1], t: min(p, 3.6, 13.6), s: [0, 0] }] })],
  // the same screen with the clock at 7:42 in the morning (everything moved about 8 h 26 min later)
  'trains-am': ['transit morse-2026-10-03-2316.json header=true wx=true', 0, (p) => {
    const d = 30400, now = p.now + d, at = (...m) => m.map((x) => now + Math.round(x * 60));
    return { ...p, now, rows: [{ ...p.rows[0], t: at(7.6, 16.6, 25.6), s: [0, 0, 0] }, { ...p.rows[1], t: at(3.6, 13.6), s: [0, 0] }] };
  }],
  // a Red Line alert only: the Brown Line rows unmarked
  // the same Morse screen with a major Red Line alert: the mark beside both rows (both are Red Line trains)
  alerts: ['transit morse-2026-10-03-2316.json header=true wx=true', 0, (p) => ({
    ...p, rows: [{ ...p.rows[0], t: min(p, 7.6, 16.6, 25.6), s: [0, 0, 0], a: 1, al: p.rows[0].lbl }, { ...p.rows[1], t: min(p, 3.6, 13.6), s: [0, 0], a: 1, al: p.rows[1].lbl }] })],
  // Morse on the 128, with the same trains as the 64's screen above
  'wide-morse': ['wide transit dest morse-2026-10-03-2316.json rows header=true wx=true', 0, (p) => ({
    ...p, rows: [{ ...p.rows[0], t: min(p, 7.6, 16.6, 25.6, 34.6, 43.6), s: [0, 0, 0, 0, 0] }, { ...p.rows[1], t: min(p, 3.6, 13.6, 24.6), s: [0, 0, 0] }] })],
  // the same station on both sizes, for the first screen (the 64 recording's header is a test default)
  belmont: ['transit belmont-2026-10-03-2316.json header=true wx=true', 0, (p) => ({ ...p, header: 'BELMONT' })],
  // three bus stops near Morse (sample times); the bus screen as a 64 board draws it, with its header and weather strip
  buses: ['bus rows renamed, dividers', 0, (p) => ({
    ...p, headerDivider: false, rows: [['22 SB', 6.4, 14.5], ['147 SB', 0.3, 12.6], ['155 WB', 9.2, 21.1]]
      .map(([lbl, a, b]) => ({ ln: 'BUS', lbl, t: min(p, a, b), s: [0, 0], a: 0, k: 1 })) })],
  // Metra from Ravenswood, inbound: times made up, from the schedule (grey), as every Metra row is until there's a key
  metra: ['metra 64 outbound', 0, (p) => ({
    ...p, metra: { ...p.metra, label: 'INBOUND', stn: { name: 'RAVENSWOOD', lines: [{ n: 'UP-N', c: '#008000' }] },
      rows: [20, 58, 100, 142].map((m) => ({ ln: 'UP-N', c: '#008000', t: p.now + m * 60, s: 1, d: 'OGILVIE' })) } })],
  ticker: ['ticker header kept', 0],
  weather: ['weather screen normal', 0],
  'weather-days': ['weather 5-day normal', 0, (p) => wx(p, 'days', DAYS)],
  'weather-hours': ['weather hourly normal', 0, (p) => wx(p, 'hours', HOURS)],
  radar: ['radar 40450-202008102100', 0],
  skyline: ['skyline partly day', 0],
  'skyline-dusk': ['skyline dusk +40 min', 0],
  'skyline-night': ['skyline rain night', 0],
  seventies: ['seventies 9:42', 0],
  analog: ['analog 9:42:37 PM', 0],
  'wide-trains': ['wide transit dest belmont-2026-10-03-2316.json rows header=true wx=true', 0],
  'wide-weather': ['wide weather screen normal', 0],
  'wide-seventies': ['wide seventies Tuesday 9:42', 0],
  'wide-world': ['wide daynight evening', 0],
  'wide-words': ['wide words through the hour', 0],
  'wide-analog': ['wide analog November 1st', 0],
};

const bytes = (o) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Uint8Array.from(v)])) : undefined);

build().then((scenarios) => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [file, [name, k, change]] of Object.entries(PICK)) {
    const s = scenarios.find((x) => x.name === name && x.renders);
    if (!s) throw new Error(`no scenario named "${name}"`);
    const px = change
      ? Buffer.from(render(change(s.payload), { ...s.renders[k].opts, frames: bytes(s.frames), logos: bytes(s.logos), clouds: bytes(s.clouds) }).px)
      : Buffer.from(s.renders[k].px, 'base64');
    const w = px.length / (32 * 3);
    const png = new PNG({ width: w, height: 32 });
    for (let i = 0; i < w * 32; i++) {
      png.data[i * 4] = px[i * 3]; png.data[i * 4 + 1] = px[i * 3 + 1]; png.data[i * 4 + 2] = px[i * 3 + 2]; png.data[i * 4 + 3] = 255;
    }
    fs.writeFileSync(path.join(OUT, `${file}.png`), PNG.sync.write(png));
    console.log(`${file}.png  ${w}x32  ${name}`);
  }
}).catch((e) => { console.error(e); process.exit(1); });
