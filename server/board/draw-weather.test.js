'use strict';
// The reference renderer: the radar and weather screens, and when the board visits them (autoScreen).
const test = require('node:test');
const assert = require('node:assert/strict');
const draw = require('./render');
const { hex, min, payload, count } = require('./test-helpers/draw');

test('radar loop: holds on the newest on hand until the set is complete; conditions until the first lands', () => {
  const tm = { radarFrame: 1000, radarHold: 2000 };
  const ids = ['a', 'b', 'c', 'd'];
  const have = (...k) => Object.fromEntries(k.map((id) => [id, new Uint8Array(2048)]));
  assert.equal(draw.radarLoopIdx(ids, {}, 0, tm), -1);
  // Filling in (newest first): a still frame, never stepping back in time.
  for (const on of [have('d'), have('c', 'd'), have('b', 'c', 'd')]) {
    assert.deepEqual(new Set([0, 1000, 2000, 3000, 4500].map((t) => draw.radarLoopIdx(ids, on, t, tm))), new Set([3]));
  }
  // A new newest still downloading: hold on the newest on hand.
  assert.deepEqual(new Set([0, 1000, 2500].map((t) => draw.radarLoopIdx(ids, have('a', 'b', 'c'), t, tm))), new Set([2]));
  // Complete: the loop plays.
  assert.deepEqual([0, 1000, 2000, 3000, 4999, 5000].map((t) => draw.radarLoopIdx(ids, have('a', 'b', 'c', 'd'), t, tm)), [0, 1, 2, 3, 3, 0]);
  const t = Date.UTC(2020, 7, 10, 21, 0) / 1000;
  const wx = { temp: 60, icon: 'rain', word: 'RAIN' };
  const p = { now: t, bright: 100, warn: null, radar: { on: true, frames: ids, ft: [t, t, t, t], timeBox: [40, 0, 24, 22], split: false, wx } };
  const screen = draw.render({ ...p, radar: { on: false, frames: [], ft: [], timeBox: null, split: false, wx } }, { screen: 'weather', now: t });
  assert.deepEqual(draw.render(p, { screen: 'weather', now: t, idx: -1, frames: {} }).px, screen.px, 'none on hand: the conditions screen');
  assert.notDeepEqual(draw.render(p, { screen: 'weather', now: t, idx: 3, frames: have('d') }).px, screen.px);
});

test('radar brightness: greens trimmed; rb scales precip, not the shoreline or marker', () => {
  assert.equal(draw.RADAR[2], '#156615');   // #2ee02e at 65% x 70% (was #1e921e)
  assert.equal(draw.RADAR[5], '#a61111');   // reds and yellows at 65%
  assert.equal(draw.RADAR[3], '#a69200');
  const half = draw.radarColors(50);
  assert.equal(half[5], '#530808');
  assert.deepEqual([half[6], half[7]], [draw.RADAR[6], draw.RADAR[7]]);
  const bytes = new Uint8Array(2048);
  bytes[0] = 2; bytes[1] = 5; bytes[2] = 6;
  const t = Date.UTC(2020, 7, 10, 21, 0) / 1000;
  const at = (rb) => draw.render({ now: t, bright: 100, warn: null, radar: { on: true, frames: ['a'], ft: [t], timeBox: [40, 0, 24, 32], split: true, ...(rb ? { rb } : {}) } }, { screen: 'weather', frames: { a: bytes }, idx: 0 });
  assert.deepEqual([0, 1, 2].map((x) => hex(at(50).get(x, 0))), [half[2], half[5], draw.RADAR[6]]);
  assert.deepEqual([0, 1, 2].map((x) => hex(at().get(x, 0))), [draw.RADAR[2], draw.RADAR[5], draw.RADAR[6]]);
});

test('radar: palette, marker, frame indicator, clock, warning tag', () => {
  const bytes = new Uint8Array(2048);
  bytes[0] = 1; bytes[1] = 5; bytes[2] = 8; bytes[16 * 64 + 20] = 7;
  const t = Date.UTC(2020, 7, 10, 21, 0) / 1000; // 4:00 PM CDT
  const ids = ['a', 'b', 'c'];
  const p = { now: t, bright: 100, warn: { kind: 'svr', lvl: 'warning' }, radar: { on: true, frames: ids, ft: [t - 600, t - 300, t], timeBox: [40, 0, 24, 32], split: true } };
  const f = draw.render(p, { screen: 'weather', frames: { a: bytes, b: bytes, c: bytes }, idx: 2 });
  assert.equal(hex(f.get(0, 0)), draw.RADAR[1]);
  assert.equal(hex(f.get(1, 0)), draw.RADAR[5]);
  assert.equal(hex(f.get(2, 0)), draw.RADAR[8]);
  assert.equal(hex(f.get(20, 16)), '#ffffff');
  // The indicator's 1x1 dots on row 0 (against the top edge), 2 px apart,
  // the current (last) one amber at the right edge; the time under it as
  // on two panels (Tom Thumb, label white, rows 2-6), no AM/PM.
  assert.deepEqual([59, 60, 61, 62, 63].map((x) => hex(f.get(x, 0))), [draw.C.indicator, '#000000', draw.C.indicator, '#000000', draw.C.amber]);
  for (let x = 58; x < 64; x++) assert.equal(hex(f.get(x, 1)), '#000000', 'one row tall');
  assert.ok(count(f, draw.C.label, 40, 2, 63, 6) > 12, 'clock "4:00" on rows 2-6');
  let maxX = 0; for (let y = 2; y <= 6; y++) for (let x = 40; x < 64; x++) if (hex(f.get(x, y)) === draw.C.label) maxX = Math.max(maxX, x);
  assert.equal(maxX, 63, 'right-aligned to x63');
  assert.equal(count(f, draw.C.radarAmpm, 0, 0, 63, 31) + count(f, draw.C.radarTime, 0, 0, 63, 31), 0, 'no AM/PM, no dim 5x7 time');
  assert.ok(count(f, draw.C.warnSevere, 30, 27, 63, 31) > 15, 'WARN tag at the bottom right');
  assert.equal(count(f, draw.C.warnSevere, 0, 0, 63, 25), 0, 'nothing next to the time');
  for (let y = 8; y < 25; y++) for (let x = 40; x < 64; x++) assert.deepEqual(f.get(x, y), [0, 0, 0], 'nothing below the time');
  // Split layout: gray line on the panel's left edge (col 39); nothing of the
  // stack spills into the radar area.
  for (let y = 0; y < 32; y++) assert.equal(hex(f.get(39, y)), draw.C.divider);
  for (let y = 0; y < 32; y++) for (let x = 36; x < 39; x++) assert.deepEqual(f.get(x, y), [0, 0, 0]);
  for (let y = 0; y < 32; y++) assert.deepEqual(f.get(40, y), [0, 0, 0], '1px gap before the widest clock');
  const full = draw.render({ ...p, radar: { ...p.radar, timeBox: [40, 0, 24, 22], split: false } }, { screen: 'weather', frames: {}, idx: 2 });
  assert.deepEqual(full.get(39, 25), [0, 0, 0], 'no line in the full-width layout');
  // A frame not fetched yet draws as empty radar with the stack.
  const empty = draw.render(p, { screen: 'weather', frames: {}, idx: 0 });
  assert.equal(count(empty, draw.RADAR[1], 0, 0, 39, 31), 0);
  assert.equal(hex(empty.get(59, 0)), draw.C.amber); // the first dot
});

test('radar with no frames yet draws the clock at the current time (no crash)', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000;
  for (const radar of [{ on: false, frames: [], ft: [], timeBox: null, split: false }, { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 32], split: true }, undefined]) {
    for (const idx of [undefined, -1, 0, 3]) {
      const f = draw.render({ now, bright: 100, warn: null, radar }, { screen: 'weather', now, idx, frames: {} });
      assert.ok(count(f, draw.C.label, 40, 0, 63, 31) > 12, 'clock drawn');
    }
  }
});

test('weather icons are static on every layout, whatever the icon clock', () => {
  const now = Date.UTC(2026, 9, 4, 16, 48) / 1000;
  const days = ['sun', 'rain', 'storm', 'snow', 'fog'].map((icon, i) => ({ d: ['SA', 'SU', 'MO', 'TU', 'WE'][i], hi: 60 + i, icon }));
  const hours = ['rain', 'storm', 'pcloudy_day', 'moon'].map((icon, i) => ({ h: `${i * 2 + 2}P`, t: 60 + i, icon }));
  const wx = { icon: 'rain', temp: 57, word: 'RAIN', hi: 63, lo: 49, feels: 53, wind: 'NW 12', pop: 80 };
  // iconAnim as an older server sent it: now ignored.
  const rad = (w) => ({ on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx: w, iconAnim: ['now', '5day', 'hourly', 'radar'] });
  for (const w of [wx, { ...wx, days }, { ...wx, hours }]) {
    const at = (iconT) => Array.from(draw.render({ now, bright: 100, warn: null, radar: rad(w) }, { screen: 'weather', now, frames: {}, iconT }).px);
    const still = at(0);
    for (const t of [150, 400, 900, 1700, 2300]) assert.deepEqual(at(t), still, `iconT ${t}`);
  }
});

test('weather conditions: the top bar, then SKY / FEELS / WIND / RAIN as a readout with dot leaders', () => {
  const now = Date.UTC(2026, 9, 4, 16, 48) / 1000;
  const wx = { icon: 'pcloudy_day', temp: 57, word: 'PT CLOUDY', hi: 63, lo: 49, feels: 55, wind: 'NW 12', pop: 20, rl: 1 };
  const rad = (w, extra = {}) => ({ on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx: w, ...extra });
  const f = draw.render({ now, bright: 100, warn: null, radar: rad(wx) }, { screen: 'weather', now, frames: {} });
  // The 5-day screen's top bar, pixel for pixel.
  const five = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, days: [{ d: 'SA', hi: 60, icon: 'sun' }] }) }, { screen: 'weather', now, frames: {} });
  for (let y = 0; y < 8; y++) for (let x = 0; x < 64; x++) assert.deepEqual(f.get(x, y), five.get(x, y), `top bar ${x},${y}`);
  // Four lines, rows 9-13 / 15-19 / 21-25 / 27-31: labels grey from x0.
  for (const top of [9, 15, 21, 27]) {
    assert.ok(count(f, draw.C.head, 0, top, 22, top + 4) > 8, `label at row ${top}`);
    assert.ok(count(f, draw.C.head, 0, top - 1, 63, top - 1) === 0, `nothing grey above row ${top}`);
  }
  assert.ok(count(f, draw.C.label, 30, 9, 63, 13) > 25, 'SKY: the word in label white (partly cloudy has no color)');
  assert.equal(f.get(63, 9).some((v) => v), true, 'values end at x63');
  assert.ok(count(f, '#1e90ff', 48, 27, 63, 31) > 10, 'RAIN in blue');
  assert.ok(count(f, draw.C.label, 30, 21, 63, 25) > 25, 'WIND with MPH');
  // Leaders: every other column (odd x), on the row above the baseline.
  for (const row of [13, 19, 25, 31]) {
    let dots = 0;
    for (let x = 0; x < 64; x++) if (hex(f.get(x, row)) === draw.C.divider) { assert.equal(x % 2, 1, `dot at odd x (${x}, ${row})`); dots++; }
    assert.ok(dots >= 2, `leaders on row ${row}`);
  }
  assert.equal(count(f, draw.C.amber, 0, 0, 63, 31), 0, 'no radar corner');
  // No rl: three lines on rows 11-15 / 18-22 / 25-29, no rain anywhere.
  const three = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, rl: undefined }) }, { screen: 'weather', now, frames: {} });
  for (const top of [11, 18, 25]) assert.ok(count(three, draw.C.head, 0, top, 22, top + 4) > 8, `3-line label at row ${top}`);
  assert.equal(count(three, draw.C.head, 0, 9, 22, 10) + count(three, draw.C.head, 0, 30, 22, 31), 0);
  assert.equal(count(three, '#1e90ff', 0, 8, 63, 31), 0, 'no RAIN line');
  // rl without a pop draws nothing for it.
  const noPop = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, pop: null }) }, { screen: 'weather', now, frames: {} });
  assert.deepEqual(noPop.px, three.px);
  // Missing extras drop their lines; the rest keep the 3-line rows.
  const bare = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, feels: null, wind: null, pop: null, rl: undefined }) }, { screen: 'weather', now, frames: {} });
  assert.ok(count(bare, draw.C.head, 0, 11, 22, 15) > 8, 'SKY on the first 3-line row');
  assert.equal(count(bare, draw.C.head, 0, 16, 63, 31), 0, 'nothing below');
  // Frames (rain in the box) bring the radar back.
  const withFrames = draw.render({ now, bright: 100, warn: null, radar: rad(wx, { on: true, frames: ['a'], ft: [now] }) }, { screen: 'weather', now, frames: { a: new Uint8Array(2048) } });
  assert.ok(count(withFrames, draw.C.label, 40, 2, 63, 6) > 12, 'radar clock');
});

test('weather conditions: a watch or warning takes over the top bar\'s high/low; the readout stays', () => {
  const now = Date.UTC(2026, 9, 4, 16, 48) / 1000;
  const wx = { icon: 'storm', temp: 57, word: 'STORMS', hi: 63, lo: 49, feels: 53, wind: 'NW 12', pop: 90, rl: 1 };
  const rad = { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx };
  const cases = [['svr', 'watch', draw.C.watch], ['svr', 'warning', draw.C.warnSevere], ['tor', 'watch', draw.C.watch], ['tor', 'warning', draw.C.warnTornado]];
  for (const [kind, lvl, color] of cases) {
    const f = draw.render({ now, bright: 100, warn: { kind, lvl }, radar: rad }, { screen: 'weather', now, frames: {} });
    assert.ok(count(f, color, 30, 0, 63, 7) > 15, `${kind} ${lvl} tag in the top bar`);
    assert.equal(count(f, color, 0, 8, 63, 31), 0, `${kind} ${lvl}: the readout keeps its colors`);
    assert.ok(count(f, '#1e90ff', 48, 27, 63, 31) > 10, `${kind} ${lvl}: RAIN still shown`);
    const off = draw.render({ now, bright: 100, warn: { kind, lvl }, radar: rad }, { screen: 'weather', now, frames: {}, blink: true });
    assert.equal(count(off, color, 30, 0, 63, 7) > 0, !(kind === 'tor' && lvl === 'warning'), `${kind} ${lvl} blink`);
  }
});

test('weather conditions colors and extremes: the sky by kind, feels-like on the lifted temperature scale, CALM, long words', () => {
  const now = Date.UTC(2026, 9, 4, 16, 48) / 1000;
  const rad = (wx) => ({ on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx });
  const at = (wx) => draw.render({ now, bright: 100, warn: null, radar: rad(wx) }, { screen: 'weather', now, frames: {} });
  const base = { icon: 'snow', temp: -12, word: 'SNOW', hi: -3, lo: -21, feels: -27, wind: 'NW 22', pop: 5 };
  const cold = at(base);
  assert.ok(count(cold, '#c8e8ff', 40, 11, 63, 15) > 10, 'SNOW pale blue');
  assert.ok(count(cold, '#6080ff', 40, 18, 63, 22) > 10, 'feels -27 at the lifted cold end');
  for (const [icon, color] of [['rain', '#4aa0ff'], ['sun', '#ffc800'], ['moon', '#ffe47a']]) {
    assert.ok(count(at({ ...base, icon, word: 'X' }), color, 40, 11, 63, 15) > 3, `${icon} word color`);
  }
  // Celsius: the color follows the °F value (11°C = 51°F, between cyan and green).
  const c = at({ ...base, feels: 11, c: 1 });
  let warmish = 0;
  for (let x = 40; x < 64; x++) for (let y = 18; y <= 22; y++) { const [r, g] = c.get(x, y); if (g > 150 && r < 100) warmish++; }
  assert.ok(warmish > 5, 'celsius colored by its °F value');
  // CALM has no MPH; the value hugs x63 either way.
  const calm = at({ ...base, wind: 'CALM' });
  let left = 64;
  for (let x = 0; x < 64; x++) for (let y = 25; y <= 29; y++) if (hex(calm.get(x, y)) === draw.C.label) left = Math.min(left, x);
  assert.ok(left > 45, `CALM alone (starts at ${left})`);
  // The longest word still clears its label by 2px.
  const long = at({ ...base, icon: 'tsnow', word: 'THNDRSNOW' });
  let labelEnd = -1, wordStart = 64;
  for (let x = 0; x < 64; x++) for (let y = 11; y <= 15; y++) {
    const h = hex(long.get(x, y));
    if (h === draw.C.head) labelEnd = Math.max(labelEnd, x);
    if (h === '#c8e8ff') wordStart = Math.min(wordStart, x);
  }
  assert.ok(wordStart - labelEnd > 2, `gap ${wordStart - labelEnd}`);
});

test('weather 5-day: today on top, five day columns between dividers; the top bar follows the shadow setting and carries a warning', () => {
  const now = Date.UTC(2026, 9, 9, 16, 48) / 1000;
  const days = (list) => list.map(([d, hi, icon]) => ({ d, hi, icon }));
  const wx = { icon: 'pcloudy_day', temp: 57, word: 'PT CLOUDY', hi: 63, lo: 49, feels: 53, wind: 'NW 12', pop: 20,
    days: days([['SA', 71, 'sun'], ['SU', 78, 'sun'], ['MO', 66, 'rain'], ['TU', 52, 'cloudy'], ['WE', 60, 'pcloudy_day']]) };
  const rad = (w) => ({ on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx: w });
  const f = draw.render({ now, bright: 100, warn: null, radar: { ...rad(wx), tempShadow: true } }, { screen: 'weather', now, frames: {} });
  assert.equal(hex(f.get(2, 1)), '#ffc800', 'icon at x1');
  for (let y = 0; y < 8; y++) assert.deepEqual(f.get(0, y), [0, 0, 0], `col 0 clear, row ${y}`);
  assert.ok(count(f, draw.C.label, 11, 0, 31, 7) > 20, 'current temperature in label white at x11');
  assert.equal(count(f, draw.C.label, 0, 0, 10, 7), 0, 'nothing white over the icon');
  // Its shadow: 1px down-right, 20% of the temperature color, only where the
  // white doesn't cover it (57 is green-ish).
  const shadow = [];
  for (let y = 0; y <= 8; y++) for (let x = 11; x <= 31; x++) { const c = f.get(x, y); if (c.some((v) => v) && hex(c) !== draw.C.label) shadow.push(c); }
  assert.ok(shadow.length > 5, 'shadow pixels');
  for (const c of shadow) assert.ok(c[1] > c[0] && Math.max(...c) < 60, `dim green shadow ${c}`);
  assert.ok(count(f, '#000000', 11, 7, 31, 7) < 21, 'shadow on row 7, under the digits');
  assert.equal(count(f, '#000000', 0, 8, 63, 8), 64, 'row 8 clear');
  assert.ok(count(f, draw.C.grey, 34, 2, 63, 6) > 15, 'high/low numbers grey');
  assert.equal(count(f, '#4a4a4a', 30, 2, 63, 6), 18, 'two dim arrows');
  // A long high/low next to a three-character temperature keeps 1px clear:
  // numbers condensed, then no space before the down arrow, then no arrows.
  const topGap = (w) => {
    const fr = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, ...w }) }, { screen: 'weather', now, frames: {} });
    const t = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, ...w, hi: null, lo: null }) }, { screen: 'weather', now, frames: {} });
    let tr = -1; for (let x = 10; x < 64; x++) for (let y = 0; y < 9; y++) if (t.get(x, y).some((v) => v)) tr = x;
    let hl = 64; for (let x = tr + 1; x < 64; x++) for (let y = 0; y < 8; y++) if (fr.get(x, y).some((v) => v)) hl = Math.min(hl, x);
    return [hl - tr - 1, count(fr, '#4a4a4a', 20, 0, 63, 7)];
  };
  for (const w of [{ temp: 100, hi: 104, lo: 82 }, { temp: -10, hi: -2, lo: -14 }, { temp: -15, hi: -10, lo: -24 }, { temp: 100, hi: 101, lo: 100 }, { temp: -15, hi: -100, lo: -100 }]) {
    const [gap] = topGap(w);
    assert.ok(gap >= 1, `${JSON.stringify(w)}: gap ${gap}`);
  }
  for (const w of [{ temp: 100, hi: 104, lo: 82 }, { temp: 100, hi: 101, lo: 100 }, { temp: -15, hi: -10, lo: -24 }, { temp: -20, hi: -11, lo: -28 }]) {
    assert.equal(topGap(w)[1], 18, `${JSON.stringify(w)}: arrows kept`);
  }
  assert.equal(topGap({ temp: -15, hi: -100, lo: -100 })[1], 0, 'arrows dropped last');
  // Condensed like the day highs: a 2px minus on row 4 of the line, '1' 3px wide.
  const cold = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, temp: -12, hi: -1, lo: -10 }) }, { screen: 'weather', now, frames: {} });
  let bars = 0;
  for (let x = 30; x < 63; x++) if (hex(cold.get(x, 4)) === draw.C.grey && hex(cold.get(x + 1, 4)) === draw.C.grey && hex(cold.get(x + 2, 4)) !== draw.C.grey && hex(cold.get(x - 1, 4)) !== draw.C.grey) bars++;
  assert.ok(bars >= 2, `2px minus bars: ${bars}`);
  // Chevron heads: the up arrow's on its second row, the down arrow's on its fourth.
  const arrowRows = (x0, x1) => { const r = []; for (let y = 2; y <= 6; y++) r.push(count(f, '#4a4a4a', x0, y, x1, y)); return r; };
  const dimCols = []; for (let x = 30; x < 64; x++) if (count(f, '#4a4a4a', x, 2, x, 6)) dimCols.push(x);
  assert.deepEqual(arrowRows(dimCols[0], dimCols[0] + 4), [1, 3, 3, 1, 1], 'up arrow first');
  const down0 = dimCols.find((x) => x > dimCols[0] + 4);
  assert.deepEqual(arrowRows(down0, down0 + 4), [1, 1, 3, 3, 1], 'down arrow second');
  assert.ok(count(f, draw.C.grey, 60, 2, 62, 6) > 0, 'right-aligned to x62');
  for (let y = 0; y < 8; y++) assert.deepEqual(f.get(63, y), [0, 0, 0], `col 63 clear, row ${y}`);
  for (const x of [12, 25, 38, 51]) for (let y = 10; y <= 31; y++) assert.equal(hex(f.get(x, y)), draw.C.divider, `divider ${x},${y}`);
  assert.equal(count(f, draw.C.divider, 0, 0, 63, 9), 0, 'no horizontal rule');
  for (let i = 0; i < 5; i++) {
    const x0 = i * 13, x1 = x0 + 11;
    assert.ok(count(f, draw.C.grey, x0, 11, x1, 15) > 8, `day ${i} label`);
    assert.ok(count(f, '#000000', x0, 17, x1, 24) < 12 * 8, `day ${i} icon`);
  }
  // Highs in their temperature color: 52 green-ish, 78 orange-ish.
  const hiColor = (x0, x1) => { for (let x = x0; x <= x1; x++) for (let y = 26; y <= 30; y++) { const c = f.get(x, y); if (c.some((v) => v)) return c; } return null; };
  assert.ok(hiColor(39, 50)[1] > hiColor(39, 50)[0], 'TU 52 greener than red');
  assert.ok(hiColor(13, 24)[0] > hiColor(13, 24)[2], 'SU 78 warm');
  // No conditions-layout pieces.
  assert.equal(count(f, '#1e90ff', 0, 26, 63, 31), 0, 'no rain-chance drop');
  // Three-character highs keep a pixel clear of the dividers.
  const ext = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, temp: -8, hi: 2, lo: -14,
    days: days([['SA', 104, 'sun'], ['SU', -12, 'sun'], ['MO', 100, 'snow'], ['TU', -14, 'snow'], ['WE', 111, 'sun']]) }) }, { screen: 'weather', now, frames: {} });
  for (const x of [11, 13, 24, 26, 37, 39, 50, 52]) for (let y = 26; y <= 30; y++) assert.deepEqual(ext.get(x, y), [0, 0, 0], `clear at ${x},${y}`);
  for (let y = 26; y <= 30; y++) assert.deepEqual(ext.get(63, y), [0, 0, 0], 'last column inside the panel');
  // Fewer days: only those columns.
  const three = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, days: wx.days.slice(0, 3) }) }, { screen: 'weather', now, frames: {} });
  assert.equal(count(three, draw.C.grey, 39, 11, 63, 15), 0);
  // The shadow follows the board's setting: none by default.
  const flat = draw.render({ now, bright: 100, warn: null, radar: rad(wx) }, { screen: 'weather', now, frames: {} });
  for (let y = 0; y <= 8; y++) for (let x = 11; x <= 31; x++) { const c = flat.get(x, y); assert.ok(!c.some((v) => v) || hex(c) === draw.C.label, `no shadow at ${x},${y}`); }
  // Today's high/low line is level with the bottom of the big temperature (row 6), not its shadow (row 7).
  const bottom = (g, color) => { let b = -1; for (let y = 0; y < 8; y++) for (let x = 0; x < 64; x++) if (hex(g.get(x, y)) === color) b = Math.max(b, y); return b; };
  assert.equal(bottom(flat, draw.C.label), 6);
  assert.equal(bottom(flat, draw.C.grey), 6);
  // A warning takes over the high/low line, steady, and the layout stays.
  const warn = (blink, w = { kind: 'svr', lvl: 'warning' }) => draw.render({ now, bright: 100, warn: w, radar: rad(wx) }, { screen: 'weather', now, frames: {}, blink });
  const warned = warn(false);
  assert.ok(count(warned, draw.C.warnSevere, 34, 2, 62, 6) > 15, 'bolt + WARN in the high/low area');
  assert.equal(count(warned, '#4a4a4a', 30, 0, 63, 7) + count(warned, draw.C.grey, 30, 0, 63, 7), 0, 'high/low gone');
  assert.equal(count(warned, draw.C.warnSevere, 0, 8, 63, 31), 0);
  for (const x of [12, 25, 38, 51]) assert.equal(hex(warned.get(x, 20)), draw.C.divider, 'still the 5-day layout');
  // A tornado warning blinks (hidden on the blink phase); others stay steady.
  assert.ok(count(warn(false, { kind: 'tor', lvl: 'warning' }), draw.C.warnTornado, 34, 2, 62, 6) > 15);
  assert.equal(count(warn(true, { kind: 'tor', lvl: 'warning' }), draw.C.warnTornado, 0, 0, 63, 31), 0, 'hidden on the blink phase');
  assert.deepEqual(warn(true).px, warn(false).px, 'a severe warning does not blink');
  assert.deepEqual(warn(true, { kind: 'tor', lvl: 'watch' }).px, warn(false, { kind: 'tor', lvl: 'watch' }).px, 'a tornado watch does not blink');
  assert.ok(count(warn(false, { kind: 'svr', lvl: 'watch' }), draw.C.watch, 34, 2, 62, 6) > 15, 'WATCH in yellow');
  for (let y = 0; y < 8; y++) assert.deepEqual(warned.get(63, y), [0, 0, 0], 'right margin');
});

test('weather hourly: the 5-day top bar over four 16px columns; the top bar follows the shadow setting and carries a warning', () => {
  const now = Date.UTC(2026, 9, 9, 16, 48) / 1000;
  const hours = [{ h: '3P', icon: 'sun', t: 78 }, { h: '6P', icon: 'cloudy', t: 76 }, { h: '9P', icon: 'pcloudy_night', t: 69 }, { h: '12A', icon: 'moon', t: 104 }];
  const wx = { icon: 'pcloudy_day', temp: 77, word: 'PT CLOUDY', hi: 78, lo: 58, feels: 75, wind: 'NW 12', pop: 20 };
  const rad = (w) => ({ on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx: w });
  const f = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, hours }) }, { screen: 'weather', now, frames: {} });
  const five = draw.render({ now, bright: 100, warn: null, radar: rad({ ...wx, days: [{ d: 'SA', hi: 71, icon: 'sun' }] }) }, { screen: 'weather', now, frames: {} });
  for (let y = 0; y < 8; y++) for (let x = 0; x < 64; x++) assert.deepEqual(f.get(x, y), five.get(x, y), `top bar ${x},${y}`);
  for (const x of [15, 31, 47]) for (let y = 10; y <= 31; y++) assert.equal(hex(f.get(x, y)), draw.C.divider, `divider ${x},${y}`);
  assert.equal(count(f, draw.C.divider, 0, 0, 63, 9), 0);
  for (let i = 0; i < 4; i++) {
    assert.ok(count(f, draw.C.grey, i * 16, 11, i * 16 + 14, 15) > 8, `label ${i}`);
    assert.ok(count(f, '#000000', i * 16, 17, i * 16 + 14, 24) < 15 * 8, `icon ${i}`);
    assert.ok(count(f, '#000000', i * 16, 27, i * 16 + 14, 31) < 15 * 5, `temp ${i}`);
  }
  // The longest label and a three-digit temperature stay clear of the dividers.
  for (const x of [15, 31, 47]) for (const y of [11, 12, 13, 14, 15, 27, 28, 29, 30, 31]) assert.equal(hex(f.get(x, y)), draw.C.divider, `clear at ${x},${y}`);
  for (const x of [14, 16, 30, 32, 46, 48]) for (let y = 27; y <= 31; y++) assert.deepEqual(f.get(x, y), [0, 0, 0], `margin ${x},${y}`);
  const warned = draw.render({ now, bright: 100, warn: { kind: 'svr', lvl: 'warning' }, radar: rad({ ...wx, hours }) }, { screen: 'weather', now, frames: {} });
  assert.ok(count(warned, draw.C.warnSevere, 34, 2, 62, 6) > 15, 'the warning takes the high/low line');
  for (const x of [15, 31, 47]) assert.equal(hex(warned.get(x, 20)), draw.C.divider, 'still the hourly layout');
});

test('visiting: a Rain nearby visit, not the Cycle\'s own weather turn; visit-only frames draw only then', () => {
  const { visiting } = require('./draw');
  const base = 1_800_000_000 - (1_800_000_000 % 240);
  const visit = { every: 240, for: 60 };
  const p = { screen: 'transit', rot: { screens: ['transit', 'weather'], every: 120 }, radar: { on: true, visit } };
  assert.equal(visiting(p, base + 10), true); // a visit over the transit turn
  assert.equal(visiting(p, base + 100), false); // transit, no visit
  assert.equal(visiting(p, base + 130), false); // the Cycle's weather turn
  assert.equal(visiting({ ...p, rot: null }, base + 10, base + 240), false); // the knob ended it
  // A weather screen with frames marked vo: its own view (conditions) unless a visit is showing.
  const t = base;
  const wx = { icon: 'sun', temp: 54, word: 'SUNNY', hi: 61, lo: 47, feels: 51, wind: 'NW 12', pop: 0 };
  const q = { now: t, bright: 100, warn: null, radar: { on: true, vo: 1, frames: ['a'], ft: [t], timeBox: [40, 0, 24, 22], split: false, wx } };
  const frames = { a: new Uint8Array(2048).fill(2) };
  const own = draw.render(q, { screen: 'weather', now: t, frames }), dry = draw.render({ ...q, radar: { ...q.radar, vo: undefined, frames: [], ft: [] } }, { screen: 'weather', now: t, frames });
  assert.deepEqual([...own.px], [...dry.px]);
  const v = draw.render(q, { screen: 'weather', now: t, frames, visit: true }), loop = draw.render({ ...q, radar: { ...q.radar, vo: undefined } }, { screen: 'weather', now: t, frames });
  assert.deepEqual([...v.px], [...loop.px]);
  assert.notDeepEqual([...v.px], [...own.px]);
});

test('autoScreen: radar visits on a timer, only while it rains on the auto screen', () => {
  const { autoScreen } = require('./draw');
  const p = (over = {}, radar = {}) => ({ screen: 'transit', radar: { on: true, visit: { every: 240, for: 60 }, ...radar }, ...over });
  const at = (cycle, off) => 1_800_000_000 - (1_800_000_000 % 240) + cycle * 240 + off; // epoch-aligned
  assert.equal(autoScreen(p(), at(3, 0)), 'weather');
  assert.equal(autoScreen(p(), at(3, 59.9)), 'weather');
  assert.equal(autoScreen(p(), at(3, 60)), 'transit');
  assert.equal(autoScreen(p(), at(3, 239)), 'transit');
  assert.equal(autoScreen(p(), at(4, 0)), 'weather');
  assert.equal(autoScreen(p({}, { on: false }), at(3, 0)), 'transit'); // no rain: no visit
  assert.equal(autoScreen(p({}, { visit: null }), at(3, 0)), 'transit'); // visits off
  assert.equal(autoScreen(p({ screen: 'ticker' }, { visit: null }), at(3, 0)), 'ticker'); // forced screens: the server sends no visit
  assert.equal(autoScreen(p({ screen: 'weather' }), at(3, 60)), 'weather'); // the weather screen stays
  assert.equal(autoScreen({ screen: 'transit' }, at(3, 0)), 'transit'); // old payloads
});

// Same table as firmware/tests/test_player.py (AutoScreenTable), so the
// board and the simulator agree.
const AUTO_CASES = [
  // [payload, seconds into the 240 s cycle, expected]
  [{ screen: 'transit', rot: { screens: ['transit', 'ticker'], every: 60 } }, 0, 'transit'],
  [{ screen: 'transit', rot: { screens: ['transit', 'ticker'], every: 60 } }, 60, 'ticker'],
  [{ screen: 'transit', rot: { screens: ['transit', 'ticker'], every: 60 } }, 119, 'ticker'],
  [{ screen: 'transit', rot: { screens: ['transit', 'ticker'], every: 60 } }, 120, 'transit'],
  [{ screen: 'baseball', rot: { screens: ['transit', 'ticker'], every: 60 } }, 60, 'baseball'], // rotation is for main screens only
  [{ screen: 'transit', radar: { on: false, visit: { every: 240, for: 60, always: true } } }, 10, 'weather'], // always: no rain needed
  [{ screen: 'transit', radar: { on: false, visit: { every: 240, for: 60 } } }, 10, 'transit'],
  [{ screen: 'ticker', rot: { screens: ['transit', 'ticker'], every: 120 }, radar: { on: true, visit: { every: 240, for: 60 } } }, 30, 'weather'], // visits over a rotation
  [{ screen: 'ticker', rot: { screens: ['transit', 'ticker'], every: 120 }, radar: { on: true, visit: { every: 240, for: 60 } } }, 130, 'ticker'],
  [{ screen: 'weather', rot: null }, 0, 'weather'],
];

test('autoScreen: Rain nearby visits the clock and announce screens too; the knob can end one', () => {
  const { autoScreen } = require('./draw');
  const t = 1_800_000_000 - (1_800_000_000 % 240);
  const radar = { on: true, visit: { every: 240, for: 60 } };
  for (const screen of ['clock', 'announce', 'transit']) assert.equal(autoScreen({ screen, radar }, t + 10), 'weather', screen);
  assert.equal(autoScreen({ screen: 'clock', radar }, t + 10, t + 240), 'clock'); // skipped until the next one
  assert.equal(autoScreen({ screen: 'clock', radar }, t + 240, t + 240), 'weather');
  // The Cycle takes turns through any screens.
  const rot = { screens: ['clock', 'weather', 'announce'], every: 60 };
  assert.deepEqual([0, 60, 120, 180].map((o) => autoScreen({ screen: 'clock', rot }, t + o)), ['clock', 'weather', 'announce', 'clock']);
});

test('autoScreen: Auto rotation and always-on weather visits (table shared with the board)', () => {
  const { autoScreen } = require('./draw');
  const base = 1_800_000_000 - (1_800_000_000 % 240);
  for (const [p, off, want] of AUTO_CASES) assert.equal(autoScreen(p, base + off), want, `${JSON.stringify(p)} +${off}`);
});

test('radar corner age: "3m" in label white under the indicator; none: the radar and the indicator', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000;
  const radar = { on: true, frames: ['a', 'b', 'c'], ft: [now - 1500, now - 600, now - 170], timeBox: [40, 0, 24, 22], split: false, showTime: true, temp: 63, icon: 'sun' };
  const frames = { a: new Uint8Array(2048).fill(3), b: new Uint8Array(2048).fill(3), c: new Uint8Array(2048).fill(3) };
  const at = (extra, opts = {}, warn = null) => draw.render({ now, bright: 100, warn, radar: { ...radar, ...extra } }, { screen: 'weather', now, frames, idx: 2, ...opts });
  const sub = (f, x0, y0, x1, y1) => count(f, draw.C.label, x0, y0, x1, y1);
  const ageCells = (f) => { const out = []; for (let y = 2; y <= 6; y++) for (let x = 40; x < 64; x++) out.push(hex(f.get(x, y)) === draw.C.label); return out; };
  // Frame indicator on row 0, the age on the time's line, rows 2-6 (Tom
  // Thumb, label white, as on two panels), nothing else in the corner.
  const f = at({ clock: 'age' });
  assert.ok(count(f, draw.C.amber, 40, 0, 63, 0) > 0, 'indicator');
  assert.ok(sub(f, 40, 2, 63, 6) > 5, 'age text');
  assert.ok(sub(f, 60, 2, 63, 6) > 0, 'right-aligned to x63');
  assert.equal(count(f, draw.C.radarAmpm, 40, 0, 63, 22), 0, 'no AM/PM');
  assert.equal(sub(f, 40, 7, 63, 22), 0, 'nothing below');
  // 170 s rounds to 3m; it follows the shown frame and the clock.
  const text = (ft, nowS) => ageCells(draw.render({ now: nowS, bright: 100, warn: null, radar: { ...radar, clock: 'age', ft: [ft, ft, ft] } }, { screen: 'weather', now: nowS, frames, idx: 2 }));
  assert.deepEqual(text(now - 170, now), text(now - 180, now), '170 s and 180 s are both 3m');
  assert.notDeepEqual(text(now - 170, now), text(now - 600, now), '3m vs 10m');
  assert.deepEqual(text(now, now + 600), text(now - 600, now), 'a frame from now, 10 min on, reads 10m');
  assert.notDeepEqual(ageCells(at({ clock: 'age' }, { idx: 0 })), ageCells(f), '25m vs 3m');
  // A warning tag at the bottom right, like time off.
  assert.ok(count(at({ clock: 'age' }, {}, { kind: 'svr', lvl: 'watch' }), draw.C.watch, 30, 26, 63, 31) > 5);
  // None: the frame indicator and nothing else but radar and any warning tag.
  const none = at({ clock: 'none' });
  assert.ok(count(none, draw.C.amber, 40, 0, 63, 0) > 0, 'indicator');
  assert.equal(count(none, draw.C.radarSub, 0, 0, 63, 31) + count(none, draw.C.radarTime, 0, 0, 63, 31) + count(none, draw.C.label, 0, 0, 63, 31), 0, 'no text');
  const indicator = (f) => { const out = []; for (let y = 0; y <= 0; y++) for (let x = 40; x < 64; x++) out.push(hex(f.get(x, y))); return out; };
  assert.deepEqual(indicator(none), indicator(f), 'the same indicator as age');
  const first = none.get(0, 0);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (!(y <= 1 && x >= 38)) assert.deepEqual(none.get(x, y), first, `radar pixel ${x},${y}`);
  assert.ok(count(at({ clock: 'none' }, {}, { kind: 'tor', lvl: 'watch' }), draw.C.watch, 30, 26, 63, 31) > 5, 'warning tag stays');
});

test('radar clock now: the current time; conditions under the clock', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000; // 11:46 AM in Chicago
  const radar = { on: true, frames: ['a', 'b', 'c'], ft: [now - 3600, now - 1800, now - 600], timeBox: [40, 0, 24, 22], split: false, showTime: true, temp: 63, icon: 'sun' };
  const at = (extra, opts = {}) => draw.render({ now, bright: 100, warn: null, radar: { ...radar, ...extra } }, { screen: 'weather', now, frames: {}, idx: 0, ...opts });
  const clockPx = (f) => { const out = []; for (let y = 2; y <= 6; y++) for (let x = 40; x < 64; x++) out.push(hex(f.get(x, y)) === draw.C.label); return out; };
  // Frame time (default) and now: both label white, Tom Thumb, rows 2-6, as
  // on two panels; the default shows the frame's time, not now.
  const frame = at({});
  assert.ok(count(frame, draw.C.label, 40, 2, 63, 6) > 12);
  const live = at({ clock: 'now' });
  assert.ok(count(live, draw.C.label, 40, 2, 63, 6) > 12);
  assert.notDeepEqual(clockPx(frame), clockPx(live), '10:46 (the frame) vs 11:46 (now)');
  const ref = draw.render({ now, bright: 100, warn: null, radar: { ...radar, ft: [now, now, now] } }, { screen: 'weather', now, frames: {}, idx: 0 });
  assert.deepEqual(clockPx(live), clockPx(ref), 'shows the current time');
  assert.deepEqual(clockPx(live), clockPx(at({ clock: 'now' }, { idx: 2 })), 'on every frame');
  // Conditions (cond): the temperature under the time (rows 8-12, label
  // white, right-aligned), no AM/PM, no icon, the warning tag at the bottom right.
  assert.equal(count(frame, draw.C.label, 40, 7, 63, 31), 0);
  const cond = at({ cond: true });
  assert.deepEqual(clockPx(cond), clockPx(frame), 'the time line is unchanged');
  assert.equal(count(cond, draw.C.radarAmpm, 0, 0, 63, 31) + count(cond, draw.C.radarSub, 0, 0, 63, 31), 0, 'no AM/PM');
  assert.ok(count(cond, draw.C.label, 40, 8, 63, 12) > 8, '63° on rows 8-12');
  let maxX = 0; for (let y = 8; y <= 12; y++) for (let x = 40; x < 64; x++) if (hex(cond.get(x, y)) === draw.C.label) maxX = Math.max(maxX, x);
  assert.equal(maxX, 63);
  const colored = (fr, y0, y1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = 0; x < 64; x++) if (hex(fr.get(x, y)) !== '#000000') n++; return n; };
  assert.equal(colored(cond, 14, 31), 0, 'no icon');
  // 12:46: the widest time (17 px) stays inside the 24 px box.
  const noon = draw.render({ now, bright: 100, warn: null, radar: { ...radar, cond: true, clock: 'now' } }, { screen: 'weather', now: now + 3600, frames: {}, idx: 0 });
  let minX = 64; for (let y = 2; y <= 6; y++) for (let x = 0; x < 64; x++) if (hex(noon.get(x, y)) === draw.C.label) minX = Math.min(minX, x);
  assert.equal(minX, 47);
  // No temperature yet: just the time.
  assert.equal(count(at({ cond: true, temp: null }), draw.C.label, 40, 7, 63, 31), 0);
  // Warning tag at the bottom right, as with time off; nothing by the time.
  const tor = (blink) => draw.render({ now, bright: 100, warn: { kind: 'tor', lvl: 'warning' }, radar: { ...radar, cond: true } }, { screen: 'weather', now, frames: {}, idx: 0, blink });
  assert.ok(count(tor(false), draw.C.warnTornado, 30, 27, 63, 31) > 15);
  assert.equal(count(tor(false), draw.C.warnTornado, 0, 0, 63, 24), 0);
  assert.equal(count(tor(true), draw.C.warnTornado, 0, 0, 63, 31), 0, 'blinks');
});

test('radar time off: the temperature under the indicator, no icon; WATCH/WARN tag at the bottom right', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000;
  const radar = { on: true, frames: ['a', 'b', 'c'], ft: [now - 600, now - 300, now], timeBox: [40, 0, 24, 22], split: false, temp: 63, icon: 'sun' };
  const base = { now, bright: 100, warn: null };
  const off = (warn, extra = {}, opts = {}) => draw.render({ ...base, warn, radar: { ...radar, showTime: false, ...extra } }, { screen: 'weather', now, frames: {}, ...opts });
  const f = off(null);
  assert.equal(count(f, draw.C.radarAmpm, 0, 0, 63, 31), 0);       // no AM/PM
  assert.equal(hex(f.get(63, 0)), draw.C.amber);                   // indicator on row 0
  assert.ok(count(f, draw.C.label, 40, 2, 63, 6) > 8);             // 63° in label white, rows 2-6: the time's line
  assert.equal(count(f, draw.C.label, 40, 7, 63, 21), 0);
  let maxX = 0; for (let y = 0; y < 32; y++) for (let x = 40; x < 64; x++) if (hex(f.get(x, y)) === draw.C.label) maxX = Math.max(maxX, x);
  assert.equal(maxX, 63);                                          // right-aligned to the edge
  const iconPx = (fr) => { let n = 0; for (let y = 3; y < 14; y++) for (let x = 40; x < 56; x++) { const c = hex(fr.get(x, y)); if (c !== '#000000' && c !== draw.C.label) n++; } return n; };
  assert.equal(iconPx(f), 0, 'no weather icon (Nov 26, 2026): the radar shows the rain');
  assert.deepEqual(f.px, off(null, { icon: null }).px);            // the icon field changes nothing
  // Tags: bottom right (rows 27-31), colored by level; a tornado warning blinks.
  const tag = (fr, c) => count(fr, c, 30, 27, 63, 31);
  assert.ok(tag(off({ kind: 'tor', lvl: 'watch' }), draw.C.watch) > 20);         // WATCH always yellow
  assert.ok(tag(off({ kind: 'svr', lvl: 'watch' }), draw.C.watch) > 20);
  assert.ok(tag(off({ kind: 'svr', lvl: 'warning' }), draw.C.warnSevere) > 15);  // WARN orange
  assert.ok(tag(off({ kind: 'svr', lvl: 'warning' }, {}, { blink: true }), draw.C.warnSevere) > 15); // doesn't blink
  const tor = { kind: 'tor', lvl: 'warning' };
  assert.ok(tag(off(tor), draw.C.warnTornado) > 15);                              // WARN red
  assert.equal(tag(off(tor, {}, { blink: true }), draw.C.warnTornado), 0);       // blinks
  assert.equal(tag(off({ kind: 'tor', lvl: 'watch' }, {}, { blink: true }), draw.C.watch) > 20, true);
  // Time on (default and explicit) is unchanged by temp/icon.
  const on = draw.render({ ...base, radar }, { screen: 'weather', now, frames: {} });
  // Time off shows the temperature, not the time.
  assert.notDeepEqual(f.px, on.px);
  // No weather yet: the time shows instead of an empty corner.
  assert.deepEqual(off(null, { temp: null }).px, draw.render({ ...base, radar: { ...radar, temp: null } }, { screen: 'weather', now, frames: {} }).px);
  const none = draw.render({ ...base, radar: { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, showTime: false, temp: null, icon: null } }, { screen: 'weather', now });
  assert.ok(count(none, draw.C.label, 40, 0, 63, 21) > 10, 'never a blank screen');
  const on2 = draw.render({ ...base, radar: { ...radar, showTime: true } }, { screen: 'weather', now, frames: {} });
  assert.deepEqual(on.px, on2.px);
  // Time on: the same tags at the bottom right; a tornado warning blinks.
  const watchOn = draw.render({ ...base, warn: { kind: 'tor', lvl: 'watch' }, radar }, { screen: 'weather', now, frames: {} });
  assert.ok(tag(watchOn, draw.C.watch) > 20);
  const torOn = (blink) => draw.render({ ...base, warn: tor, radar }, { screen: 'weather', now, frames: {}, blink });
  assert.ok(tag(torOn(false), draw.C.warnTornado) > 15);
  assert.equal(tag(torOn(true), draw.C.warnTornado), 0);
});

test('weather strip: a tornado warning tag pulses, never off; watches and severe warnings stay', () => {
  const p = (warn) => ({ ...payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(5)], s: [0], a: 0 }]), wx: { icon: 'storm', temp: 54, word: 'STORMS' }, warn });
  const tag = (warn, o, c) => count(draw.render(p(warn), { screen: 'transit', ...o }), c, 20, 27, 63, 31); // the tag sits at the right
  const TOR = { kind: 'tor', lvl: 'warning' };
  const n = tag(TOR, {}, draw.C.warnTornado);
  assert.ok(n > 15);
  // The pulse: full at the top of its swing, 30% at the bottom, never off.
  assert.equal(draw.warnPulse(0), 0.3);
  assert.equal(draw.warnPulse(1000), 1);
  assert.ok(draw.warnPulse(500) > 0.3 && draw.warnPulse(500) < 1);
  assert.equal(tag(TOR, { pulse: 1 }, draw.C.warnTornado), n);
  assert.equal(tag(TOR, { pulse: 0.3 }, draw.C.warnTornado), 0);
  assert.equal(tag(TOR, { pulse: 0.3 }, '#4d0a0a'), n, 'the dim end: #ff2020 at 30%');
  assert.equal(tag(TOR, { blink: true }, '#4d0a0a'), n, 'blink alone: the dim end');
  // 32 steps over two seconds, then round again.
  assert.deepEqual([0, 62, 63, 1999, 2000].map(draw.warnPulseStep), [0, 0, 1, 31, 0]);
  // Watches and severe warnings stay steady.
  assert.ok(tag({ kind: 'tor', lvl: 'watch' }, { pulse: 0.3 }, draw.C.watch) > 15);
  assert.ok(tag({ kind: 'svr', lvl: 'warning' }, { pulse: 0.3 }, draw.C.warnSevere) > 15);
});

test('radar lake: radar.lake fills the water very dark blue, shoreline included; the corner has no black behind it', () => {
  const now = Date.UTC(2026, 9, 4, 16, 0) / 1000;
  // Water on columns 32-63 (the lake mask), its edge column 32 as shoreline;
  // rain on land, the marker on the water.
  const lake = Array.from({ length: 32 }, () => '00000000ffffffff');
  const bytes = new Uint8Array(2048);
  for (let y = 0; y < 32; y++) { bytes[y * 64 + 32] = 6; bytes[y * 64 + 10] = 3; }
  bytes[16 * 64 + 40] = 7;
  const base = { now, bright: 100, warn: null, radar: { on: true, frames: ['a', 'b'], ft: [now - 360, now], timeBox: [40, 0, 24, 22], split: false, lake } };
  const at = (extra = {}, opts = {}) => draw.render({ ...base, radar: { ...base.radar, ...extra } }, { screen: 'weather', frames: { a: bytes, b: bytes }, ...opts });
  const f = at();
  assert.equal(hex(f.get(32, 20)), draw.RADAR_LAKE, 'the shoreline fills like the lake: no outline');
  assert.equal(hex(f.get(50, 20)), draw.RADAR_LAKE, 'open water');
  assert.equal(hex(f.get(40, 16)), '#ffffff', 'the marker on the lake');
  assert.equal(hex(f.get(10, 20)), draw.RADAR[3], 'rain on land');
  assert.deepEqual(f.get(20, 20), [0, 0, 0], 'land stays black');
  // Corner: the dots and the time sit straight on the lake, nothing black
  // anywhere on the water, between the dots included.
  for (let y = 0; y < 32; y++) for (let x = 33; x < 64; x++) assert.notDeepEqual(f.get(x, y), [0, 0, 0], `black at ${x},${y}`);
  assert.equal(hex(f.get(62, 0)), draw.RADAR_LAKE, 'between the dots');
  for (const extra of [{ clock: 'age' }, { showTime: false, temp: 63 }, { cond: true, temp: 63 }, { clock: 'none' }]) {
    const g = at(extra);
    for (let y = 0; y < 25; y++) for (let x = 33; x < 64; x++) assert.notDeepEqual(g.get(x, y), [0, 0, 0], `black at ${x},${y} ${JSON.stringify(extra)}`);
  }
  // No frame on hand yet: the empty radar still shows the lake.
  assert.equal(hex(at({}, { frames: {} }).get(50, 20)), draw.RADAR_LAKE);
  // rb dims the rain, not the lake.
  assert.equal(hex(at({ rb: 50 }).get(50, 20)), draw.RADAR_LAKE);
  // Without the mask (an older server): the shoreline outline on black.
  const old = at({ lake: undefined });
  assert.equal(hex(old.get(32, 20)), draw.RADAR[6]);
  assert.deepEqual(old.get(50, 20), [0, 0, 0]);
});

test('weather strip: Tom Thumb temperature at x0 and condition word ending at x63, both dark grey, on rows 27-31', () => {
  const ink = (f, x0, x1, y0, y1, c) => { let n = 0, minX = 99, maxX = -1; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (hex(f.get(x, y)) === c) { n++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); } return [n, minX, maxX]; };
  for (const temp of [5, 63, 100, -12]) {
    const f = draw.renderTransit({ ...payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(5)], s: [0], a: 0 }]), wx: { icon: 'pcloudy_day', temp, word: 'PT CLOUDY' } });
    const [n, minX] = ink(f, 0, 20, 27, 31, draw.C.dimHead);
    assert.ok(n > 6, `temp ${temp} drawn dark grey`);
    assert.equal(minX, 0, `temp ${temp} starts at x0`);
    assert.equal(ink(f, 25, 63, 27, 31, draw.C.dimHead)[2], 63, 'word ends at x63');
    for (let y = 22; y <= 31; y++) for (let x = 0; x < 64; x++) {
      const c = hex(f.get(x, y));
      assert.ok(c === '#000000' || c === draw.C.dimHead, `${c} at ${x},${y}`);
    }
    assert.equal(ink(f, 0, 63, 22, 26, draw.C.dimHead)[0], 0, 'nothing above row 27');
  }
});

test('wide radar: the time at the bottom right edge with no AM/PM, on a black chip from column 110; dots above it with the temperature off', () => {
  const now = Date.UTC(2026, 9, 4, 17, 46) / 1000; // 12:46 PM in Chicago: the widest time
  const bytes = new Uint8Array(4096).fill(3);
  const ids = ['a', 'b'];
  const p = { now, bright: 100, cols: 128, warn: null, radar: { on: true, wide: 1, frames: ids, ft: [now - 360, now], timeBox: null, split: false, clock: 'now' } };
  const f = draw.render(p, { screen: 'weather', now, frames: { a: bytes, b: bytes }, idx: 1 });
  assert.equal(f.w, 128);
  assert.equal(count(f, draw.C.radarAmpm, 0, 0, 127, 31), 0, 'no AM/PM');
  let minX = 128, maxX = -1;
  for (let y = 27; y <= 31; y++) for (let x = 100; x < 128; x++) if (hex(f.get(x, y)) === draw.C.label) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  assert.equal(maxX, 127, 'ends at the right edge');
  assert.equal(minX, 111, '17 px wide');
  for (let y = 26; y <= 31; y++) assert.deepEqual(f.get(110, y), [0, 0, 0], 'chip from column 110');
  assert.equal(hex(f.get(109, 28)), draw.RADAR[3], 'radar left of the chip');
  // The dots: right-aligned just above the time, whatever the corner shows
  // (temperature, a warning, no time), so they never move.
  const dots = (fr) => [125, 126, 127].map((x) => hex(fr.get(x, 25)));
  assert.deepEqual(dots(f), [WIDE_DOT, '#000000', draw.C.amber]);
  const at = (extra, warn = null) => draw.render({ ...p, warn, radar: { ...p.radar, ...extra } }, { screen: 'weather', now, frames: { a: bytes, b: bytes }, idx: 1 });
  for (const [extra, warn] of [[{ cond: true, temp: 63 }], [{ showTime: false, temp: 63 }], [{ clock: 'none' }], [{ clock: 'age' }], [{}, { kind: 'svr', lvl: 'warning' }]]) {
    const g = at(extra, warn);
    assert.deepEqual(dots(g), [WIDE_DOT, '#000000', draw.C.amber], JSON.stringify(extra));
    assert.equal(hex(g.get(0, 25)), draw.RADAR[3], 'nothing at the left on row 25');
  }
});

test('wide radar lake: radar.lake fills the 128 water like the 64', () => {
  const now = Date.UTC(2026, 9, 4, 17, 46) / 1000;
  const lake = Array.from({ length: 32 }, () => '0000000000000000ffffffffffffffff'); // columns 64-127
  const bytes = new Uint8Array(4096);
  for (let y = 0; y < 32; y++) { bytes[y * 128 + 64] = 6; bytes[y * 128 + 20] = 3; }
  const p = { now, bright: 100, cols: 128, warn: null, radar: { on: true, wide: 1, frames: ['a'], ft: [now], timeBox: null, split: false, lake } };
  const f = draw.render(p, { screen: 'weather', now, frames: { a: bytes }, idx: 0 });
  assert.equal(hex(f.get(64, 10)), draw.RADAR_LAKE, 'no outline');
  assert.equal(hex(f.get(100, 10)), draw.RADAR_LAKE);
  assert.equal(hex(f.get(20, 10)), draw.RADAR[3]);
  assert.deepEqual(f.get(40, 10), [0, 0, 0]);
  const old = draw.render({ ...p, radar: { ...p.radar, lake: undefined } }, { screen: 'weather', now, frames: { a: bytes }, idx: 0 });
  assert.equal(hex(old.get(64, 10)), draw.RADAR[6], 'outline without the mask');
  assert.deepEqual(old.get(100, 10), [0, 0, 0]);
});
const WIDE_DOT = '#4a4a4a';

test('wide conditions: a negative temperature keeps its minus in the clock digits', () => {
  const t = 1793763720;
  const wx = { icon: 'snow', word: 'SNOW', temp: -4, hi: -1, lo: -9, feels: -8, wind: 'NW 9', c: 1 };
  const at = (temp) => draw.render({ now: t, tzo: -21600, screen: 'weather', cols: 128, bright: 100, warn: null, radar: { on: false, frames: [], ft: [], split: false, wx: { ...wx, temp } } }, { screen: 'weather', now: t });
  const neg = at(-4), pos = at(4);
  // The minus: a 5 x 2 bar on the digits' middle rows, before the digit.
  assert.equal(count(neg, '#d8d8d8', 20, 7, 24, 8), 10);
  assert.ok(count(pos, '#d8d8d8', 20, 7, 24, 8) < 10);
  // The digit moves right by the minus's advance.
  assert.notDeepEqual(neg.px, pos.px);
});

test('conditions chance line: RAIN, SNOW or MIX by pk, at 64 and on the wide screen', () => {
  const t = 1793763720;
  const wx = { icon: 'snow', word: 'SNOW', temp: 28, hi: 30, lo: 22, feels: 20, wind: 'NW 9', pop: 80, rl: 1 };
  const shot = (extra, cols) => draw.render({ now: t, tzo: -21600, screen: 'weather', bright: 100, warn: null, ...(cols ? { cols } : {}),
    radar: { on: false, frames: [], ft: [], split: false, wx: { ...wx, ...extra } } }, { screen: 'weather', now: t });
  // The value: snow white for SNOW, blue for MIX and RAIN, on the readout's fourth line.
  assert.ok(count(shot({ pk: 'snow' }), '#c8e8ff', 40, 27, 63, 31) > 0);
  assert.equal(count(shot({ pk: 'snow' }), '#1e90ff', 40, 27, 63, 31), 0);
  assert.ok(count(shot({ pk: 'mix' }), '#1e90ff', 40, 27, 63, 31) > 0);
  assert.ok(count(shot({}), '#1e90ff', 40, 27, 63, 31) > 0);
  // Labels differ (SNOW, MIX, RAIN), at 64 and wide.
  for (const cols of [null, 128]) {
    const [a, b, c] = [shot({ pk: 'snow' }, cols), shot({ pk: 'mix' }, cols), shot({}, cols)].map((f) => f.px.join(','));
    assert.ok(a !== b && b !== c && a !== c, `cols ${cols}`);
  }
});
