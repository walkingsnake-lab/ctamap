'use strict';
// Helpers shared by the draw*.test.js files (the reference renderer,
// server/board/draw.js, through render.js). Not a test file itself.

const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');

const NOW = 1_800_000_000;

const min = (m) => NOW + m * 60 - 5; // shows as m (minutes round up)

function payload(rows, ticker = []) {
  return { v: 1, now: NOW, age: 0, screen: 'transit', bright: 100, header: 'TEST', rows, ticker, wx: null, warn: null };
}

// Lit pixels of a given color inside a box.
function count(f, color, x0, y0, x1, y1) {
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (hex(f.get(x, y)) === color) n++;
  return n;
}

module.exports = { hex, NOW, min, payload, count };
