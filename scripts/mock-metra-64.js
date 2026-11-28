#!/usr/bin/env node
'use strict';
// Metra on one 64x32 panel: choices for a terminus with a home stop (round
// 6, Nov 28), and names that cut only while the countdown needs the room.
// Made-up times; Metra's line colors.
//   node scripts/mock-metra-64.js   -> docs/board/mockups/metra/sheet-r6.png

const fs = require('fs');
const path = require('path');
const { Frame } = require('../server/board/raster');
const { packFonts } = require('../server/board/fonts');
const G = require('../server/board/glyphs');

const OUT = path.join(__dirname, '..', 'docs', 'board', 'mockups', 'metra');
const F = packFonts();
const W = 64, H = 32;
const CUT = String.fromCodePoint(G.CUT);
const C = { label: '#d8d8d8', head: '#808080', dimHead: '#555555', sch: '#6a6a6a', grey: '#8f8f8f', red: '#ff2020' };
const LINE = { BNSF: '#3f7af0', MDW: '#e67e22', MDN: '#e67e22', NCS: '#9e4fbf' };

const measure = (s) => { let w = 0; for (const ch of s) { const g = F.small[ch.codePointAt(0)]; if (g) w += g[0]; } return w > 0 ? w - 1 : 0; };
const rtext = (f, s, x1, base, col) => f.text('small', s, x1 - measure(s) + 1, base, col);
const fit = (s, px) => { if (measure(s) <= px) return s; for (let n = s.length - 1; n > 0; n--) { const c = s.slice(0, n).trimEnd() + CUT; if (measure(c) <= px) return c; } return ''; };
const BASE = [13, 19, 25];

// The top line: label, clock. The bottom: the station (and its line).
function frame(label, station, line, clock = '11:48') {
  const f = new Frame(W, H);
  f.text('small', label, 0, 6, C.head);
  rtext(f, clock, W - 1, 6, C.head);
  const x = f.text('small', station, 0, 32, C.dimHead);
  if (line) f.text('small', line[0], x + 2, 32, line[1]);
  return f;
}
// A 3x5 arrow, for choice C.
function arrow(f, x, base, col) {
  for (const [dx, dy] of [[0, 0], [1, 1], [2, 2], [1, 3], [0, 4]]) f.set(x + dx, base - 5 + dy, col.match(/\w\w/g).map((h) => parseInt(h, 16)));
  return x + 4;
}

// Departure, arrival at the home stop, countdown; with a line block (Union
// Station: several lines) and 11-12 o'clock times, the widest case.
const ROWS = [
  { c: LINE.BNSF, t: '11:52', a: '12:17', m: '4' },
  { c: LINE.MDW, t: '12:06', a: '12:31', m: '18' },
  { c: LINE.BNSF, t: '12:35', a: '1:00', m: '47' },
];
function homeRows(f, { arr, cd, arrow: useArrow }) {
  const tw = Math.max(...ROWS.map((r) => measure(r.t)));
  ROWS.forEach((r, i) => {
    const b = BASE[i];
    f.fill(0, b - 5, 3, 5, r.c);
    f.text('small', r.t, 5, b, C.label);
    let x = 5 + tw + 4;
    if (arr) x = f.text('small', 'ARR', x, b, C.dimHead) + 2;
    if (useArrow) x = arrow(f, x, b, C.dimHead) + 1;
    f.text('small', r.a, x, b, arr || useArrow ? C.label : C.grey);
    if (cd) rtext(f, r.m, W - 1, b, C.sch);
  });
  return f;
}

const ROUND6 = [
  ['r6-now', 'now: ARR + countdown (overlaps)', homeRows(frame('OUTBOUND', 'UNION STA'), { arr: true, cd: true })],
  ['r6-a', 'A: TO label, arrival grey, countdown', homeRows(frame('TO LISLE', 'UNION STA'), { cd: true })],
  ['r6-b', 'B: TO label, ARR, no countdown', homeRows(frame('TO LISLE', 'UNION STA'), { arr: true })],
  ['r6-c', 'C: TO label, arrow, countdown', homeRows(frame('TO LISLE', 'UNION STA'), { arrow: true, cd: true })],
  ['r6-d', 'D: TO label, arrow, no countdown', homeRows(frame('TO LISLE', 'UNION STA'), { arrow: true })],
];

// Names cut only while the right column needs the room: the same three
// trains a minute apart, as the first one reaches DUE (no fade: the name
// just changes).
function through(label, rows, clock) {
  const f = frame(label, 'RAVINIA PK', ['UP-N', '#008000'], clock);
  const tw = Math.max(...rows.map((r) => measure(r.t)));
  rows.forEach((r, i) => {
    const b = BASE[i];
    f.text('small', r.t, 0, b, C.label);
    const nx = tw + 4;
    const right = r.m == null ? null : r.m;
    const room = (right ? W - 1 - measure(right) - 2 : W - 1) - nx;
    f.text('small', fit(r.d, room), nx, b, C.label);
    if (right) rtext(f, right, W - 1, b, C.sch);
  });
  return f;
}
const ROUND6B = [
  ['r6-fit1', 'names: 11:50, countdowns leave room', through('OUTBOUND', [{ t: '11:52', d: 'WAUKEGAN', m: '2' }, { t: '12:22', d: 'KENOSHA', m: '32' }, { t: '12:52', d: 'WAUKEGAN', m: null }], '11:50')],
  ['r6-fit2', 'names: 11:51, DUE needs the room', through('OUTBOUND', [{ t: '11:52', d: 'WAUKEGAN', m: 'DUE' }, { t: '12:22', d: 'KENOSHA', m: '31' }, { t: '12:52', d: 'WAUKEGAN', m: null }], '11:51')],
];

const q5 = (v) => v & 0xf8;
function write(mocks, name) {
  const GAP = 4, TH = 8, SW = 150;
  const sheet = new Frame(SW, mocks.length * (TH + H + GAP) + GAP);
  mocks.forEach(([, label, fr], i) => {
    const ox = GAP, oy = GAP + i * (TH + H + GAP);
    sheet.text('small', label.toUpperCase(), ox, oy + 5, '#808080');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = fr.get(x, y).map(q5);
      sheet.set(ox + x, oy + TH + y, p[0] || p[1] || p[2] ? p : [5, 5, 5]);
    }
  });
  fs.writeFileSync(path.join(OUT, name), sheet.toPNG(8, [0, 0, 0]));
}
if (require.main === module) {
  fs.mkdirSync(OUT, { recursive: true });
  write([...ROUND6, ...ROUND6B], 'sheet-r6.png');
  console.log('wrote docs/board/mockups/metra/sheet-r6.png');
}
module.exports = { ROUND6, ROUND6B };
