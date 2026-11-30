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

const OUT = path.join(__dirname, '..', 'hardware', 'bar-sleeve-case', 'site-screens');
// file name: [scenario name, which of its renders]
const PICK = {
  trains: ['transit morse-2026-10-03-2316.json header=true wx=true', 0],
  alerts: ['dest alert labels', 0],
  ticker: ['ticker header kept', 0],
  weather: ['weather screen normal', 0],
  'weather-days': ['weather 5-day normal', 0],
  'weather-hours': ['weather hourly normal', 0],
  radar: ['radar 40100-202008102100', 0],
  skyline: ['skyline partly day', 0],
  'skyline-dusk': ['skyline dusk +40 min', 0],
  'skyline-night': ['skyline rain night', 0],
  seventies: ['seventies 9:42', 0],
  analog: ['analog 9:42:37 PM', 0],
  'wide-trains': ['wide chrono clark/lake alerts', 0],
  'wide-weather': ['wide weather screen normal', 0],
  'wide-seventies': ['wide seventies Tuesday 9:42', 0],
  'wide-world': ['wide daynight evening', 0],
  'wide-words': ['wide words through the hour', 0],
  'wide-analog': ['wide analog November 1st', 0],
};

build().then((scenarios) => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [file, [name, k]] of Object.entries(PICK)) {
    const s = scenarios.find((x) => x.name === name && x.renders);
    if (!s) throw new Error(`no scenario named "${name}"`);
    const px = Buffer.from(s.renders[k].px, 'base64');
    const w = px.length / (32 * 3);
    const png = new PNG({ width: w, height: 32 });
    for (let i = 0; i < w * 32; i++) {
      png.data[i * 4] = px[i * 3]; png.data[i * 4 + 1] = px[i * 3 + 1]; png.data[i * 4 + 2] = px[i * 3 + 2]; png.data[i * 4 + 3] = 255;
    }
    fs.writeFileSync(path.join(OUT, `${file}.png`), PNG.sync.write(png));
    console.log(`${file}.png  ${w}x32  ${name}`);
  }
}).catch((e) => { console.error(e); process.exit(1); });
