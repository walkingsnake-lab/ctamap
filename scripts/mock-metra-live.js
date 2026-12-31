#!/usr/bin/env node
'use strict';
// How Metra's live results could show (design spec §5, "Metra"): options for
// marking a tracked train and a late one on the halves and the 64, which
// lost their live cue with the countdown (Dec 6, 2026), then the whole set
// with the proposed pair. Not in draw.js. Times are Rogers Park's, Clybourn's
// and Ogilvie's from Metra's schedule for Tue Jan 5, 2027; every delay and
// cancellation is made up.
//   node scripts/mock-metra-live.js            -> docs/board/mockups/metra-live/sheet*.png
//   node scripts/mock-metra-live.js <outdir>   -> every frame as its own PNG

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const D = require('../server/board/render');
const { Frame } = require('../server/board/raster');
const { measure } = require('../server/board/fonts');
const { parseCtaTime, tzOffset } = require('../server/board/time');
const G = require('../server/board/glyphs');

const OUT = path.join(__dirname, '..', 'docs', 'board', 'mockups', 'metra-live');
const EACH = process.argv[2] || null;
const C = D.C;
const CUT = String.fromCodePoint(G.CUT), TO = String.fromCodePoint(G.TO);
const HALVES = [[0, 61], [66, 127]];
const LINE = { 'UP-N': '#008000', 'UP-NW': '#ffe600', 'UP-W': '#fe8d81' };
const at = (hm) => parseCtaTime(`2027-01-05T${hm}:00`);
const PM = (s) => { const [h, m] = s.split(':'); return at(`${String(+h + 12).padStart(2, '0')}:${m}`); };
const w = (s) => measure('small', s);
const rtext = (f, s, x1, base, col) => f.text('small', s, x1 - w(s) + 1, base, col);
const scale = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const clock = (t) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }).format(new Date(t * 1000)).replace(/\s?[AP]M/i, '');

// opt.live: how a tracked train is told from a scheduled one in a column:
//   'none' (as built), 'amber' (its time in amber), 'grey' (scheduled times
//   grey, tracked white), 'mark' (the ticker's signal icon at the right).
// opt.late: a train 6+ min late in a column: 'time' (as built: the expected
//   time in red), 'plus' (that and a red +N at the right), 'sched' (the
//   scheduled time stays white, red +N).
// opt.order: 'time' (as built: time, then destination) or 'dest' (as the 'L'
//   rows: destination, then the time at the right edge, a +N before it).
// opt.gap: as built, a terminus's home-stop rows hold 5 px for a five-digit
//   time between the block and the time; without it the time sits 2 px clear.
const BUILT = { live: 'none', late: 'time', order: 'time', gap: true };
const PICK = { live: 'amber', late: 'plus', order: 'time' };   // Dec 30: 1B and 2B decided, the gap closed
const SWAP = { ...PICK, order: 'dest' };
const MARK = ['###..', '...#.', '##..#', '..#.#', '#.#.#'];

const isLate = (m, r) => m.rt === 'live' && !r.x && !r.sk && r.late >= 6;
const tracked = (m, r) => m.rt === 'live' && !r.s;
function timeCol(m, r, opt) {
  if (r.x || r.sk) return C.sch;
  if (isLate(m, r)) return opt.late === 'sched' ? C.label : C.red;
  if (opt.live === 'amber') return tracked(m, r) ? C.amber : C.label;
  if (opt.live === 'grey') return tracked(m, r) ? C.label : C.sch;
  return C.label;
}
const timeText = (m, r, opt) => clock(isLate(m, r) && opt.late === 'sched' ? r.t - r.late * 60 : r.t);
function fit(str, px) {
  if (w(str) <= px) return str;
  for (let n = str.length - 1; n > 0; n--) { const c = str.slice(0, n).trimEnd() + CUT; if (w(c) <= px) return c; }
  return '';
}

// The 'L' order: name from the left, time at the right edge, +N before it.
// Every row reads the same way: block, destination, then a red +N (or the
// day, grey, over 12 hours off) just left of the departure time.
function columnDest(f, m, rows, x0, x1, opt, now) {
  const nx = x0 + (m.blk ? 5 : 0);
  rows.forEach((r, i) => {
    const base = 13 + i * 6, dead = r.x || r.sk;
    if (m.blk) f.fill(x0, base - 5, 3, 5, r.c);
    const t = clock(r.t), tl = x1 - w(t) + 1;
    const tag = dead ? null : isLate(m, r) ? [`+${r.late}`, C.red] : dayOf(r, now) ? [dayOf(r, now), C.sch] : null;
    if (r.arr != null) {
      // One panel to a home stop: the departure and its tag from the left,
      // ARR and the arrival at the right edge. 12:49 +12 ARR 12:59 just fits.
      const x = f.text('small', t, x0, base, timeCol(m, r, opt));
      if (r.x || r.sk) { f.text('small', r.x ? 'CANCELED' : 'NO STOP', x + 3, base, C.sch); return; }
      if (tag) f.text('small', tag[0], x + 2, base, tag[1]);
      const at = clock(r.arr);
      rtext(f, at, x1, base, timeCol(m, r, opt));
      rtext(f, 'ARR', x1 - w(at) - 2, base, C.dimHead);
      return;
    }
    rtext(f, t, x1, base, timeCol(m, r, opt));
    if (dead) { f.text('small', r.x ? 'CANCELED' : 'NO STOP', nx, base, C.sch); return; }
    if (tag) rtext(f, tag[0], tl - 4, base, tag[1]);
    f.text('small', fit(r.d, (tag ? tl - 3 - w(tag[0]) - 2 : tl - 1) - nx), nx, base, C.label);
  });
}
// A name is cut to fit, never swapped for a shorter one: the same train reads
// the same on every row (Jake, Dec 31).
const dayOf = (r, now) => (r.t - now > 12 * 3600 ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short' }).format(new Date(r.t * 1000)).toUpperCase() : null);

function column(f, m, rows, x0, x1, opt, now) {
  if (opt.order === 'dest') return columnDest(f, m, rows, x0, x1, opt, now);
  const tx = x0 + (m.blk ? 5 : 0);
  const nx = tx + Math.max(0, ...rows.map((r) => w(timeText(m, r, opt)))) + 4;
  rows.forEach((r, i) => {
    const base = 13 + i * 6;
    if (m.blk) f.fill(x0, base - 5, 3, 5, r.c);
    f.text('small', timeText(m, r, opt), tx, base, timeCol(m, r, opt));
    if (r.x || r.sk) { f.text('small', r.x ? 'CANCELED' : 'NO STOP', nx, base, C.sch); return; }
    const plus = isLate(m, r) && opt.late !== 'time' ? `+${r.late}` : null;
    const mark = !plus && opt.live === 'mark' && tracked(m, r) && !isLate(m, r);
    // A +N or the mark sits at the right edge, the name 1 px clear of it.
    const room = x1 - nx + 1 - (plus ? w(plus) + 1 : mark ? 6 : 0);
    if (r.arr != null) {
      const ax = f.text('small', 'ARR', nx, base, C.dimHead) + 2;
      f.text('small', clock(r.arr), ax, base, timeCol(m, r, opt));
    } else f.text('small', fit(r.d, room), nx, base, C.label);
    if (plus) rtext(f, plus, x1, base, C.red);
    if (mark) MARK.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') f.fill(x1 - 4 + x, base - 5 + y, 1, 1, C.amber); }));
  });
}
// Destination first has no clock on any layout (Jake, Dec 31): beside a
// column of departure times it reads as one more.
function stationLine(f, m, now, fitClock, noClock = false) {
  let x = f.text('small', m.stn.name, 0, 32, C.dimHead);
  for (const l of m.stn.lines) x = f.text('small', l.n, x + 2, 32, scale(l.c, 0.7));
  if (noClock) return;
  if (fitClock && x + 2 > f.w - w('12:59')) return;
  rtext(f, clock(now), f.w - 1, 32, C.dimHead);
}
// Two panels at a terminus, destination first: [line] destination [+N]
// departure [ARR arrival] countdown. The clock times end on column 108 with
// the countdown (1h23 at its widest) clear of them.
function terminusDest(f, m, rows, now, opt) {
  rows.slice(0, 4).forEach((r, i) => {
    const base = 13 + i * 6, late = isLate(m, r), dead = r.x || r.sk;
    const tc = dead ? C.sch : late ? C.red : C.label;
    let nx = 23, tr = 108;
    if (m.home) {
      nx = 5; tr = 75;
      f.fill(0, base - 5, 3, 5, r.c);
      if (!dead) { rtext(f, clock(r.arr), 108, base, late ? C.red : C.label); f.text('small', 'ARR', 79, base, C.dimHead); }
    } else f.text('small', r.ln, 0, base, r.c);
    const tl = tr - w(clock(r.t)) + 1;
    rtext(f, clock(r.t), tr, base, tc);
    if (dead) { f.text('small', r.x ? 'CANCELED' : 'NO STOP', nx, base, C.sch); return; }
    const plus = late ? `+${r.late}` : null;
    if (plus) rtext(f, plus, tl - 4, base, C.red);
    f.text('small', fit(r.d, (plus ? tl - 5 - w(plus) : tl - 1) - nx), nx, base, C.label);
    const min = Math.floor((r.t - now) / 60), day = dayOf(r, now);
    const right = day || (min < 1 ? 'DUE' : min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min}m`);
    rtext(f, right, 127, base, !day && tracked(m, r) ? C.amber : C.sch);
  });
}
function draw(m, now, opt) {
  const wide = m.mode !== 'one';
  const f = new Frame(wide ? 128 : 64, 32);
  const rows = m.rows.filter((r) => r.t >= now).sort((a, b) => a.t - b.t);
  if (m.mode === 'station') {
    HALVES.forEach(([x0, x1], h) => {
      f.text('small', m.halves[h], x0, 6, C.head);
      const half = rows.filter((r) => r.h === h).slice(0, 3);
      if (!half.length) f.text('small', 'NO TRAINS', x0 + Math.floor((x1 - x0 + 1 - w('NO TRAINS')) / 2), 19, C.noTrains);
      column(f, m, half, x0, x1, opt, now);
    });
    // The 'L' split's line (GUTTER_X): with times at the inside edge the
    // halves need it, or a time reads into the other half's name.
    if (opt.order === 'dest') f.fill(63, 0, 1, 26, C.divider);
    stationLine(f, m, now, false, opt.order === 'dest');
  } else if (m.mode === 'one') {
    f.text('small', m.label, 0, 6, C.head);
    column(f, m, rows.slice(0, 3), 0, 63, opt, now);
    stationLine(f, m, now, true, opt.order === 'dest');
  } else {
    const hx = f.text('small', m.stn.name, 0, 6, C.head);
    if (m.home) f.text('small', `${TO} ${m.home}`, hx + 2, 6, C.dimHead);
    if (opt.order !== 'dest') rtext(f, clock(now), 127, 6, C.head);
    if (opt.order === 'dest') terminusDest(f, m, rows, now, opt);
    const shown = opt.order === 'dest' ? [] : rows.slice(0, 4), swap = false;
    const tw = Math.max(0, ...shown.map((r) => w(clock(r.t))));
    shown.forEach((r, i) => {
      const base = 13 + i * 6, late = isLate(m, r);
      const tc = r.x ? C.sch : late ? C.red : C.label;   // the countdown carries live here, as built
      let nx = 27;
      // Swapped: the departure right-aligned before ARR (home stop), or
      // before the countdown's widest (1h23).
      const tr = m.home ? 66 : 108;
      if (m.home) {
        f.fill(0, base - 5, 3, 5, r.c);
        if (swap) { nx = 5; rtext(f, clock(r.t), tr, base, tc); }
        else if (opt.gap) rtext(f, clock(r.t), 23, base, tc);
        else { nx = 5 + tw + 4; f.text('small', clock(r.t), 5, base, tc); }
      } else {
        f.text('small', r.ln, 0, base, r.c);
        nx = swap ? 23 : 44;
        rtext(f, clock(r.t), swap ? tr : 40, base, tc);
      }
      if (r.x) { f.text('small', 'CANCELED', nx, base, C.sch); return; }
      const min = Math.floor((r.t - now) / 60);
      const right = min < 1 ? 'DUE' : min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min}m`;
      const plus = late ? `+${r.late}` : null;
      const tl = tr - w(clock(r.t)) + 1;
      if (swap && plus && !m.home) rtext(f, plus, tl - 4, base, C.red);
      const end = f.text('small', fit(r.d, swap ? tl - 2 - nx - (plus && !m.home ? w(plus) + 2 : 0) : m.home ? 66 - nx : 128 - w(right) - nx - 2 - (plus ? w(plus) + 2 : 0)), nx, base, C.label);
      if (m.home) {
        const ax = f.text('small', clock(r.arr), f.text('small', 'ARR', 70, base, C.dimHead) + 2, base, late ? C.red : C.label);
        // New: +N here too, where it stays 2 px clear of the countdown.
        if (plus && opt.late !== 'time' && ax + 1 + w(plus) + 2 <= 128 - w(right)) f.text('small', plus, ax + 1, base, C.red);
      } else if (plus && !swap) f.text('small', plus, end + 1, base, C.red);
      rtext(f, right, 127, base, tracked(m, r) ? C.amber : C.sch);
    });
  }
  if (m.rt === 'stale') f.fill(0, 0, f.w, 1, C.red);
  return f;
}

// ---- data. row(line, scheduled time, destination, {late, live, x, sk, arr})
const row = (ln, hm, d, { late = 0, live = false, x = 0, sk = 0, arr = null, h } = {}) => ({
  ln, c: LINE[ln], t: PM(hm) + late * 60, s: live ? 0 : 1, d, late, ...(x ? { x: 1 } : {}), ...(sk ? { sk: 1 } : {}),
  ...(arr ? { arr: PM(arr) + late * 60 } : {}), ...(h == null ? {} : { h }),
});
const UPN = [{ n: 'UP-N', c: LINE['UP-N'] }];
const both = (i, o) => [...i.map((r) => ({ ...r, h: 0 })), ...o.map((r) => ({ ...r, h: 1 }))];
const stn = (name, lines, i, o, extra = {}) => ({ rt: 'live', mode: 'station', halves: ['INBOUND', 'OUTBOUND'], blk: lines.length > 1 ? 1 : 0, stn: { name, lines }, rows: both(i, o), ...extra });
const one = (label, rows, extra = {}) => ({ rt: 'live', mode: 'one', blk: 0, label, stn: { name: 'ROGERS PARK', lines: UPN }, rows, ...extra });
const L = { live: true };
const N = PM('5:12');

const onTime = stn('ROGERS PARK', UPN,
  [row('UP-N', '5:25', 'CHICAGO', L), row('UP-N', '5:55', 'CHICAGO', L), row('UP-N', '6:25', 'CHICAGO')],
  [row('UP-N', '5:22', 'KENOSHA', L), row('UP-N', '5:30', 'HIGHLAND PK', { ...L, late: 2 }), row('UP-N', '5:52', 'KENOSHA')]);
const oneLate = stn('ROGERS PARK', UPN,
  [row('UP-N', '5:25', 'CHICAGO', { ...L, late: 12 }), onTime.rows[1], onTime.rows[2]],
  onTime.rows.slice(3));
const bad = stn('ROGERS PARK', UPN,
  [row('UP-N', '5:25', 'CHICAGO', { ...L, late: 34 }), row('UP-N', '5:55', 'CHICAGO', { ...L, late: 22 }), row('UP-N', '6:25', 'CHICAGO')],
  [row('UP-N', '5:22', 'KENOSHA', { x: 1 }), row('UP-N', '5:30', 'HIGHLAND PK', { ...L, late: 18 }), row('UP-N', '5:52', 'KENOSHA')]);
const skip = stn('ROGERS PARK', UPN, onTime.rows.slice(0, 3), [onTime.rows[3], row('UP-N', '5:30', 'HIGHLAND PK', { ...L, sk: 1 }), onTime.rows[5]]);
const cly = stn('CLYBOURN', [...UPN, { n: 'UP-NW', c: LINE['UP-NW'] }],
  [row('UP-NW', '5:37', 'CHICAGO', L), row('UP-N', '5:39', 'CHICAGO', { ...L, late: 12 }), row('UP-NW', '5:48', 'CHICAGO', L)],
  [row('UP-NW', '5:15', 'DES PLNS', L), row('UP-N', '5:18', 'HIGHLAND PK', L), row('UP-NW', '5:30', 'MCHENRY')]);
const otc = { rt: 'live', mode: 'terminus', stn: { name: 'CHICAGO OTC', lines: [] }, home: null, rows: [
  row('UP-NW', '5:15', 'HARVARD'), row('UP-NW', '5:22', '', { x: 1 }), row('UP-W', '5:15', 'LA FOX', { ...L, late: 11 }), row('UP-N', '5:32', 'KENOSHA')] };
const otcHome = { ...otc, home: 'ROGERS PARK', rows: [
  row('UP-N', '5:32', 'KENOSHA', { arr: '5:52' }), row('UP-N', '5:40', 'HIGHLAND PK', { ...L, late: 9, arr: '6:00' }),
  row('UP-N', '6:02', 'KENOSHA', { arr: '6:22' }), row('UP-N', '6:32', 'WAUKEGAN', { arr: '6:52' })] };
const otc64 = { ...one('OUTBOUND', otc.rows), blk: 1, stn: { name: 'CHICAGO OTC', lines: [] } };
const home64 = { ...one(`${TO} ROGERS PARK`, otcHome.rows), stn: { name: 'CHICAGO OTC', lines: [] } };

// One train, the 5:52 to Kenosha, on a 64 from before it leaves Ogilvie (5:32).
const HP = 'HIGHLAND PK', K = 'KENOSHA';
const life = [
  ['5:25', one('OUTBOUND', [row('UP-N', '5:30', HP, L), row('UP-N', '5:52', K), row('UP-N', '6:00', HP)])],
  ['5:34', one('OUTBOUND', [row('UP-N', '5:52', K, L), row('UP-N', '6:00', HP), row('UP-N', '6:22', K)])],
  ['5:41', one('OUTBOUND', [row('UP-N', '5:52', K, { ...L, late: 3 }), row('UP-N', '6:00', HP, L), row('UP-N', '6:22', K)])],
  ['5:46', one('OUTBOUND', [row('UP-N', '5:52', K, { ...L, late: 12 }), row('UP-N', '6:00', HP, { ...L, late: 10 }), row('UP-N', '6:22', K)])],
  ['5:51', one('OUTBOUND', [row('UP-N', '5:52', K, { ...L, late: 12 }), row('UP-N', '6:00', HP, { ...L, late: 10 }), row('UP-N', '6:22', K)], { rt: 'stale' })],
];

// ---- 3B at its worst: real stations and times, made-up delays
const D1 = (d, hm, ln, dest, o = {}) => ({ ...row(ln, '1:00', dest, o), t: parseCtaTime(`${d}T${hm}:00`) + (o.late || 0) * 60, ...(o.arr ? { arr: parseCtaTime(`${d}T${o.arr}:00`) + (o.late || 0) * 60 } : {}) });
Object.assign(LINE, { BNSF: '#29c233', 'MD-N': '#cc5500', 'MD-W': '#f1ad0e', NCS: '#9785bc', HC: '#b4643c', SWS: '#3f7af0', RI: '#e02400' });
const T5 = '2027-01-05', on = (hm, d = T5) => parseCtaTime(`${d}T${hm}:00`);
const LN = (...n) => n.map((x) => ({ n: x, c: LINE[x] }));
const w1 = stn('CLYBOURN', LN('UP-N', 'UP-NW'),
  [D1(T5, '11:09', 'UP-NW', 'CHICAGO', { ...L, late: 12 }), D1(T5, '11:39', 'UP-N', 'CHICAGO', { ...L, late: 14 }), D1(T5, '12:09', 'UP-NW', 'CHICAGO')],
  [D1(T5, '11:18', 'UP-N', 'WAUKEGAN', { ...L, late: 11 }), D1(T5, '11:40', 'UP-NW', 'CRYSTAL LK', L), D1(T5, '12:18', 'UP-N', 'KENOSHA')]);
const w2 = stn('WESTERN AVE', LN('MD-N', 'MD-W', 'NCS'),
  [D1(T5, '17:20', 'MD-W', 'CHICAGO', L), D1(T5, '17:26', 'MD-N', 'CHICAGO', { ...L, late: 7 }), D1(T5, '17:51', 'MD-W', 'CHICAGO')],
  [D1(T5, '17:17', 'MD-N', 'LIBERTYVL', L), D1(T5, '17:22', 'MD-W', 'BIG TIMBER', { ...L, late: 8 }), D1(T5, '17:29', 'NCS', 'ANTIOCH', L)]);
const w3 = stn('ROGERS PARK', UPN,
  [D1('2027-01-06', '00:20', 'UP-N', 'CHICAGO', L), D1('2027-01-06', '05:32', 'UP-N', 'CHICAGO'), D1('2027-01-06', '06:02', 'UP-N', 'CHICAGO')],
  [D1(T5, '23:52', 'UP-N', 'KENOSHA', { x: 1 }), D1('2027-01-06', '00:55', 'UP-N', 'WAUKEGAN'), D1('2027-01-06', '05:52', 'UP-N', 'KENOSHA')]);
const w4 = stn('LEMONT', LN('HC'), [D1('2027-01-11', '06:10', 'HC', 'CHICAGO'), D1('2027-01-11', '06:50', 'HC', 'CHICAGO'), D1('2027-01-11', '07:25', 'HC', 'CHICAGO')], []);
const w5 = { rt: 'live', mode: 'terminus', stn: { name: 'CHICAGO UNION STATION', lines: [] }, home: null, rows: [
  D1(T5, '17:14', 'MD-N', 'FOX LAKE', L), D1(T5, '17:15', 'HC', 'JOLIET'), D1(T5, '17:08', 'BNSF', 'AURORA', { ...L, late: 9 }), D1(T5, '17:20', 'NCS', 'ANTIOCH')] };
const w6 = { rt: 'live', mode: 'terminus', stn: { name: 'AURORA', lines: [] }, home: null, rows: [
  D1(T5, '11:20', 'BNSF', 'CHICAGO UNION STA', { ...L, late: 13 }), D1(T5, '12:20', 'BNSF', 'CHICAGO UNION STA'), D1(T5, '13:20', 'BNSF', 'CHICAGO UNION STA'), D1(T5, '14:20', 'BNSF', 'CHICAGO UNION STA')] };
const w7 = { ...w6, home: 'NAPERVILLE', rows: w6.rows.map((r) => ({ ...r, d: 'CHICAGO', arr: r.t + 780 })) };
const w8 = { ...otcHome, rows: [otcHome.rows[0], row('UP-N', '5:40', 'HIGHLAND PK', { ...L, late: 14, arr: '6:00' }), { ...otcHome.rows[2], x: 1 }, otcHome.rows[3]] };
const cus64 = { ...one('OUTBOUND', w5.rows), blk: 1, stn: { name: 'UNION STA', lines: [] } };
const w64 = one('OUTBOUND', [D1(T5, '11:52', 'UP-N', 'WAUKEGAN', { ...L, late: 16 }), D1(T5, '12:52', 'UP-N', 'KENOSHA'), D1('2027-01-06', '01:35', 'UP-N', 'WAUKEGAN')]);
const h64 = { ...one(`${TO} ROGERS PARK`, [D1(T5, '12:32', 'UP-N', '', { ...L, late: 14, arr: '12:52' }), D1(T5, '14:32', 'UP-N', '', { arr: '14:52' }), D1('2027-01-06', '01:35', 'UP-N', '', { arr: '01:55' })]), stn: { name: 'CHICAGO OTC', lines: [] } };
const x64 = { ...one(`${TO} ROGERS PARK`, [row('UP-N', '5:32', '', { x: 1, arr: '5:52' }), row('UP-N', '5:40', '', { ...L, arr: '6:00' }), row('UP-N', '6:02', '', { arr: '6:22' })]), stn: { name: 'CHICAGO OTC', lines: [] } };
const FINAL = [
  ['b-station', oneLate, N], ['b-two-lines', cly, N], ['b-bad-evening', bad, N], ['b-skips', skip, N], ['b-stale', { ...oneLate, rt: 'stale' }, N],
  ['b-nokey', { ...onTime, rt: 'nokey' }, N], ['b-terminus', otc, N], ['b-terminus-home', w8, N], ['b-64-terminus', otc64, N], ['b-64-home', home64, N],
  ['w-clybourn-late', w1, on('11:14')], ['w-western', w2, on('17:12')], ['w-midnight', w3, on('23:48')], ['w-weekend', w4, on('10:00', '2027-01-09')],
  ['w-union', w5, on('17:12')], ['w-aurora', w6, on('11:25')], ['w-aurora-home', w7, on('11:25')],
  ['w-64-union', cus64, on('17:12')], ['w-64-late', w64, on('11:58')], ['w-64-home', h64, on('12:30')], ['w-64-home-x', x64, N],
  ...life.map(([t, m], i) => [`b-life-${i + 1}`, m, PM(t)]),
].map(([id, m, now]) => [id, m, now, SWAP]);

const F = [
  ['live-0-built', onTime, N, BUILT], ['live-1-amber', onTime, N, { ...BUILT, live: 'amber' }],
  ['live-2-grey', onTime, N, { ...BUILT, live: 'grey' }], ['live-3-mark', onTime, N, { ...BUILT, live: 'mark' }],
  ['late-0-built', oneLate, N, { live: 'amber', late: 'time' }], ['late-1-plus', oneLate, N, PICK], ['late-2-sched', oneLate, N, { live: 'amber', late: 'sched' }],
  ['set-station', oneLate, N, PICK], ['set-two-lines', cly, N, PICK], ['set-bad-evening', bad, N, PICK], ['set-skips', skip, N, PICK],
  ['set-stale', { ...oneLate, rt: 'stale' }, N, PICK], ['set-terminus', otc, N, PICK], ['set-terminus-home', otcHome, N, PICK],
  ['set-64-terminus', otc64, N, PICK], ['set-64-home', home64, N, PICK],
  ['order-station', oneLate, N, SWAP], ['order-two-lines', cly, N, SWAP], ['order-bad-evening', bad, N, SWAP],
  ['order-terminus', otc, N, SWAP], ['order-terminus-home', otcHome, N, SWAP], ['order-64', life[3][1], PM('5:46'), SWAP], ['order-64-terminus', otc64, N, SWAP],
  ...life.map(([t, m], i) => [`life-${i + 1}`, m, PM(t), PICK]),
];

// The 'as built' drawing here must be draw.js's own, pixel for pixel.
for (const [id, m, now] of F.filter(([, m]) => !m.rows.some((r) => r.sk))) {
  const cols = m.mode === 'one' ? 64 : 128;
  const p = { v: 1, now, tzo: tzOffset(now), screen: 'transit', bright: 100, tv: 'metra', stn: 'metra', rows: [], ticker: [], wx: null, warn: null, metra: m, ...(cols === 128 ? { cols } : {}) };
  const a = D.renderMetra(p, now), b = draw(m, now, BUILT);
  for (let y = 0; y < 32; y++) for (let x = 0; x < cols; x++) assert.deepEqual([...b.get(x, y)], [...a.get(x, y)], `${id} at ${x},${y}`);
}

// The 'L' split beside it, drawn by draw.js: Belmont, made-up times.
const lRow = (ln, lbl, h, mins) => ({ ln, lbl, h, t: mins.map((x) => N + x * 60), s: mins.map(() => 0) });
const lSplit = D.render({ v: 1, now: N, tzo: tzOffset(N), screen: 'transit', bright: 100, cols: 128, view: 'split', halves: ['INBOUND', 'OUTBOUND'], header: null, ticker: [], wx: null, warn: null, stale: 0,
  rows: [lRow('RD', '95TH', 0, [3, 9, 15]), lRow('BR', 'LOOP', 0, [2, 8, 16]), lRow('PR', 'LOOP', 0, [6, 18]), lRow('RD', 'HOWARD', 1, [1, 7, 13]), lRow('BR', 'KIMBALL', 1, [4, 11]), lRow('PR', 'LINDEN', 1, [5, 17])] }, { screen: 'transit', now: N });

const panel = (fr) => { const q = new Frame(fr.w, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < fr.w; x++) q.set(x, y, [...fr.get(x, y)].map((v) => v & 0xf8)); return q; };
const frames = new Map([['order-l', panel(lSplit)], ...[...F, ...FINAL].map(([id, m, now, opt]) => [id, panel(draw(m, now, opt))])]);
if (EACH) {
  fs.mkdirSync(EACH, { recursive: true });
  for (const [id, fr] of frames) fs.writeFileSync(path.join(EACH, `${id}.png`), fr.toPNG(10));
  console.log(`wrote ${frames.size} frames to ${EACH}`);
  return;
}
// Sheets: rows of [label, frame id], two wide frames or four 64s across.
function sheet(name, items) {
  const GAP = 6, TH = 8, W2 = 2 * 128 + 3 * GAP;
  const place = [];
  let x = GAP, y = GAP;
  for (const [label, id] of items) {
    const fr = frames.get(id);
    if (x + fr.w + GAP > W2) { x = GAP; y += TH + 32 + GAP; }
    place.push([label, fr, x, y]);
    x += fr.w + GAP;
  }
  const s = new Frame(W2, y + TH + 32 + GAP);
  for (const [label, fr, ox, oy] of place) {
    s.text('small', label.toUpperCase(), ox, oy + 5, '#808080');
    for (let j = 0; j < 32; j++) for (let i = 0; i < fr.w; i++) { const p = fr.get(i, j); s.set(ox + i, oy + TH + j, p[0] || p[1] || p[2] ? p : [5, 5, 5]); }
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), s.toPNG(6, [0, 0, 0]));
}
sheet('sheet-options.png', [
  ['1A as built: no live sign', 'live-0-built'], ['1B live in amber (picked)', 'live-1-amber'], ['1C scheduled in grey', 'live-2-grey'], ['1D signal icon', 'live-3-mark'],
  ['2A as built: expected in red', 'late-0-built'], ['2B with +N (picked)', 'late-1-plus'], ['2C scheduled, +N', 'late-2-sched'], ["For reference: the 'L' split", 'order-l'],
  ['3A time first', 'set-station'], ['3B destination first (picked)', 'b-station'],
]);
sheet('sheet.png', [
  ['Station, one late', 'b-station'], ['Two lines', 'b-two-lines'], ['Bad evening', 'b-bad-evening'], ['Not stopping here', 'b-skips'], ['Feed down', 'b-stale'], ['No key', 'b-nokey'],
  ['Terminus', 'b-terminus'], ['Terminus to a home stop', 'b-terminus-home'], ['Late near noon', 'w-clybourn-late'], ['Three lines, long name', 'w-western'], ['11:48 PM', 'w-midnight'], ['Weekday line, Saturday', 'w-weekend'],
  ['Union Station', 'w-union'], ['Outer terminus', 'w-aurora'], ['Outer, home stop', 'w-aurora-home'],
  ['64: terminus', 'b-64-terminus'], ['64: union sta', 'w-64-union'], ['64: late, day', 'w-64-late'], ['64: home stop', 'b-64-home'], ['64: home, late', 'w-64-home'], ['64: home, canc', 'w-64-home-x'],
]);
console.log('wrote sheets to docs/board/mockups/metra-live/');
