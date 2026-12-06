'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { render, rowTops, clockText, LINE, C } = require('./render');
const { normalize, format } = require('./arrivals');
const { parseCtaTime } = require('./time');
const { measure } = require('./fonts');
const G = require('./glyphs');

const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'tt-arrivals', name), 'utf8'));

function payload(name, cfg = {}, extra = {}) {
  const j = fixture(name);
  const now = parseCtaTime(j.ctatt.tmst);
  const conf = { rows: [], showHeader: true, showWeather: false, ...cfg };
  const { rows, ticker } = format(normalize(j, { log: { warn() {} } }), conf, { now, alerts: extra.alerts || new Set() });
  return { v: 1, now, age: 0, screen: 'transit', bright: 100, header: conf.showHeader ? 'TEST' : null, rows, ticker, wx: null, warn: null, ...extra.p };
}

test('row positions follow the spec', () => {
  assert.deepEqual(rowTops(2, true, false, true), [12, 21]);    // header + divider + 2 rows: 4 px from the line, 4 between
  assert.deepEqual(rowTops(4, true, false, true), [9, 15, 21, 27]); // with the divider: last row ends on row 31
  assert.deepEqual(rowTops(3, true, false, true), [10, 18, 26]);
  assert.deepEqual(rowTops(5, false, false), [1, 7, 13, 19, 25]);
  assert.deepEqual(rowTops(2, true, true, true), [11, 19]);     // ends by row 25, above the weather strip
  assert.deepEqual(rowTops(3, true, true, true), [8, 14, 20]);  // between the lines on rows 7 and 25
  // Without the header's divider line the rows move up: the gap under the
  // header text (row 5) matches the gaps between rows.
  assert.deepEqual(rowTops(2, true, false, false), [10, 19]);   // 4 px under the text, 4 between
  assert.deepEqual(rowTops(3, true, false, false), [9, 17, 25]); // gaps 3, 3, 3, 2
  assert.deepEqual(rowTops(4, true, false, false), [8, 14, 20, 26]);
  assert.deepEqual(rowTops(1, true, false, false), [16]);       // centered: 10 above, 11 below
  assert.deepEqual(rowTops(1, true, true, false), [14]);
  assert.deepEqual(rowTops(2, true, true, false), [10, 18]);
  assert.deepEqual(rowTops(3, true, true, false), [8, 14, 20]); // 2 px under the text, 1 between, 2 above the strip
  assert.deepEqual(rowTops(2, false, false, false), rowTops(2, false, false)); // no header: unchanged
});

test('without the header, rows are spread evenly (equal gaps, odd pixel to the bottom)', () => {
  assert.deepEqual(rowTops(2, false, false), [7, 19]);
  assert.deepEqual(rowTops(3, false, false), [4, 13, 22]);
  assert.deepEqual(rowTops(4, false, false), [1, 9, 17, 25]);   // pinned: 3px between rows
  assert.deepEqual(rowTops(5, false, false), [1, 7, 13, 19, 25]);
  assert.deepEqual(rowTops(2, false, true), [5, 15]);
  assert.deepEqual(rowTops(3, false, true), [2, 10, 18]);
  assert.deepEqual(rowTops(4, false, true), [1, 7, 13, 19]);
});

test('rows stay inside their area', () => {
  for (const [n, h, w] of [[1, true, true], [3, true, true], [2, false, true], [4, false, true], [5, false, false], [2, true, false]]) {
    const tops = rowTops(n, h, w);
    assert.ok(tops[0] >= (h ? 7 : 0), `${n}/${h}/${w} starts at ${tops[0]}`);
    assert.ok(tops[n - 1] + 4 <= (w ? 25 : 31), `${n}/${h}/${w} ends at ${tops[n - 1] + 4}`);
  }
});

test('clock is 12-hour Chicago time without AM/PM', () => {
  assert.equal(clockText(parseCtaTime('2026-10-03T23:16:07')), '11:16');
  assert.equal(clockText(parseCtaTime('2026-10-04T01:02:00')), '1:02');
  assert.equal(clockText(parseCtaTime('2026-10-04T12:59:00')), '12:59');
});

test('transit: header without a band, line blocks, amber and grey times', () => {
  const p = payload('morse-2026-10-03-2316.json');
  const f = render(p);
  assert.equal(hex(f.get(63, 0)), '#000000');     // no header band
  const head = new Set();
  for (let y = 1; y <= 5; y++) for (let x = 1; x < 30; x++) head.add(hex(f.get(x, y)));
  assert.ok(head.has(C.dimHead));                 // station name in the transit dark grey
  const tops = rowTops(2, true, false);            // two rows, centered below the header
  assert.equal(hex(f.get(0, tops[0])), LINE.RD);  // first row's color block
  // Find the colors used in the 95TH row (schedule-based times are grey, never amber).
  const top = tops[1];
  const colors = new Set();
  for (let y = top; y < top + 5; y++) for (let x = 30; x < 64; x++) colors.add(hex(f.get(x, y)));
  assert.ok(colors.has(C.sch));
  assert.ok(!colors.has(C.amber));
});

test('transit: an alerted line keeps its block; its label (cut to fit) is followed by the red alert circle', () => {
  const p = payload('belmont-2026-10-03-2316.json', {}, { alerts: new Set(['BR']) });
  const a = render(p);
  const b = render(p, { blink: true });
  assert.deepEqual([...a.px], [...b.px]);          // static
  const tops = rowTops(4, true, false);
  for (const [i, r] of p.rows.entries()) {
    const k = tops[i];
    for (let j = 0; j < 5; j++) assert.equal(hex(a.get(0, k + j)), LINE[r.ln], 'full block');
    const reds = [];
    for (let x = 0; x < 64; x++) for (let j = 0; j < 5; j++) if (hex(a.get(x, k + j)) === C.red) reds.push(x);
    if (!r.a) { assert.equal(reds.length, 0); continue; }
    // The circle starts 2px after the alert label: 17 red pixels, the "!" white.
    const ix = 5 + measure('small', r.al) + 2;
    assert.equal(reds.length, 17);
    assert.equal(Math.min(...reds), ix);
    assert.equal(Math.max(...reds), ix + 4);
    assert.equal(hex(a.get(ix + 2, k)), C.white);
    assert.equal(hex(a.get(ix + 2, k + 3)), C.red);  // the gap in the "!"
  }
  // Kimball (three times) is cut; Loop (two) stays whole.
  assert.equal(p.rows[2].al, 'KIMB' + String.fromCodePoint(G.CUT));
  assert.equal(p.rows[3].al, 'LOOP');
});

test('no rows -> overnight clock instead of the header', () => {
  const p = { ...payload('morse-2026-10-03-2316.json'), rows: [] };
  const f = render(p);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) assert.notEqual(hex(f.get(x, y)), C.head);
  let lit = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (hex(f.get(x, y)) === C.clock) lit++;
  assert.ok(lit > 60, `clock pixels: ${lit}`);
});

test('no rows and stale data -> NO TIMES, centered, no owl (the owl is only for no service)', () => {
  const icons = require('./icons');
  const owl = new Set(Object.values(icons.OWL.palette).map((c) => c.toLowerCase()));
  const p = { ...payload('morse-2026-10-03-2316.json'), rows: [], ticker: [] };
  const px = (f, color) => { const out = []; for (let y = 1; y < 32; y++) for (let x = 0; x < f.w; x++) if (hex(f.get(x, y)) === color) out.push([x, y]); return out; };
  // Fresh: the owl and NO TRAINS, as before.
  const fresh = render(p);
  assert.ok(px(fresh, C.perch).length > 0, 'the owl\'s line');
  assert.ok([...owl].some((c) => px(fresh, c).length), 'the owl');
  for (const wx of [null, p.wx || null]) {
    const f = render({ ...p, wx, stale: 1 });
    for (const c of owl) assert.equal(px(f, c).length, 0, `no owl pixels (${c})`);
    assert.equal(px(f, C.perch).length, 0, 'no line under it');
    assert.equal(hex(f.get(10, 0)), C.red, 'the red line along the top');
    // NO TIMES in the label grey, centered on the panel.
    const label = px(f, C.noTrains), w = measure('small', 'NO TIMES');
    assert.equal(Math.min(...label.map(([x]) => x)), Math.floor((64 - w) / 2));
    assert.equal(Math.max(...label.map(([x]) => x)), Math.floor((64 - w) / 2) + w - 1);
    // The clock centered too.
    const cx = px(f, C.clock).map(([x]) => x);
    assert.ok(Math.abs((Math.min(...cx) + Math.max(...cx)) / 2 - 31.5) <= 1, `clock centered (${Math.min(...cx)}-${Math.max(...cx)})`);
  }
});

test('stale data: a red line along the top edge, and every time drawn as schedule-only (grey), on transit and ticker', () => {
  const p = payload('morse-2026-10-03-2316.json');
  assert.ok(p.rows.some((r) => r.s.some((s) => !s)), 'the fixture has tracked trains');
  const sched = { ...p, rows: p.rows.map((r) => ({ ...r, s: r.s.map(() => 1) })), ticker: p.ticker.map((x) => ({ ...x, s: 1 })) };
  for (const screen of ['transit', 'ticker']) {
    const fresh = render(p, { screen }), stale = render({ ...p, stale: 1 }, { screen }), grey = render(sched, { screen });
    for (let x = 0; x < 64; x++) {
      assert.equal(hex(fresh.get(x, 0)) === C.red, false);
      assert.equal(hex(stale.get(x, 0)), C.red, `${screen} x=${x}`);
    }
    for (let y = 1; y < 32; y++) for (let x = 0; x < 64; x++) assert.deepEqual(stale.get(x, y), grey.get(x, y), `${screen} ${x},${y}`);
  }
  // The transit rows really change: amber when fresh, none when stale.
  const amber = (f) => { let n = 0; for (let y = 1; y < 32; y++) for (let x = 0; x < 64; x++) if (hex(f.get(x, y)) === C.amber) n++; return n; };
  assert.ok(amber(render(p)) > 0);
  assert.equal(amber(render({ ...p, stale: 1 })), 0);
  assert.equal(hex(render({ ...p, rows: [], stale: 1 }).get(10, 0)), C.red);
});

test('ticker: index column shows the number, the clock for scheduled, the alert circle for alerts', () => {
  const p = payload('morse-2026-10-03-2316.json');
  // Morse ticker: [95th (scheduled), Howard, 95th (scheduled), Howard, ...]
  const page0 = render(p, { screen: 'ticker', page: 0 });
  const indexColors = (f, top) => {
    const set = new Set();
    for (let y = top; y < top + 12; y++) for (let x = 0; x < 5; x++) set.add(hex(f.get(x, y)));
    return set;
  };
  assert.ok(indexColors(page0, 7).has(C.label));    // clock glyph drawn
  assert.ok(indexColors(page0, 20).has(C.label));   // "2"
  const alerted = render({ ...p, ticker: p.ticker.map((x) => ({ ...x, a: 1 })) }, { screen: 'ticker', page: 0 });
  assert.ok(indexColors(alerted, 7).has(C.red));    // alert wins over scheduled
});

test('brightness scales every pixel', () => {
  const p = payload('morse-2026-10-03-2316.json');
  const full = render(p);
  const dim = render({ ...p, bright: 40 });
  const y = rowTops(2, true, false)[0];
  assert.deepEqual(dim.get(0, y), full.get(0, y).map((v) => Math.round(v * 0.4)));
  const off = render({ ...p, bright: 0 });
  assert.ok(off.px.every((v) => v === 0));
});

test('weather strip: temperature left, condition right; a warning tag replaces the condition', () => {
  const colors = (f, x0, x1) => { const c = new Set(); for (let y = 27; y < 32; y++) for (let x = x0; x <= x1; x++) c.add(hex(f.get(x, y))); return c; };
  const wx = { icon: 'storm', temp: 54, word: 'STORMS' };
  const plain = render(payload('morse-2026-10-03-2316.json', { showWeather: true }, { p: { wx } }));
  assert.ok(colors(plain, 0, 10).has(C.dimHead));
  assert.ok(colors(plain, 40, 63).has(C.dimHead));
  for (let x = 0; x < 64; x++) assert.equal(hex(plain.get(x, 26)), '#000000'); // no divider
  const warned = render(payload('morse-2026-10-03-2316.json', { showWeather: true }, { p: { wx, warn: { kind: 'tor', lvl: 'warning' } } }));
  assert.ok(colors(warned, 0, 10).has(C.dimHead));  // the temperature stays
  assert.ok(colors(warned, 30, 63).has(C.warnTornado));
  assert.ok(!colors(warned, 30, 63).has(C.dimHead));
});

test('knob chooser: wheel across the top, one pip per entry, the selection amber; commit drops the neighbors', () => {
  const p = { bright: 100, knob: { ring: ['auto', 'transit', 'weather', 'sports'], at: 1 } };
  const at = (pos, commit) => render(p, { screen: 'chooser', chooser: { pos, commit } });
  const lit = (f, y0, y1) => { const xs = []; for (let x = 0; x < 64; x++) for (let y = y0; y <= y1; y++) if (f.get(x, y).some((v) => v)) { xs.push(x); break; } return xs; };
  const pipColors = (f) => [23, 28, 33, 38].map((x) => hex(f.get(x, 9)));
  let f = at(2);
  assert.deepEqual(pipColors(f), [C.indicator, C.indicator, C.amber, C.indicator]);
  assert.deepEqual(lit(f, 9, 9), [23, 24, 25, 28, 29, 30, 33, 34, 35, 38, 39, 40]);
  // WEATHER in 5x7, centered, on rows 1-6, label white.
  const w = measure('5x7', 'WEATHER');
  const x0 = Math.round(32 - w / 2);
  const mid = lit(f, 1, 7).filter((x) => x >= x0 && x < x0 + w);
  assert.equal(mid[0], x0);
  assert.ok(lit(f, 0, 0).length === 0 && lit(f, 10, 31).length === 0, 'rows 0 and 10-31 dark');
  // Neighbors clipped at the edges, darker than the selection.
  assert.ok(lit(f, 1, 6).some((x) => x < 6) && lit(f, 1, 6).some((x) => x > 58));
  // Wraps both ways: -1 and 3 are both SPORTS.
  assert.deepEqual(at(-1).px, at(3).px);
  assert.deepEqual(pipColors(at(-1)), [C.indicator, C.indicator, C.indicator, C.amber]);
  // Commit: only the selection, in amber; the pips stay.
  f = at(2, true);
  assert.ok(lit(f, 1, 6).every((x) => x >= x0 && x < x0 + w));
  assert.ok(lit(f, 1, 6).length && lit(f, 1, 6).every((x) => [1, 2, 3, 4, 5, 6].every((y) => !f.get(x, y).some((v) => v) || hex(f.get(x, y)) === C.amber)));
  assert.deepEqual(pipColors(f), [C.indicator, C.indicator, C.amber, C.indicator]);
  // No ring: blank.
  assert.equal(lit(render({ bright: 100 }, { screen: 'chooser', chooser: { pos: 0 } }), 0, 31).length, 0);
});

test('peek chooser: the icon bar over the screen behind, dimmed; the chosen variant drawn from pv', () => {
  const { PEEK, PEEK_ICONS, PEEK_COLORS } = require('./render');
  const base = payload('morse-2026-10-03-2316.json');
  const now = base.now;
  const wx = { icon: 'sun', temp: 54, word: 'SUNNY', hi: 61, lo: 47, feels: 51, wind: 'NW 12', pop: 20 };
  const days = ['SU', 'MO', 'TU', 'WE', 'TH'].map((d, i) => ({ d, hi: 60 + i, icon: 'sun' }));
  const hours = ['1A', '3A', '5A', '7A'].map((h, i) => ({ h, t: 50 + i, icon: 'moon' }));
  const radar = { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, wx };
  const p = { ...base, tzo: -18000, tickerHeader: 'TEST', radar, msg: null,
    pv: { days, hours, skyline: null, cwx: { temp: 54, icon: 'sun' }, dn: null },
    knob: { ring: ['transit', 'weather', 'clock', 'announce', 'cycle'], at: 0, vars: [['transit', 'ticker'], ['now', '5day', 'hourly'], ['skyline', 'seventies', 'analog'], [], []], sel: [0, 0, 0, 0, 0], ln: 'BL' } };
  const peek = (pk, o = {}) => render(p, { screen: 'peek', now, frames: {}, peek: pk, ...o });
  const rowsEqual = (a, b, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = 0; x < 64; x++) if (hex(a.get(x, y)) !== hex(b.get(x, y))) return false; return true; };
  const scale = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

  // Chosen (the chooser closing on it): the variant drawn as its own screen, whole.
  const chosen = (k, vi) => peek({ k, vi, chosen: true });
  assert.ok(rowsEqual(chosen(0, 1), render(p, { screen: 'ticker', now }), 0, 31), 'transit · ticker');
  assert.ok(rowsEqual(chosen(1, 1), render({ ...p, radar: { ...radar, wx: { ...wx, days } } }, { screen: 'weather', now }), 0, 31), 'weather · 5-day from pv.days');
  assert.ok(rowsEqual(chosen(1, 2), render({ ...p, radar: { ...radar, wx: { ...wx, hours } } }, { screen: 'weather', now }), 0, 31), 'weather · hourly from pv.hours');
  assert.ok(rowsEqual(chosen(2, 2), render({ ...p, cface: 'analog', cwx: p.pv.cwx }, { screen: 'clock', now }), 0, 31), 'clock · analog from pv.cwx');
  assert.ok(!rowsEqual(chosen(1, 0), chosen(1, 1), 0, 20));

  // Choosing: the screen behind stays what it was, whatever the choice, at
  // PEEK.dim above the bar (the payload's screen, or `under`).
  const behind = render(p, { screen: 'transit', now }), dimmed = (c) => '#' + c.slice(1).match(/../g).map((h) => Math.round(parseInt(h, 16) * PEEK.dim).toString(16).padStart(2, '0')).join('');
  for (const [k, vi] of [[0, 0], [1, 2], [2, 1], [4, 0]]) {
    const g = peek({ k, vi });
    for (let y = 0; y <= 20; y++) for (let x = 0; x < 64; x++) assert.equal(hex(g.get(x, y)), dimmed(hex(behind.get(x, y))), `${k}/${vi} at ${x},${y}`);
  }
  const clock = render({ ...p, cface: 'analog' }, { screen: 'clock', now }), oc = render({ ...p, cface: 'analog' }, { screen: 'peek', now, peek: { k: 0, vi: 0, under: 'clock' } });
  assert.equal(hex(oc.get(32, 10)), dimmed(hex(clock.get(32, 10))), 'under: another screen');
  // The dim comes in with the bar: half risen, half dimmed; gone, none.
  const half = peek({ k: 0, vi: 0, drop: 5 }), lvl = 1 - (1 - PEEK.dim) * (1 - 5 / PEEK.band);
  const [bx, by] = (() => { for (let y = 0; y < 21; y++) for (let x = 0; x < 64; x++) if (hex(behind.get(x, y)) !== '#000000') return [x, y]; })();
  assert.deepEqual(half.get(bx, by), behind.get(bx, by).map((v) => Math.round(v * lvl)));

  // The bar: five icons 12 px apart from x4, the chosen one in its color, the rest at 30%.
  let f = peek({ k: 0, vi: 0 });
  for (let x = 0; x < 64; x++) assert.equal(hex(f.get(x, 21)), '#000000', 'row 21 black');
  const cats = p.knob.ring, colorOf = (c) => (c === 'transit' ? LINE.RD : PEEK_COLORS[c]); // red at a Blue Line station too
  cats.forEach((cat, i) => {
    const [dx, dy] = [...PEEK_ICONS[cat].join('')].reduce((a, ch, n) => (a || ch !== '#' ? a : [n % 7, Math.floor(n / 7)]), null);
    assert.equal(hex(f.get(4 + i * PEEK.pitch + dx, 23 + dy)), i === 0 ? colorOf(cat) : scale(colorOf(cat), 0.3), cat);
  });
  // Underline under the chosen icon; its variants as dots beside it (two for transit).
  for (let x = 4; x < 11; x++) assert.equal(hex(f.get(x, 31)), LINE.RD);
  assert.equal(hex(f.get(12, 25)), LINE.RD);
  assert.equal(hex(f.get(12, 27)), C.indicator);
  // Clock with three faces, the third chosen: dots on rows 24, 26, 28.
  f = peek({ k: 2, vi: 2 });
  assert.deepEqual([24, 26, 28].map((y) => hex(f.get(4 + 2 * PEEK.pitch + 8, y))), [C.indicator, C.indicator, PEEK_COLORS.clock]);
  // More faces than the band holds (seven): a window of five dots on rows
  // 22-30. The lit dot walks down to the middle, the column scrolls under
  // it, then it walks on to the bottom; an end slot with more past it is
  // dimmer. Nothing above the band or on the underline's row.
  {
    const seven = { ...p, knob: { ...p.knob, vars: p.knob.vars.map((v, i) => (i === 2 ? ['skyline', 'seventies', 'analog', 'daynight', 'gradient', 'digits', 'daydate'] : v)) } };
    const x = 4 + 2 * PEEK.pitch + 8, I = C.indicator, L = PEEK_COLORS.clock, M = '#1c1c1c';
    const col = (vi, o = {}) => { const g = render(seven, { screen: 'peek', now, frames: {}, peek: { k: 2, vi, ...o } }); return [20, 21, 22, 24, 26, 28, 30, 31].map((y) => hex(g.get(x, y))); };
    const behind = hex(render(seven, { screen: 'peek', now, frames: {}, peek: { k: 0, vi: 0 } }).get(x, 20));
    const rows = (...c) => [behind, '#000000', ...c, '#000000'];
    assert.equal(PEEK.dots, 5);
    assert.deepEqual(col(0), rows(L, I, I, I, M));
    assert.deepEqual(col(1), rows(I, L, I, I, M));
    assert.deepEqual(col(2), rows(I, I, L, I, M));
    assert.deepEqual(col(3), rows(M, I, L, I, M));
    assert.deepEqual(col(4), rows(M, I, L, I, I));
    assert.deepEqual(col(5), rows(M, I, I, L, I));
    assert.deepEqual(col(6), rows(M, I, I, I, L));
    // A glide through the middle scrolls the column; the lit dot stays on row 26.
    assert.equal(col(4, { glide: { k: 2, vi: 3, t: 60, axis: 'y' } })[4], L);
    // Five faces still stand still, centered, all at full grey.
    const five = { ...p, knob: { ...p.knob, vars: p.knob.vars.map((v, i) => (i === 2 ? ['skyline', 'seventies', 'analog', 'daynight', 'gradient'] : v)) } };
    const g5 = render(five, { screen: 'peek', now, frames: {}, peek: { k: 2, vi: 4 } });
    assert.deepEqual([22, 24, 26, 28, 30].map((y) => hex(g5.get(x, y))), [I, I, I, I, L]);
  }
  // No dots for a category without variants; cycle, chosen, draws the phone's symbol in cyan.
  f = peek({ k: 4, vi: 0 });
  assert.equal(hex(f.get(4 + 4 * PEEK.pitch + 8, 26)), '#000000');
  assert.equal(hex(chosen(4, 0).get(26, 9)), PEEK_COLORS.cycle);
  // Three entries: the bar is centered.
  const three = render({ ...p, knob: { ...p.knob, ring: ['transit', 'weather', 'cycle'], vars: [[], [], []] } }, { screen: 'peek', now, peek: { k: 2, vi: 0 } });
  for (let x = 40; x < 47; x++) assert.equal(hex(three.get(x, 31)), PEEK_COLORS.cycle);

  // Glides: the screen behind never moves; the underline slides along the
  // icons and the lit dot along its column.
  const a = peek({ k: 0, vi: 0 }), b = peek({ k: 1, vi: 0 });
  const gx = (t, from = 0) => peek({ k: 1, vi: 0, glide: { k: from, vi: 0, t, axis: 'x' } });
  assert.ok(rowsEqual(gx(0), a, 0, 20), 'the screen behind as it was');
  assert.equal(hex(gx(0).get(12, 25)), '#000000', 'the variant dots wait for the underline');
  assert.ok(rowsEqual(gx(PEEK.xMs), b, 0, 31), 'ends on the new choice');
  const uline = (fr) => { const xs = []; for (let x = 0; x < 64; x++) if (hex(fr.get(x, 31)) !== '#000000') xs.push(x); return xs; };
  assert.deepEqual(uline(gx(0)), [4, 5, 6, 7, 8, 9, 10]);
  const mid = uline(gx(60));
  assert.equal(mid.length, 7);
  assert.ok(mid[0] > 4 && mid[0] < 16, 'part way along');
  assert.ok(rowsEqual(gx(60), a, 0, 20), 'nothing moves behind the bar');
  assert.ok(uline(gx(60, 0.5))[0] > mid[0], 'a glide from part way starts there');
  // Variant: the lit dot moves down its column (rows 25 and 27 for two variants).
  const dot = (fr) => { for (let y = 22; y < 31; y++) if (hex(fr.get(4 + 8, y)) === LINE.RD) return y; return null; };
  assert.equal(dot(peek({ k: 0, vi: 1, glide: { k: 0, vi: 0, t: 0, axis: 'y' } })), 25);
  assert.equal(dot(peek({ k: 0, vi: 1, glide: { k: 0, vi: 0, t: 80, axis: 'y' } })), 26);
  assert.equal(dot(peek({ k: 0, vi: 1, glide: { k: 0, vi: 0, t: PEEK.yMs, axis: 'y' } })), 27);

  // Two panels: a category glide scrolls the strip within the band; nothing
  // of it shows above row 21, at any point of the glide.
  const pw = { ...p, cols: 128 }, still = render(pw, { screen: 'peek', now, frames: {}, peek: { k: 1, vi: 0 } });
  for (const t of [0, 20, 40, 80, 150, 260]) for (const [k, from] of [[1, 0], [0, 1], [2, 0.5]]) {
    const g = render(pw, { screen: 'peek', now, frames: {}, peek: { k, vi: 0, glide: { k: from, vi: 0, t, axis: 'x' } } });
    for (let y = 0; y <= 20; y++) for (let x = 0; x < 128; x++) assert.equal(hex(g.get(x, y)), hex(still.get(x, y)), `t ${t} ${from}->${k} at ${x},${y}`);
  }

  // The bar drops away: fully dropped is the screen behind, undimmed.
  assert.ok(rowsEqual(peek({ k: 0, vi: 0, drop: PEEK.band }), render(p, { screen: 'transit', now }), 0, 31));
  f = peek({ k: 0, vi: 0, drop: 4 });
  assert.equal(hex(f.get(5, 27)), LINE.RD, 'the icons have moved down 4 rows');
  assert.equal(hex(f.get(7, 31)), '#000000', 'the underline is off the panel');

  // Raining: the radar view shows the radar, still, on the newest frame on
  // hand; missing frames leave it empty with their indicator segments dark,
  // the loaded ones lit. Conditions stay conditions (no takeover, Nov 26, 2026).
  const pr = { ...p, radar: { ...radar, on: true, frames: ['a', 'b', 'c'], ft: [now - 600, now - 300, now - 60] },
    knob: { ...p.knob, vars: [['transit', 'ticker'], ['now', '5day', 'hourly', 'radar'], ['skyline', 'seventies', 'analog'], [], []] } };
  const seg = (fr) => [59, 61, 63].map((x) => hex(fr.get(x, 0))); // 1x1 dots, 2 px apart, row 0
  f = render(pr, { screen: 'peek', now, frames: {}, peek: { k: 1, vi: 3, chosen: true } });
  assert.deepEqual(seg(f), [C.indicator, C.indicator, C.indicator], 'nothing on hand: empty radar, not the conditions layout');
  const bytes = new Uint8Array(2048).fill(2);
  f = render(pr, { screen: 'peek', now, frames: { a: bytes, b: bytes }, peek: { k: 1, vi: 3, chosen: true } });
  assert.deepEqual(seg(f), ['#6a6a6a', C.amber, C.indicator]);
  assert.notEqual(hex(f.get(0, 10)), '#000000', 'the newest frame on hand is drawn');
  f = render(pr, { screen: 'peek', now, frames: { a: bytes, b: bytes }, peek: { k: 1, vi: 0, chosen: true } });
  assert.ok(rowsEqual(f, render({ ...p, radar: { ...radar, wx } }, { screen: 'weather', now }), 0, 20), 'conditions while it rains');

  // The radar view: every kept frame from pv.radar, dry or not; the other
  // views ignore frames while it's dry (radar.on false).
  const pd = { ...p, radar: { ...radar, on: false, frames: ['a', 'b'], ft: [now - 400, now - 40] },
    pv: { ...p.pv, radar: { frames: ['a', 'b'], ft: [now - 400, now - 40] } },
    knob: { ...p.knob, vars: [['transit', 'ticker'], ['now', '5day', 'hourly', 'radar'], ['skyline'], [], []] } };
  const empty = new Uint8Array(2048);
  empty[3 * 64 + 5] = 6;
  f = render(pd, { screen: 'peek', now, frames: { a: empty, b: empty }, peek: { k: 1, vi: 3, chosen: true } });
  assert.deepEqual([61, 63].map((x) => hex(f.get(x, 0))), ['#6a6a6a', C.amber], 'the radar loop, still on the newest');
  assert.notEqual(hex(f.get(5, 3)), '#000000', 'the shoreline');
  f = render(pd, { screen: 'peek', now, frames: { a: empty, b: empty }, peek: { k: 1, vi: 0, chosen: true } });
  assert.ok(rowsEqual(f, render({ ...p, radar: { ...radar, wx } }, { screen: 'weather', now }), 0, 20), 'conditions while dry');
});

test('clock screen, seventies face: VCR digits banded by row, stripes along the bottom and up the right edge', () => {
  const t = Date.parse('2026-11-02T03:42:00Z') / 1000;  // 9:42 PM in Chicago
  const p = { now: t, tzo: -21600, screen: 'clock', cface: 'seventies', bright: 100, skyline: null };
  const f = render(p);
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  // Stripes: the inner one on rows 23-24 and columns 56-57, sunflower; the outer on row 30 and column 63, rust.
  assert.equal(hex(f.get(0, 23)), '#ffc23a');
  assert.equal(hex(f.get(56, 0)), '#ffc23a');
  assert.equal(hex(f.get(0, 30)), '#d2361a');
  assert.equal(hex(f.get(63, 0)), '#d2361a');
  // Digits: every lit pixel in rows 5-15, columns 0-52, takes its row's band.
  const bands = { 5: '#ffc23a', 9: '#ff7414', 12: '#d2361a' };
  let lit = 0;
  for (let y = 0; y < 23; y++) for (let x = 0; x <= 52; x++) {
    const c = f.get(x, y);
    if (!(c[0] || c[1] || c[2])) continue;
    lit++;
    assert.ok(y >= 5 && y <= 15, `lit outside the digit rows at ${x},${y}`);
    assert.equal(hex(c), bands[y >= 12 ? 12 : y >= 9 ? 9 : 5], `${x},${y}`);
  }
  assert.ok(lit > 100, 'the time is drawn');
  // Without cface the clock screen is still the skyline.
  assert.notEqual(hex(render({ ...p, cface: undefined }).get(0, 23)), '#ffc23a');
});

test('clock screen, big digits face: 17-row rounded digits with their ink centered, no roll; the colon pulses to 60%', () => {
  // 8:08 PM in Chicago: full-width digits at both ends.
  const t = Date.parse('2026-11-02T02:08:00Z') / 1000;
  const p = { now: t, tzo: -21600, screen: 'clock', cface: 'digits', bright: 100 };
  const inkCols = (f, y0 = 0, y1 = 31) => {
    const xs = [];
    for (let x = 0; x < f.w; x++) for (let y = y0; y <= y1; y++) { const c = f.get(x, y); if (c[0] || c[1] || c[2]) { xs.push(x); break; } }
    return xs;
  };
  const rows = (f) => { const ys = new Set(); for (let y = 0; y < 32; y++) for (let x = 0; x < f.w; x++) { const c = f.get(x, y); if (c[0] || c[1] || c[2]) ys.add(y); } return [...ys]; };
  const on = render(p, { ms: t * 1000 + 250 });
  assert.deepEqual([Math.min(...rows(on)), Math.max(...rows(on))], [7, 23], 'digits on rows 7-23');
  const xs = inkCols(on);
  assert.ok(Math.abs(xs[0] - (63 - xs[xs.length - 1])) <= 1, 'centered: as much room left as right');
  // Rounded: the 8's top-left corner pixel is off, the pixels beside and below it lit.
  assert.deepEqual([on.get(xs[0], 7)[0], on.get(xs[0] + 1, 7)[0], on.get(xs[0], 8)[0]], [0, 230, 230], 'rounded corner');
  // The colon (two 3 px square dots) stays lit: full for a second, 60% the next.
  const off = render(p, { ms: t * 1000 + 1250 });
  assert.deepEqual(inkCols(off), xs, 'the colon never goes dark');
  const colon = xs.filter((x) => { for (let y = 0; y < 32; y++) if (on.get(x, y)[0] !== off.get(x, y)[0]) return true; return false; });
  assert.equal(colon.length, 3, 'the 3 px colon');
  const lit = [];
  for (let y = 0; y < 32; y++) if (on.get(colon[0], y)[0]) lit.push(y);
  assert.equal(lit.length, 6, 'two 3 px dots');
  for (const y of lit) for (const x of colon) {
    assert.equal(on.get(x, y)[0], 230, 'full #e6e6e6');
    assert.deepEqual(off.get(x, y), [138, 138, 138], '60% of #e6e6e6');
  }
  // Only the colon changes.
  for (let x = 0; x < 64; x++) if (!colon.includes(x)) for (let y = 0; y < 32; y++) assert.deepEqual(off.get(x, y), on.get(x, y));
  // The minute changes at once: a roll in progress draws nothing different.
  for (const [ms, f] of [[250, on], [1250, off]]) {
    for (const rp of [0.25, 0.5, 0.75]) assert.deepEqual(render(p, { ms: t * 1000 + ms, nums: { 'dig.clock': { from: '8:07', p: rp } } }).px, f.px, `no roll (${ms}, ${rp})`);
  }
  assert.deepEqual(render({ ...p, cols: 128 }, { ms: t * 1000 + 250, nums: { 'dig.clock': { from: '8:07', p: 0.5 } } }).px, render({ ...p, cols: 128 }, { ms: t * 1000 + 250 }).px, 'no roll at 128');
  // Its cycle is 2 s: full through 999 ms, dim from 1000 to 1999, full again at 2000.
  for (const [ms, f] of [[999, on], [1000, off], [1999, off], [2000, on]]) assert.deepEqual(render(p, { ms: t * 1000 + ms }).px, f.px, `colon at ${ms} ms`);
  // Steady (Blinking colon off): full all second.
  assert.deepEqual(render({ ...p, steady: true }, { ms: t * 1000 + 1250 }).px, on.px, 'steady colon');
  // The digit color dims the same way.
  const mint = render({ ...p, cdig: '#2fe08a' }, { ms: t * 1000 + 1250 });
  assert.deepEqual(mint.get(colon[0], lit[0]), [28, 134, 83], '60% of #2fe08a');
  // Wide: 23-row digits on rows 4-26, a 4 px colon.
  const w = render({ ...p, cols: 128 }, { ms: t * 1000 + 250 }), wo = render({ ...p, cols: 128 }, { ms: t * 1000 + 1250 });
  assert.deepEqual([Math.min(...rows(w)), Math.max(...rows(w))], [4, 26], 'wide digits on rows 4-26');
  assert.equal(inkCols(w).filter((x) => { for (let y = 0; y < 32; y++) if (w.get(x, y)[0] !== wo.get(x, y)[0]) return true; return false; }).length, 4, 'the 4 px wide colon');
});

test('clock screen, big digits face: the drop shadow (cshd) is the time 1 px down and right, under the digits', () => {
  const t = Date.parse('2026-11-02T02:08:00Z') / 1000;
  const p = { now: t, tzo: -21600, screen: 'clock', cface: 'digits', bright: 100, cdig: '#ffb000' };
  const RUST = [168, 44, 0], lit = (c) => c[0] || c[1] || c[2];
  for (const cols of [64, 128]) {
    const q = cols === 128 ? { ...p, cols } : p;
    for (const ms of [250, 1250]) {
      const plain = render(q, { ms: t * 1000 + ms }), sh = render({ ...q, cshd: '#a82c00' }, { ms: t * 1000 + ms });
      const full = render(q, { ms: t * 1000 + 250 });
      let shadow = 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < cols; x++) {
        const c = sh.get(x, y);
        // The digits are untouched (the colon still dims on its own).
        if (lit(plain.get(x, y))) assert.deepEqual(c, plain.get(x, y), `digit pixel ${x},${y}`);
        // Elsewhere: rust exactly where the time, moved 1 px down and right, has ink (the colon's at full shape, even while it's dim).
        else {
          const under = x > 0 && y > 0 && lit(full.get(x - 1, y - 1));
          assert.deepEqual(c, under ? RUST : [0, 0, 0], `shadow pixel ${x},${y}`);
          if (under) shadow++;
        }
      }
      assert.ok(shadow > 40, 'a shadow was drawn');
    }
  }
  // 64: the shadow reaches one row below the digits (row 24) and one column right of them.
  const sh = render({ ...p, cshd: '#a82c00' }, { ms: t * 1000 + 250 });
  const rowLit = (y) => { for (let x = 0; x < 64; x++) if (lit(sh.get(x, y))) return true; return false; };
  assert.deepEqual([rowLit(6), rowLit(7), rowLit(24), rowLit(25)], [false, true, true, false]);
  // Day/date ignores it.
  const dd = { ...p, cface: 'daydate' };
  assert.deepEqual(render({ ...dd, cshd: '#a82c00' }, { ms: t * 1000 }).px, render(dd, { ms: t * 1000 }).px, 'day/date has no shadow');
});

test('clock screen, day/date face: weekday, time with AM/PM, date, each centered', () => {
  const t = Date.parse('2026-11-04T16:07:00Z') / 1000;  // Wednesday 10:07 AM in Chicago
  const p = { now: t, tzo: -21600, screen: 'clock', cface: 'daydate', bright: 100 };
  const f = render(p);
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const lit = (y0, y1) => { const xs = []; for (let x = 0; x < 64; x++) for (let y = y0; y <= y1; y++) if (f.get(x, y)[0]) { xs.push(x); break; } return xs; };
  const span = (xs) => [xs[0], xs[xs.length - 1]];
  // Lines on rows 1-5 (weekday), 9-21 (time), 24-30 (date); nothing between.
  for (const y of [0, 6, 7, 8, 22, 23, 31]) assert.equal(lit(y, y).length, 0, `row ${y} empty`);
  const [d0, d1] = span(lit(1, 5));
  assert.ok(Math.abs(d0 - (63 - d1)) <= 1, 'WEDNESDAY centered');
  const [n0, n1] = span(lit(24, 30));
  assert.ok(Math.abs(n0 - (63 - n1)) <= 1, 'NOV 4 centered');
  // The time and AM/PM centered as a pair; AM is dim and two columns after the digits.
  const [t0, t1] = span(lit(9, 21));
  assert.ok(Math.abs(t0 - (63 - t1)) <= 1, 'time + AM centered');
  assert.equal(hex(f.get(t1, 21)), '#555555', 'AM/PM at the right, on the digits\' bottom row');
  const digitsEnd = Math.max(...lit(9, 16));
  assert.equal(lit(17, 21).filter((x) => x > digitsEnd && x < digitsEnd + 3).length, 0, 'a two-column gap before AM');
});

test('clock faces: localDate matches the calendar (weekday, month, day, time) across years and offsets', () => {
  const { localDate } = require('./render');
  for (const iso of ['1970-01-01T00:00:00Z', '2000-02-29T12:34:56Z', '2026-11-02T03:42:37Z', '2026-12-31T23:59:59Z', '2028-02-29T05:00:00Z', '2100-03-01T00:00:00Z']) {
    for (const tzo of [0, -21600, -18000, 19800]) {
      const t = Date.parse(iso) / 1000, d = new Date((t + tzo) * 1000);
      assert.deepEqual(localDate(t, tzo), { wd: d.getUTCDay(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes(), s: d.getUTCSeconds() }, `${iso} ${tzo}`);
    }
  }
});

test('clock screen, day/night face: lit where the sun is up, dark on the far side, Chicago marked', () => {
  const { subsolar } = require('./sun');
  const t = Date.parse('2026-11-01T18:00:00Z') / 1000, sun = subsolar(t);
  const p = { now: t, tzo: -21600, screen: 'clock', cface: 'daynight', bright: 100, dn: { dec: Math.round(sun.dec * 10), lon: Math.round(sun.lon * 10), t, here: [16, 7] } };
  const f = render(p);
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  assert.equal(hex(f.get(16, 7)), '#ffffff', 'Chicago');
  assert.equal(hex(f.get(10, 14)), '#1e4f80', 'the Pacific off Mexico at noon: day sea');
  const { WORLD, WORLD_PALETTE } = require('./world');
  const day = WORLD_PALETTE[WORLD[10][50]];
  const night = [1, 3, 5].map((i, k) => Math.floor(parseInt(day.slice(i, i + 2), 16) * [104, 116, 140][k] / 256));
  assert.deepEqual(f.get(50, 10), night, 'Asia at midnight: its land color, dimmed toward blue');
  assert.equal(WORLD[18][47], '.');
  assert.equal(hex(f.get(47, 18)), '#000000', 'the Indian Ocean at midnight: night sea is black');
});

test('clock screen, day/night face: the date drops its weekday rather than run into the time', () => {
  const { measure } = require('./render');
  const at = (iso) => { const t = Date.parse(iso) / 1000; return render({ now: t, tzo: -21600, screen: 'clock', cface: 'daynight', bright: 100 }); };
  const litCol = (f, x) => [26, 27, 28, 29, 30, 31].some((y) => f.get(x, y).some((v) => v > 0));
  // WED JAN 10 starts at column 27, right against 12:00 AM (ending on 26).
  assert.equal(64 - measure('small', 'WED JAN 10'), 27);
  const midnight = at('2029-01-10T06:00:00Z');
  for (let x = 27; x < 64 - measure('small', 'JAN 10'); x++) assert.ok(!litCol(midnight, x), `12:00 AM: column ${x} clear (no WED)`);
  assert.ok(litCol(at('2029-01-10T15:00:00Z'), 27), '9:00 AM: room for WED, kept');
  const sunday = at('2029-01-14T06:58:00Z'); // 12:58 AM, SUN JAN 14: two blank columns, kept
  assert.ok(litCol(sunday, 26) && !litCol(sunday, 27) && !litCol(sunday, 28) && litCol(sunday, 29), 'SUN kept two columns clear');
});

test('clock screen, gradient face: the colors move slowly with the clock, the giant time is knocked out', () => {
  const t = Date.parse('2026-11-02T01:15:00Z') / 1000;
  const p = { now: t, tzo: -21600, screen: 'clock', cface: 'gradient', bright: 100 };
  const a = render(p, { ms: t * 1000 }), b = render(p, { ms: t * 1000 + 60000 });
  assert.notDeepEqual(a.get(0, 0), b.get(0, 0), 'the gradient drifts');
  assert.deepEqual(render(p, { ms: t * 1000 + 3600000 }).get(0, 0), a.get(0, 0), 'and comes round in an hour');
  // 7:15 in 12 x 30 block digits: lots of unlit pixels, rows 1-30.
  let dark = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) { const c = a.get(x, y); if (!(c[0] || c[1] || c[2])) dark++; }
  assert.ok(dark > 400, `the time is cut out (${dark} unlit)`);
  for (let x = 0; x < 64; x++) assert.ok(a.get(x, 0).some((v) => v > 0) && a.get(x, 31).some((v) => v > 0), 'rows 0 and 31 stay lit');
  // Inverted: exactly those unlit pixels are lit, in the gradient's own colors; the rest is black.
  const inv = render({ ...p, ginv: true }, { ms: t * 1000 });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
    const c = a.get(x, y), d = inv.get(x, y);
    if (c[0] || c[1] || c[2]) assert.deepEqual(d, [0, 0, 0], `${x},${y} black`);
    else assert.ok(d.some((v) => v > 0), `${x},${y} lit`);
  }
  for (const [x, y] of [[0, 0], [63, 0], [0, 31], [63, 31]]) assert.ok(a.get(x, y).some((v) => v > 0), `corner ${x},${y} lit`);
});
