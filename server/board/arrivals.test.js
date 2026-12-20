'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { normalize, format, soonest, SWAP_MARGIN, maxRows, chooseView, timeText, worstTimesWidth, widestTimesWidth, alertLabel, TICKER_DEST_PX, CHRONO_EXTRA, CHRONO_HOLD, WIDE_VIEW_HOLD, WIDE_TICKER_DEST_PX, WIDE_TICKER_ALERT_GAP } = require('./arrivals');
const G = require('./glyphs');
const { parseCtaTime } = require('./time');
const { measure } = require('./fonts');

const quiet = { warn() {}, error() {} };
const DIR = path.join(__dirname, 'fixtures', 'tt-arrivals');
const load = (name) => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
const nowOf = (json) => parseCtaTime(json.ctatt.tmst);
const base = { rows: [], showHeader: true, showWeather: false };
const mins = (row, now) => row.t.map((t) => Math.floor((t - now) / 60));

function run(name, cfg = base, opts = {}) {
  const json = load(name);
  const now = nowOf(json);
  return { now, ...format(normalize(json, { log: quiet }), cfg, { now, ...opts }) };
}

test('Morse: Howard then 95th, three times max, schedule-based times flagged', () => {
  const { rows, now } = run('morse-2026-10-03-2316.json');
  assert.deepEqual(rows.map((r) => r.lbl), ['HOWARD', '95TH']);
  assert.deepEqual(mins(rows[0], now), [2, 7, 16]);
  assert.deepEqual(rows[0].s, [0, 0, 0]);
  // Southbound trains still at the Howard terminal are schedule-based.
  assert.deepEqual(rows[1].s, [1, 1]);
  assert.ok(rows.every((r) => r.ln === 'RD' && r.a === 0));
});

test('Howard: trains ending at Howard are dropped', () => {
  const { rows, ticker } = run('howard-2026-10-03-2316.json');
  assert.deepEqual(rows.map((r) => `${r.ln}:${r.lbl}`), ['RD:95TH', 'PR:LINDEN']);
  assert.ok(ticker.every((x) => x.d !== 'Howard'));
});

test('Belmont: line order, then direction; Brown "Loop" kept as-is', () => {
  const { rows } = run('belmont-2026-10-03-2316.json');
  assert.deepEqual(rows.map((r) => `${r.ln}:${r.lbl}`), ['RD:HOWARD', 'RD:95TH', 'BR:KIMBALL', 'BR:LOOP']);
});

test('Clark/Lake: five destinations fit five rows; short names', () => {
  const all = run('clark-lake-2026-10-03-2317.json', { ...base, showHeader: false });
  assert.equal(all.view, 'dest');
  assert.deepEqual(all.rows.map((r) => r.lbl), ["O'HARE", 'FOREST PK', 'KIMBALL', 'HARLEM', '54/CRMK']);
  // The ticker's 5x7 can't fit 54/Crmk (34px of 32): it's cut to fit.
  const tk = all.ticker.find((x) => x.ln === 'PK');
  if (tk) assert.equal(tk.d, '54/Crm');
});

test('"Howard (or Loop)" before a Purple trip starts: the Howard row, or the Loop row at Howard', () => {
  // Synthetic: not yet recorded from Train Tracker (record one with api/raw/arrivals when it shows up).
  const eta = (staId, staNm, destNm, rn, min) => ({ staId, staNm, stpDe: 'Service toward Howard or Loop', rn, rt: 'P', destNm, trDr: '5',
    prdt: '2026-10-06T07:30:00', arrT: `2026-10-06T07:${String(30 + min).padStart(2, '0')}:00`, isApp: '0', isSch: '1' });
  const json = (staId, staNm) => ({ ctatt: { tmst: '2026-10-06T07:30:00', errCd: '0', eta: [
    eta(staId, staNm, 'Howard', '501', 3), eta(staId, staNm, 'Howard (or Loop)', '502', 12), eta(staId, staNm, 'Loop', '503', 20),
  ] } });
  const unknown = new Set();
  const davis = normalize(json('40050', 'Davis'), { log: { warn: () => assert.fail('logged as unknown') }, unknown });
  assert.deepEqual(davis.map((a) => a.dest), ['Howard', 'Howard', 'Loop']);
  assert.ok(davis.every((a) => a.known));
  const howard = normalize(json('40900', 'Howard'), { log: quiet });
  assert.deepEqual(howard.filter((a) => !a.arr).map((a) => a.dest), ['Loop', 'Loop'], 'ending at Howard: kept apart; maybe-Loop: the Loop row');
  assert.deepEqual(howard.filter((a) => a.arr).map((a) => [a.dest, a.full]), [['Linden', 'Linden']], 'ending here, from Linden (trDr 5)');
});

test('Clark/Lake with the header: five destinations -> header and weather hidden, five rows', () => {
  const { view, rows, bars } = run('clark-lake-2026-10-03-2317.json', { ...base, showWeather: true });
  assert.equal(view, 'dest');
  assert.equal(rows.length, 5);
  assert.deepEqual(bars, { showHeader: false, showWeather: false, hidden: ['weather', 'header'] });
});

// Clark/Lake plus Orange and Purple: 7 destinations.
function clarkLakeRush() {
  const json = load('clark-lake-2026-10-03-2317.json');
  const now = nowOf(json);
  const arr = normalize(json, { log: quiet });
  arr.push({ ln: 'OR', dest: 'Midway', known: true, dir: 5, t: now + 200, s: 0, rn: '701' });
  arr.push({ ln: 'PR', dest: 'Linden', known: true, dir: 1, t: now + 260, s: 0, rn: '501' });
  return { arr, now };
}

test('more than 5 destinations -> the five soonest as normal rows; the header gives way as it does at five', () => {
  const { arr, now } = clarkLakeRush();
  const { view, rows, bars, viewState } = format(arr, { ...base, showWeather: true }, { now });
  assert.equal(view, 'dest');
  assert.deepEqual(bars, { showHeader: false, showWeather: false, hidden: ['weather', 'header'] });
  assert.equal(rows.length, 5);
  // Normal rows: up to three times, no run number.
  assert.ok(rows.every((r) => r.t.length >= 1 && r.t.length <= 3 && !('rn' in r)));
  assert.ok(rows.some((r) => r.t.length > 1));
  // The rows are the five destinations with the soonest next trains...
  const all = format(arr, { ...base, showHeader: false, autoFit: false, rows: [] }, { now });
  const next = new Map();
  for (const a of arr.filter((x) => !x.arr).sort((x, y) => x.t - y.t)) if (!next.has(`${a.ln}:${a.dest}`)) next.set(`${a.ln}:${a.dest}`, a.t);
  const cut = [...next.values()].sort((x, y) => x - y)[4];
  assert.ok(rows.every((r) => r.t[0] <= cut));
  assert.equal(Object.keys(viewState.soon).length, 5);
  // ...in the usual row order (line, direction, name), not by time.
  const order = ['RD', 'BL', 'BR', 'GR', 'OR', 'PR', 'PK', 'YL'];
  assert.ok(rows.every((r, i) => !i || order.indexOf(r.ln) >= order.indexOf(rows[i - 1].ln)));
  void all;
  // Header off to begin with: the same five rows, and only the weather strip counts as hidden.
  const off = format(arr, { ...base, showHeader: false, showWeather: true }, { now });
  assert.deepEqual(off.rows.map((r) => `${r.ln}:${r.lbl}`), rows.map((r) => `${r.ln}:${r.lbl}`));
  assert.deepEqual(off.bars.hidden, ['weather']);
});

test('busy station: a shown row keeps its place until its train leaves or a hidden one is clearly sooner', () => {
  const now = 1_800_000_000;
  const g = (key, t, rn) => ({ key, items: [{ t: now + t, rn }] });
  const keys = (r) => r.groups.map((x) => x.key);
  // Fits: everything, no state.
  assert.deepEqual(soonest([g('a', 60, '1'), g('b', 120, '2')], 2, null), { groups: [g('a', 60, '1'), g('b', 120, '2')], soon: null });
  // Three destinations, two rows: the two soonest, in the given order.
  let r = soonest([g('a', 300, '1'), g('b', 120, '2'), g('c', 200, '3')], 2, null);
  assert.deepEqual(keys(r), ['b', 'c']);
  // A hidden one comes back a little sooner than a shown one: no swap.
  r = soonest([g('a', 200 - SWAP_MARGIN, '1'), g('b', 120, '2'), g('c', 200, '3')], 2, r.soon);
  assert.deepEqual(keys(r), ['b', 'c']);
  // More than the margin sooner: it takes the later row.
  const r2 = soonest([g('a', 200 - SWAP_MARGIN - 1, '1'), g('b', 120, '2'), g('c', 200, '3')], 2, r.soon);
  assert.deepEqual(keys(r2), ['a', 'b']);
  // b's train leaves (its next is another run, later than a's): a takes its row.
  const r3 = soonest([g('a', 230, '1'), g('b', 600, '9'), g('c', 200, '3')], 2, r.soon);
  assert.deepEqual(keys(r3), ['a', 'c']);
  // Same run, predicted later (a delay): still its row while nothing is clearly sooner.
  const r4 = soonest([g('a', 230, '1'), g('b', 250, '2'), g('c', 200, '3')], 2, r.soon);
  assert.deepEqual(keys(r4), ['b', 'c']);
  // No run numbers: the same train if its time barely moved.
  const n = soonest([g('a', 300), g('b', 120), g('c', 200)], 2, null);
  assert.deepEqual(keys(soonest([g('a', 180), g('b', 120), g('c', 220)], 2, n.soon)), ['b', 'c']);
});

test('busy station: rows only change when a train leaves, across updates', () => {
  const t0 = 1_800_000_000;
  const a = (ln, dest, dir, m, rn) => ({ ln, dest, known: true, dir, t: t0 + m * 60, s: 0, rn });
  // Belmont at rush: six destinations.
  const arr = [a('BR', 'Kimball', 1, 1, '401'), a('BR', 'Kimball', 1, 8, '403'), a('RD', '95th', 5, 2, '801'), a('PR', 'Loop', 5, 3, '501'),
    a('RD', 'Howard', 1, 4, '802'), a('BR', 'Loop', 5, 5, '402'), a('PR', 'Linden', 1, 7, '502')];
  const labels = (r) => r.rows.map((x) => `${x.ln} ${x.lbl}`);
  let r = format(arr, base, { now: t0 });
  // Five rows (the header gives way): all but Linden, whose train is last, at 7.
  assert.deepEqual(labels(r), ['RD HOWARD', 'RD 95TH', 'BR KIMBALL', 'BR LOOP', 'PR LOOP']);
  assert.equal(r.bars.showHeader, false);
  // 100 s on, the Kimball train has left; its next is at 8, behind Linden's.
  r = format(arr, base, { now: t0 + 100, prevView: r.viewState });
  assert.deepEqual(labels(r), ['RD HOWARD', 'RD 95TH', 'BR LOOP', 'PR LINDEN', 'PR LOOP']);
  // The legacy list is still there for the renderers' tests.
  assert.equal(format(arr, { ...base, busyView: 'chrono' }, { now: t0 }).view, 'chrono');
});

test('busyView chrono (legacy): one train per row, header kept, weather off', () => {
  const { arr, now } = clarkLakeRush();
  const { view, rows, bars } = format(arr, { ...base, showWeather: true, busyView: 'chrono' }, { now });
  assert.equal(view, 'chrono');
  assert.deepEqual(bars, { showHeader: true, showWeather: false, hidden: ['weather'] });
  assert.equal(rows.length, 4 + CHRONO_EXTRA);
  assert.ok(rows.every((r) => r.t.length === 1 && r.s.length === 1 && r.rn));
  assert.ok(mins({ t: rows.map((r) => r.t[0]) }, now).every((m, i, a) => !i || m >= a[i - 1]));
  assert.equal(format(arr, { ...base, showHeader: false, showWeather: true, busyView: 'chrono' }, { now }).rows.length, 5 + CHRONO_EXTRA);
});

test('fitBars: weather goes first, then the header; past 5 the header comes back (two panels, the old list)', () => {
  const { fitBars } = require('./arrivals');
  const f = (n, h, w) => { const b = fitBars(n, h, w); return `${b.showHeader ? 'H' : '-'}${b.showWeather ? 'W' : '-'}`; };
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map((n) => f(n, true, true)), ['HW', 'HW', 'HW', 'H-', '--', 'H-', 'H-']);
  assert.deepEqual([1, 3, 4, 5, 6].map((n) => f(n, false, true)), ['-W', '-W', '-W', '--', '--']);
  assert.deepEqual([4, 5, 6].map((n) => f(n, true, false)), ['H-', '--', 'H-']);
  assert.deepEqual([5, 6].map((n) => f(n, false, false)), ['--', '--']);
});

test('fitBars, a 64 board\'s rows: past 5 the header stays off, so six destinations never show fewer rows than five', () => {
  const { fitBars } = require('./arrivals');
  const f = (n, h, w) => { const b = fitBars(n, h, w, true); return `${b.showHeader ? 'H' : '-'}${b.showWeather ? 'W' : '-'}:${b.hidden.join('+')}`; };
  assert.deepEqual([3, 4, 5, 6, 9, 18].map((n) => f(n, true, true)), ['HW:', 'H-:weather', '--:weather+header', '--:weather+header', '--:weather+header', '--:weather+header']);
  assert.deepEqual([5, 6].map((n) => f(n, true, false)), ['--:header', '--:header']);
  assert.deepEqual([5, 6].map((n) => f(n, false, true)), ['--:weather', '--:weather']);
  for (const n of [6, 9, 18]) assert.equal(maxRows(fitBars(n, true, true, true).showHeader, false), 5);
});


test('Merchandise Mart all day: the weather row comes and goes with rush-only Purple', () => {
  const now = 1_800_000_000;
  const a = (ln, dest, m, rn) => ({ ln, dest, known: true, dir: 1, t: now + m * 60, s: 0, rn });
  const offPeak = [a('BR', 'Kimball', 3, '401'), a('BR', 'Loop', 5, '402')];
  const rush = [...offPeak, a('PR', 'Linden', 4, '501'), a('PR', 'Loop', 7, '502')];
  const cfg = { ...base, showWeather: true };
  const off = format(offPeak, cfg, { now });
  assert.deepEqual([off.view, off.bars.showHeader, off.bars.showWeather], ['dest', true, true]);
  const on = format(rush, cfg, { now, prevView: off.viewState });
  assert.deepEqual([on.view, on.bars.showHeader, on.bars.showWeather, on.rows.length], ['dest', true, false, 4]);
  const back = format(offPeak, cfg, { now, prevView: on.viewState });
  assert.deepEqual([back.view, back.bars.showWeather], ['dest', true]);
});

test('row cap follows the header and weather toggles', () => {
  assert.equal(maxRows(false, false), 5);
  assert.equal(maxRows(true, false), 4);
  assert.equal(maxRows(false, true), 4);
  assert.equal(maxRows(true, true), 3);
  // Belmont's four destinations: the weather row is hidden to fit them as rows.
  const { view, rows, bars } = run('belmont-2026-10-03-2316.json', { ...base, showWeather: true });
  assert.equal(view, 'dest');
  assert.equal(rows.length, 4);
  assert.deepEqual(bars.hidden, ['weather']);
  // autoFit off: the plain cap, so the three soonest of the four.
  const plain = run('belmont-2026-10-03-2316.json', { ...base, showWeather: true, autoFit: false });
  assert.deepEqual([plain.view, plain.rows.length], ['dest', 3]);
  assert.equal(run('belmont-2026-10-03-2316.json', { ...base, showWeather: true, autoFit: false, busyView: 'chrono' }).view, 'chrono');
});

test('the destination filter runs before the overflow check', () => {
  const { view, rows } = run('clark-lake-2026-10-03-2317.json', { ...base, rows: ["BL:O'Hare", 'BL:Forest Pk', 'BR:Kimball'] });
  assert.equal(view, 'dest');
  assert.equal(rows.length, 3);
});

test('chooseView (legacy list): chrono on overflow, back as soon as rows fit', () => {
  assert.equal(CHRONO_HOLD, 0);
  let st = chooseView(5, 4, null, 0);
  assert.equal(st.view, 'chrono');
  assert.equal(chooseView(5, 4, st, 30).view, 'chrono');
  st = chooseView(4, 4, st, 60);
  assert.equal(st.view, 'dest');
  assert.equal(chooseView(4, 4, st, 90).view, 'dest');
});

test('with a hold time, chrono stays until rows have fit that long', () => {
  let st = chooseView(5, 4, null, 0, 600);
  st = chooseView(4, 4, st, 100, 600);
  assert.deepEqual(st, { view: 'chrono', fitSince: 100 });
  st = chooseView(4, 4, st, 699, 600);
  assert.equal(st.view, 'chrono');
  assert.equal(chooseView(5, 4, st, 400, 600).fitSince, null); // overflow again resets the clock
  assert.equal(chooseView(4, 4, st, 700, 600).view, 'dest');
});

test('the configured row list filters and orders destinations', () => {
  const { rows, ticker } = run('belmont-2026-10-03-2316.json', { ...base, rows: ['BR:Loop', 'RD:95th'] });
  assert.deepEqual(rows.map((r) => r.lbl), ['LOOP', '95TH']);
  assert.ok(ticker.every((x) => (x.ln === 'BR' && x.d === 'Loop') || (x.ln === 'RD' && x.d === '95th')));
});

test('Lines & destinations: lines turned off, and other lines (reroutes) hidden', () => {
  // Belmont (Red, Brown, Purple): Brown off leaves no Brown rows or ticker entries.
  let { rows, ticker } = run('belmont-2026-10-03-2316.json', { ...base, hideLines: ['BR'] });
  assert.ok(rows.length && rows.every((r) => r.ln !== 'BR') && ticker.every((x) => x.ln !== 'BR'));
  // A Red train at a station listed as Brown/Purple only: an other line.
  ({ rows } = run('belmont-2026-10-03-2316.json', { ...base, otherLines: false, lines: ['BR', 'PR'] }));
  assert.ok(rows.length && rows.every((r) => r.ln === 'BR' || r.ln === 'PR'));
  ({ rows } = run('belmont-2026-10-03-2316.json', { ...base, otherLines: true, lines: ['BR', 'PR'] }));
  assert.ok(rows.some((r) => r.ln === 'RD'));
});

test('unknown destinations get their own row after the configured ones, and are logged once', () => {
  const json = load('morse-2026-10-03-2316.json');
  json.ctatt.eta[1].destNm = 'Granville';
  json.ctatt.eta[3].destNm = 'Granville';
  const warnings = [];
  const arr = normalize(json, { log: { warn: (m) => warnings.push(m) } });
  assert.equal(warnings.length, 1);
  const { rows } = format(arr, { ...base, rows: ['RD:Howard'] }, { now: nowOf(json) });
  assert.deepEqual(rows.map((r) => r.lbl), ['HOWARD', 'GRANVILLE']);
});

test('ticker: next six arrivals in time order, ligature applied, schedule flag kept', () => {
  const { ticker, now } = run('morse-2026-10-03-2316.json');
  assert.equal(ticker.length, 6);
  assert.deepEqual(ticker.map((x) => Math.floor((x.t - now) / 60)), [0, 2, 6, 7, 16, 24]);
  assert.deepEqual(ticker.map((x) => x.s), [1, 0, 1, 0, 0, 0]);
  assert.ok(ticker.every((x) => measure('5x7', x.d) <= TICKER_DEST_PX));
  const cottage = format([{ ln: 'GR', dest: 'Cottage', known: true, dir: 5, t: now + 300, s: 0 }], base, { now });
  assert.equal(cottage.ticker[0].d, 'Coage');
});

test('active alerts flag every row and ticker item of that line', () => {
  const { rows, ticker } = run('belmont-2026-10-03-2316.json', base, { alerts: new Set(['BR']) });
  assert.deepEqual(rows.map((r) => r.a), [0, 0, 1, 1]);
  assert.ok(ticker.every((x) => x.a === (x.ln === 'BR' ? 1 : 0)));
});

test('alerted rows (64): the name stays whole and the third time drops, as in a wide board\'s halves', () => {
  const { rows } = run('belmont-2026-10-03-2316.json', base, { alerts: new Set(['RD', 'BR']) });
  // HOWARD and KIMBALL have three trains coming: beside the circle only two fit.
  assert.deepEqual(rows.map((r) => r.al), ['HOWARD', '95TH', 'KIMBALL', 'LOOP']);
  assert.deepEqual(rows.map((r) => r.t.length), [2, 2, 2, 2]);
  assert.deepEqual(rows.map((r) => r.s.length), [2, 2, 2, 2]);
  assert.deepEqual(rows.map((r) => r.lbl), ['HOWARD', '95TH', 'KIMBALL', 'LOOP']);
  // label, 2px, the 5px circle, 2px, the widest times: within the row.
  for (const r of rows) assert.ok(5 + measure('small', r.al) + 2 + 5 + 2 + widestTimesWidth(r.t.length) <= 64);
  // No alert: three times and no `al`.
  const plain = run('belmont-2026-10-03-2316.json').rows;
  assert.deepEqual(plain.map((r) => r.t.length), [3, 2, 3, 2]);
  assert.ok(plain.every((r) => !('al' in r)));
});

test('alerted rows (64): a name short enough keeps its three times; one too long beside two is cut, and keeps both', () => {
  const CUT = String.fromCodePoint(G.CUT);
  const t0 = 1_800_000_000;
  const trains = (dest, n) => Array.from({ length: n }, (_, i) => ({ ln: 'BR', dest, known: true, dir: 1, t: t0 + 180 + i * 420, s: 0, rn: String(400 + i) }));
  const row = (dest, n) => format(trains(dest, n), base, { now: t0, alerts: new Set(['BR']) }).rows[0];
  const loop = row('Loop', 3);
  assert.equal(loop.al, 'LOOP');
  assert.equal(loop.t.length, 3);
  const long = row('Washington/Wells', 3);
  // Only the third time is given up: 30 px beside two times, WASHING and the dots are 33.
  assert.equal(long.t.length, 2);
  assert.equal(long.al, 'WASHIN' + CUT);
  assert.ok(5 + measure('small', long.al) + 2 + 5 + 2 + widestTimesWidth(2) <= 64);
});

test('alerted rows (64): every destination CTA normally uses keeps two times, and its whole name but for the three longest', () => {
  const { LINE_DESTS, shortDest } = require('./destinations');
  const t0 = 1_800_000_000;
  for (const [ln, dests] of Object.entries(LINE_DESTS)) for (const d of dests) {
    const name = shortDest(d).name;
    const arr = [180, 600, 1020].map((m, i) => ({ ln, dest: name, known: true, dir: 1, t: t0 + m, s: 0, rn: String(i) }));
    const row = format(arr, base, { now: t0, alerts: new Set([ln]) }).rows[0];
    const cut = { ROSEMONT: 'ROSEMO', CUMBERLD: 'CUMBER', 'FOREST PK': 'FOREST' }[name.toUpperCase()];
    assert.equal(row.al, cut ? cut + String.fromCodePoint(G.CUT) : name.toUpperCase(), `${ln} ${name}`);
    assert.ok(row.t.length >= 2, `${ln} ${name}: ${row.t.length} time(s)`);
  }
});

test('alert labels: whole when the row has room, the cut never depends on the times shown', () => {
  const CUT = String.fromCodePoint(G.CUT);
  const px = (n) => 63 - 2 - widestTimesWidth(n) - 5 + 1;
  assert.equal(alertLabel('KIMBALL', px(1)), 'KIMBALL');
  assert.equal(alertLabel('KIMBALL', px(2)), 'KIMBALL');
  assert.equal(alertLabel('COTTAGE', px(2)), 'COTTAGE');
  assert.equal(alertLabel('KIMBALL', px(3)), 'KIMB' + CUT);
  assert.equal(alertLabel('JEFF PK', px(3)), 'JEFF' + CUT); // no space before the dots
  // Same label whether the three times are short or at their widest.
  const t0 = 1_800_000_000;
  const at = (offs) => format(offs.map((m, i) => ({ ln: 'BR', dest: 'Kimball', known: true, dir: 1, t: t0 + m, s: 0, rn: String(400 + i) })), base, { now: t0, alerts: new Set(['BR']) }).rows[0].al;
  assert.equal(at([200, 300, 400]), at([30, 50 * 60, 90 * 60]));
  // Chronological rows have room for the whole name.
  const many = ['Howard', '95th', 'Kimball', 'Loop', 'Linden', 'Midway'].map((dest, i) => ({ ln: i < 2 ? 'RD' : 'BR', dest, known: true, dir: i, t: t0 + 60 * (i + 2), s: 0, rn: String(i) }));
  const chrono = format(many, { ...base, busyView: 'chrono' }, { now: t0, alerts: new Set(['BR']) });
  assert.equal(chrono.view, 'chrono');
  assert.ok(chrono.rows.filter((r) => r.a).every((r) => r.al === r.lbl));
});

test('arrivals more than 30 s past are dropped', () => {
  const json = load('morse-2026-10-03-2316.json');
  const now = nowOf(json) + 120; // two minutes later
  const { rows } = format(normalize(json, { log: quiet }), base, { now });
  assert.deepEqual(mins(rows[0], now), [0, 5, 14]); // Howard train at +3:01 is still there
  assert.equal(rows[1].t.length, 1); // the 95th train at +1:00 has gone
});

test('no predictions -> empty rows (board shows the overnight layout)', () => {
  const r = format(normalize({ ctatt: { tmst: '2026-10-04T03:00:00', errCd: '0' } }, { log: quiet }), base, { now: 0 });
  assert.deepEqual(r.rows, []);
  assert.deepEqual(r.ticker, []);
  assert.equal(r.view, 'dest');
});

test('labels never collide with the times, including when the first time turns DUE', () => {
  const now = 1_000_000;
  const t = [now + 90, now + 15 * 60, now + 32 * 60]; // 1 min -> DUE soon, then two 2-digit times
  assert.equal(timeText(t[0], now + 60), 'DUE');
  const { rows } = format(t.map((x) => ({ ln: 'BR', dest: 'Kimball', known: true, dir: 1, t: x, s: 0 })), base, { now });
  // With times tightened to 2px gaps, the full name fits even in this worst case.
  assert.equal(rows[0].lbl, 'KIMBALL');
  const labelEnd = 5 + measure('small', rows[0].lbl) - 1;
  const timesStart = 63 - worstTimesWidth(t, now) + 1;
  assert.ok(timesStart - labelEnd - 1 >= 3, `gap ${timesStart - labelEnd - 1}`);
  assert.equal(format([{ ln: 'GR', dest: 'Cottage', known: true, dir: 5, t: t[0], s: 0 }, { ln: 'GR', dest: 'Cottage', known: true, dir: 5, t: t[1], s: 0 }, { ln: 'GR', dest: 'Cottage', known: true, dir: 5, t: t[2], s: 0 }], base, { now }).rows[0].lbl, 'COTTAGE');
});

test('two trains within a minute: the second is measured as 2, not DUE, so the label stays whole', () => {
  // Morse, Nov 23 2026: Howard trains bunched (DUE, 2, 11) and the row read HOWAR.
  const now = 1_000_000;
  const t = [now + 20, now + 50, now + 11 * 60 - 20];
  assert.deepEqual(t.map((x, k) => timeText(x, now, k === 0)), ['DUE', '2', '11']);
  assert.equal(worstTimesWidth(t, now), measure('small', 'DUE') + 2 + measure('small', '2') + 2 + measure('small', '11'));
  const { rows } = format(t.map((x) => ({ ln: 'RD', dest: 'Howard', known: true, dir: 1, t: x, s: 0 })), { ...base, showWeather: true }, { now });
  assert.equal(rows[0].lbl, 'HOWARD');
});

test('Green Line "63rd Street" is shown as Ashl/63 (both branches end on 63rd)', () => {
  const json = load('clark-lake-2026-10-03-2317.json');
  json.ctatt.eta[0].destNm = '63rd Street';
  const warnings = [];
  const { rows } = format(normalize(json, { log: { warn: (m) => warnings.push(m) } }), { ...base, showHeader: false }, { now: nowOf(json) });
  assert.ok(rows.some((r) => r.ln === 'GR' && r.lbl === 'ASHL/63'));
  assert.equal(warnings.length, 0);
});

test('trains ending at the station are dropped even when CTA names the destination differently', () => {
  // Ashland/63rd: arriving Green Line trains are listed with destNm "63rd Street".
  const mk = (o) => ({ staId: '40290', staNm: 'Ashland/63rd', stpDe: 'Service toward Harlem', rt: 'G', trDr: '1', arrT: '2026-10-04T01:50:00', isSch: '0', destNm: 'Harlem/Lake', ...o });
  const json = { ctatt: { tmst: '2026-10-04T01:45:00', errCd: '0', eta: [
    mk({}),
    mk({ destNm: '63rd Street', stpDe: 'Service toward 63rd', trDr: '5', arrT: '2026-10-04T01:47:00' }),
    mk({ destNm: 'Ashland/63rd', stpDe: 'Ashland/63rd (Terminal arrival)', trDr: '5', arrT: '2026-10-04T01:55:00' }),
  ] } };
  const { rows } = format(normalize(json, { log: quiet }), base, { now: nowOf(json) });
  assert.deepEqual(rows.map((r) => r.lbl), ['HARLEM']);
  // Elsewhere, "63rd Street" trains are shown normally.
  json.ctatt.eta.forEach((e) => { e.staId = '41160'; e.staNm = 'Clinton'; e.stpDe = 'Service toward 63rd'; });
  const other = format(normalize({ ctatt: { ...json.ctatt, eta: json.ctatt.eta.slice(0, 2) } }, { log: quiet }), base, { now: nowOf(json) });
  assert.deepEqual(other.rows.map((r) => r.lbl).sort(), ['ASHL/63', 'HARLEM']);
});

test('Yellow Line "Skokie" is Dempster-Skokie: trains ending there are recognized there, shown normally elsewhere', () => {
  // Train Tracker names the Yellow terminal "Skokie", as CTA's own signs do;
  // the station is Dempster-Skokie. Before Dec 19, 2026, only a stop
  // description saying "Terminal arrival" caught a train ending there, and
  // elsewhere "Skokie" was logged as unknown (seen by the owner).
  const mk = (o) => ({ staId: '40140', staNm: 'Dempster-Skokie', stpDe: 'Service toward Howard', rt: 'Y', trDr: '5', arrT: '2026-10-04T01:50:00', isSch: '0', destNm: 'Howard', ...o });
  const json = { ctatt: { tmst: '2026-10-04T01:45:00', errCd: '0', eta: [
    mk({}),
    mk({ destNm: 'Skokie', stpDe: 'Service toward Skokie', trDr: '1', arrT: '2026-10-04T01:47:00' }),
  ] } };
  const warnings = [];
  const arr = normalize(json, { log: { warn: (m) => warnings.push(m) } });
  assert.deepEqual(arr.map((a) => [a.dest, !!a.arr]), [['Howard', false], ['Howard', true]], 'the Skokie train ends here (from Howard)');
  assert.deepEqual(format(arr, base, { now: nowOf(json) }).rows.map((r) => r.lbl), ['HOWARD']);
  // Howard and Oakton: a destination like any other, with the station's
  // full name on a 128's full-width rows.
  json.ctatt.eta.forEach((e) => { e.staId = '41680'; e.staNm = 'Oakton-Skokie'; });
  const at = normalize(json, { log: { warn: (m) => warnings.push(m) } });
  const sk = at.find((a) => a.dest === 'Skokie');
  assert.deepEqual([sk.arr, sk.known, sk.full], [undefined, true, 'Dempster-Skokie']);
  assert.deepEqual(warnings, [], 'not an unknown destination');
});

test('every terminal in the destination map is a real station', () => {
  const { DEST_MAPID } = require('./destinations');
  const stations = new Map(require('./stations.json').map((s) => [s.mapid, s.name]));
  for (const [dest, mapid] of Object.entries(DEST_MAPID)) assert.ok(stations.has(mapid), `${dest} -> ${mapid}`);
});

test('DUE latch: a train that reached DUE stays DUE when the next prediction says 2 min', () => {
  const { latchDue, DUE_LATCH_MAX } = require('./arrivals');
  const { timeText } = require('./draw');
  const now = 1_000_000;
  const a = (rn, t, ln = 'RD') => ({ ln, dest: 'Howard', known: true, dir: 1, t, s: 0, rn });
  // Previous fetch: run 801 at +70 s ("2"); by this fetch, 30 s later, the board
  // has counted it down to 40 s: DUE.
  const prev = [a('801', now + 40), a('802', now + 400)];
  // CTA now says 801 is 2 min out again (whole minutes from a fresh prediction).
  const next = latchDue(prev, [a('801', now + 120), a('802', now + 370)], now);
  assert.equal(timeText(next[0].t, now), 'DUE');
  assert.equal(next[0].t, now + 60);
  assert.equal(next[1].t, now + 370); // not DUE before: untouched
  // Counting down from the held time keeps DUE until the next fetch.
  assert.equal(timeText(next[0].t, now + 25), 'DUE');
  // Still held on the next fetch if CTA keeps saying ~2 min...
  const again = latchDue(next, [a('801', now + 30 + 120)], now + 30);
  assert.equal(timeText(again[0].t, now + 30), 'DUE');
  // ...but a real delay shows minutes again.
  const delayed = latchDue(next, [a('801', now + 30 + DUE_LATCH_MAX + 60)], now + 30);
  assert.equal(timeText(delayed[0].t, now + 30), '4');
  // Same run number on another line is a different train.
  assert.equal(latchDue(prev, [a('801', now + 120, 'BL')], now)[0].t, now + 120);
  // First fetch: nothing to compare.
  assert.equal(latchDue(null, [a('801', now + 120)], now)[0].t, now + 120);
});

test('DUE latch: a train that goes DUE before the board sees this fetch never jumps back to 2', () => {
  const { latchDue } = require('./arrivals');
  const { timeText } = require('./draw');
  const now = 1_000_000;
  const a = (rn, t) => ({ ln: 'RD', dest: 'Howard', known: true, dir: 1, t, s: 0, rn });
  // At this fetch 801 is 70 s out ("2"); the board shows DUE 10 s later,
  // but this fetch's "2 min" only reaches it up to 60 s later.
  const prev = [a('801', now + 70), a('802', now + 200)];
  const next = latchDue(prev, [a('801', now + 120), a('802', now + 250)], now);
  assert.equal(next[0].t, now + 70, 'no later than before');
  for (let r = now; r <= now + 60; r += 5) {
    const shown = timeText(prev[0].t, r);
    if (shown === 'DUE') assert.equal(timeText(next[0].t, r), 'DUE', `payload landing at +${r - now} s`);
  }
  // An earlier new prediction is kept as is.
  assert.equal(latchDue(prev, [a('801', now + 50)], now)[0].t, now + 50);
});

test('times only count down: a slip of under a minute keeps the previous time; a bigger one shows', () => {
  const { latchDue, SLIP_S } = require('./arrivals');
  const { timeText } = require('./draw');
  const now = 1_000_000;
  const a = (rn, t) => ({ ln: 'RD', dest: 'Howard', known: true, dir: 1, t, s: 0, rn });
  const prev = [a('801', now + 400), a('802', now + 900)];
  // 801 at 6:40 shows 7; CTA's fresh "8 min" is 40 s later: still 7, counting down.
  const next = latchDue(prev, [a('801', now + 440), a('802', now + 900 + SLIP_S)], now);
  assert.equal(next[0].t, now + 400);
  assert.equal(timeText(next[0].t, now + 25), '7');
  // 802 slipped a full minute: a real delay.
  assert.equal(next[1].t, now + 900 + SLIP_S);
  // Each fetch compares with the time it kept, so a slow drift shows once it adds up.
  assert.equal(latchDue(next, [a('801', now + 30 + 440)], now + 30)[0].t, now + 400 + 30 + 40);
});

test('tracker applies the DUE latch between fetches', async () => {
  const { createTracker } = require('./tracker');
  let t = 1_791_000_000; // Oct 2026 (CDT, matching the -5 h below)
  const tmst = (s) => { const d = new Date((s - 5 * 3600) * 1000); return d.toISOString().slice(0, 19); };
  const resp = (arr) => ({ status: 200, body: JSON.stringify({ ctatt: { tmst: tmst(t), errCd: '0', eta: [{ staId: '40100', staNm: 'Morse', stpDe: 'Service toward Howard', rn: '801', rt: 'Red', destNm: 'Howard', trDr: '1', arrT: tmst(arr), isSch: '0' }] } }) });
  let next = t + 70;
  const tr = createTracker({ fetchRaw: async () => resp(next), now: () => t, log: quiet });
  const first = (await tr.get('40100')).arrivals[0].t;
  t += 30; next = t + 120; // board has counted 801 to 40 s (DUE); CTA says 2 min
  tr.pass();
  await tr.cache.get('40100').inflight; // the fetch pass() started
  const second = (await tr.get('40100')).arrivals[0].t;
  assert.ok(Math.abs(first - (t - 30 + 70)) <= 1);
  assert.equal(second, t + 60);
});

test('arrival times survive the DST fall-back (CTA counts on its wall clock)', () => {
  // Nov 1, 2026, 1:35 CDT: CTA says 7, 28 and 46 min; the last two read as
  // 02:03 and 02:21 on the wall clock, which parse as CST (an hour too late).
  const eta = (arrT, rn) => ({ staId: '40100', rt: 'Red', destNm: 'Howard', trDr: '1', arrT, isSch: '0', rn });
  const json = { ctatt: { tmst: '2026-11-01T01:35:00', errCd: '0', eta: [eta('2026-11-01T01:42:00', '801'), eta('2026-11-01T02:03:00', '802'), eta('2026-11-01T02:21:00', '803')] } };
  const now = Date.UTC(2026, 10, 1, 6, 35) / 1000; // 1:35 CDT
  for (const opts of [{ now }, {}]) {
    const arr = normalize(json, { log: quiet, ...opts });
    assert.deepEqual(arr.map((a) => (a.t - now) / 60), [7, 28, 46]);
  }
});

// ---- wide board (cols 128) ----
const { splitTrue, splitAxis, HALVES, SPLIT_LABELS, WIDE_TIMES } = require('./arrivals');
const wide = (mapid, more = {}) => ({ ...base, cols: 128, station: { mapid }, ...more });

test('wide half row: the 64 row\'s rule, so the count follows the name and holds as the times count down', () => {
  const { halfRow } = require('./arrivals');
  const t0 = 1_700_000_000;
  const g = (ln, dest) => ({ ln, dest, items: [12, 24, 36, 48].map((m) => ({ t: t0 + m * 60, s: 0 })) });
  // A half leaves a name 25 px beside the widest three times, 34 px beside two.
  const want = { "O'Hare": ["O'HARE", 3], Howard: ['HOWARD', 3], Kimball: ['KIMBALL', 2], 'Forest Pk': ['FOREST PK', 2], 'Cg Grove': ['CG GROVE', 2] };
  for (const [dest, [lbl, n]] of Object.entries(want)) {
    for (let now = t0; now <= t0 + 24 * 60; now += 20) {
      const live = { ...g('BL', dest), items: g('BL', dest).items.filter((a) => a.t > now - 30) };
      const r = halfRow(live, 0, now, false);
      assert.deepEqual([r.lbl, r.t.length], [lbl, n], `${dest} at +${now - t0}s`);
    }
  }
  // Alerted: never below two; a name too long with its circle is cut.
  const fp = halfRow(g('BL', 'Forest Pk'), 0, t0, true);
  assert.equal(fp.t.length, 2);
  assert.equal(fp.al, 'FOREST' + String.fromCodePoint(G.CUT));
  // Too long even beside two: cut, both times kept.
  const cu = halfRow(g('BL', 'Cumberland'), 1, t0, false);
  assert.equal(cu.t.length, 2);
  assert.ok(cu.lbl !== 'CUMBERLAND' && measure('small', cu.lbl) <= 34, cu.lbl);
});

test('wide half row with an alert: the circle costs times, not the name (wide-spec §3)', () => {
  const { halfRow } = require('./arrivals');
  const now = 1_700_000_000;
  const g = { ln: 'RD', dest: 'Howard', items: [{ t: now + 30, s: 0 }, { t: now + 7 * 60, s: 0 }, { t: now + 13 * 60, s: 0 }] };
  for (const h of [0, 1]) {
    const r = halfRow(g, h, now, true);
    assert.equal(r.al, 'HOWARD', `half ${h}: whole, not cut`);
    assert.equal(r.t.length, 2, `half ${h}: the third time drops instead`);
    const [x0, right] = HALVES[h];
    // Name, 2 px, the 5 px circle, 2 px, then the times (their widest form), inside the half.
    assert.ok(x0 + 5 + measure('small', r.al) + 2 + 5 + 2 + widestTimesWidth(r.t.length) <= right + 1, `half ${h} fits`);
  }
  // Without the alert the same row keeps its three times.
  assert.equal(halfRow(g, 0, now, false).t.length, 3);
});

test('wide: inbound | outbound where every line reaches the Loop and none ends here', () => {
  // Morse (Red), Belmont (Red, Brown, Purple): inbound (toward the Loop) on
  // the left (Dec 19, 2026: inbound | outbound first; northbound |
  // southbound before). No station line or weather strip (`hidden` says
  // which were on).
  let r = run('morse-2026-10-03-2316.json', wide('40100'));
  assert.equal(r.view, 'split');
  assert.deepEqual(r.halves, SPLIT_LABELS.io);
  assert.deepEqual(r.rows.map((x) => [x.h, x.lbl]), [[0, '95TH'], [1, 'HOWARD']]);
  assert.deepEqual(r.bars, { showHeader: false, showWeather: false, hidden: ['header'] });
  r = run('belmont-2026-10-03-2316.json', wide('41320', { showWeather: true }));
  assert.equal(r.view, 'split');
  assert.deepEqual(r.rows.map((x) => `${x.h}:${x.ln}:${x.lbl}`), ['0:RD:95TH', '0:BR:LOOP', '1:RD:HOWARD', '1:BR:KIMBALL']);
  assert.deepEqual([r.bars.showWeather, r.bars.hidden], [true, ['header']], 'the split shows the weather strip (Dec 19, 2026), not the station line');
  // Short names and up to 3 times, fitted to the half: the name stays whole
  // and a time drops instead when they'd collide.
  for (const x of r.rows) {
    assert.ok(x.t.length <= 3);
    assert.ok(['HOWARD', 'KIMBALL', '95TH', 'LOOP'].includes(x.lbl), `${x.lbl} is whole`);
    const [x0, right] = HALVES[x.h];
    assert.ok(x0 + 5 + measure('small', x.lbl) + 3 + worstTimesWidth(x.t, r.now) <= right + 1, x.lbl);
  }
  // The ticker is formatted for the width too (full names).
  assert.equal(r.ticker.length, 6);
  // Jefferson Park (Blue, a short-turn end, not a terminal): Forest
  // Park-bound is inbound.
  r = run('jefferson-park-2026-10-03-2316.json', wide('41280'));
  assert.equal(r.view, 'split');
  assert.deepEqual(r.halves, SPLIT_LABELS.io);
  assert.deepEqual(r.rows.map((x) => [x.h, x.lbl]), [[0, 'FOREST PK'], [1, "O'HARE"]]);
  // Not a direction split: the Loop (Clark/Lake); an end of the line
  // (Howard) is departing to | arriving from instead (its own test).
  assert.notEqual(run('clark-lake-2026-10-03-2317.json', wide('40380')).view, 'split');
  assert.equal(splitAxis('40900', ['RD', 'PR']), null, 'Howard: an end of the line');
  assert.equal(splitAxis('40450', ['RD']), null, "95th: Red's terminal");
  assert.equal(splitAxis('40890', ['BL']), null, "O'Hare: Blue's direction-1 end");
  assert.equal(splitAxis('41320', ['RD', 'BL']), null, 'a line the table lacks there');
  assert.equal(splitAxis('nope', ['RD']), null);
  // Inbound | outbound wherever every line reaches the Loop: straight track
  // (Morse, Belmont), diagonal (California, Blue), lines on different axes
  // (Sedgwick), next to a line's end (Jarvis, Kedzie on Brown).
  for (const [m, lines] of [['40100', ['RD']], ['41320', ['RD', 'BR', 'PR']], ['40170', ['GR', 'PK']], ['40570', ['BL']], ['40800', ['BR', 'PR']], ['40800', ['BR']], ['41190', ['RD']], ['41180', ['BR']]]) {
    assert.equal(splitAxis(m, lines), 'io', `${m} ${lines}`);
  }
  // The compass where inbound means nothing: the subway stops inside the
  // Loop (Monroe on Red, LaSalle on Blue), and Yellow, which never reaches it.
  assert.equal(splitAxis('41090', ['RD']), 'ns', 'Monroe (Red)');
  // Clark/Lake with only Blue trains (late at night, or a board set to Blue):
  // its Blue platform is a subway stop inside the Loop too (review).
  assert.equal(splitAxis('40380', ['BL']), 'ew', 'Clark/Lake (Blue only)');
  assert.equal(splitAxis('40380', ['BL', 'BR']), null, 'Clark/Lake: the Loop elevated');
  assert.equal(splitAxis('41340', ['BL']), 'ew', 'LaSalle (Blue)');
  assert.equal(splitAxis('41680', ['YL']), 'ns', 'Oakton-Skokie');
  assert.equal(splitTrue('40100', ['RD']), true);
});

test('wide: a split station puts each line by its trDr toward the Loop (the table\'s `in`)', () => {
  // Ashland (Lake St): Green trDr 5 (Ashland/63rd) and Pink trDr 1 (Loop)
  // head toward the Loop.
  const now = 1_800_000_000;
  const a = (ln, dest, dir, m) => ({ ln, dest, full: dest, known: true, dir, t: now + m * 60, s: 0, rn: `${ln}${m}` });
  const r = format([a('GR', 'Harlem', 1, 3), a('GR', 'Ashland', 5, 4), a('PK', 'Loop', 1, 5), a('PK', '54/Crmk', 5, 6)], wide('40170'), { now });
  assert.equal(r.view, 'split');
  assert.deepEqual(r.halves, ['INBOUND', 'OUTBOUND']);
  assert.deepEqual(r.rows.map((x) => `${x.h}:${x.ln}:${x.lbl}`), ['0:GR:ASHLAND', '0:PK:LOOP', '1:GR:HARLEM', '1:PK:54/CRMK']);
  // By compass inside the Loop: Monroe (Red), north on the left.
  const m = format([a('RD', 'Howard', 1, 3), a('RD', '95th', 5, 4)], wide('41090'), { now });
  assert.deepEqual([m.view, m.halves, m.rows.map((x) => `${x.h}:${x.lbl}`)], ['split', ['NORTHBOUND', 'SOUTHBOUND'], ['0:HOWARD', '1:95TH']]);
});

test('wide: where the split isn\'t true, full-width rows while they fit, then two columns', () => {
  // Rows layout: full names, up to 5 times, a time dropped before the name is cut.
  const r = run('morse-2026-10-03-2316.json', wide('40100', { wideLayout: 'rows', showWeather: true }));
  assert.equal(r.view, 'dest');
  assert.deepEqual(r.rows.map((x) => x.lbl), ['HOWARD', '95TH/DAN RYAN']);
  assert.equal(r.rows[0].t.length, 5);
  assert.equal('h' in r.rows[0], false);
  for (const x of r.rows) assert.ok(5 + measure('small', x.lbl) + 3 + worstTimesWidth(x.t, r.now) <= 128, x.lbl);
  assert.ok(WIDE_TIMES === 5);
  // Howard in the rows layout: its two destinations as full-width rows.
  const h = run('howard-2026-10-03-2316.json', wide('40900', { showWeather: true, wideLayout: 'rows' }));
  assert.equal(h.view, 'dest');
  assert.deepEqual(h.rows.map((x) => x.lbl), ['95TH/DAN RYAN', 'LINDEN']);
  // Clark/Lake: five destinations fit as rows once the weather strip and the header go.
  const c = run('clark-lake-2026-10-03-2317.json', wide('40380', { showWeather: true }));
  assert.equal(c.view, 'dest');
  assert.deepEqual(c.rows.map((x) => x.lbl), ["O'HARE", 'FOREST PARK', 'KIMBALL', 'HARLEM/LAKE', '54TH/CERMAK']);
  assert.deepEqual(c.bars.hidden, ['weather', 'header']);
  // Six destinations on four lines: two columns, every row in a half. No
  // row per line (a line's two destinations side by side, the rest full
  // width; dropped Dec 19, 2026): a layout is all full width or all halves.
  const now = 1_800_000_000;
  const six = ['Howard', '95th', 'Kimball', 'Loop', 'Linden', 'Midway'].map((d, i) => ({ ln: ['RD', 'RD', 'BR', 'BR', 'PR', 'OR'][i], dest: d, full: d, known: true, dir: 1 + (i % 2) * 4, t: now + (i + 2) * 60, s: 0, rn: String(i) }));
  const by = format(six, wide('40380', { showWeather: true }), { now });
  assert.equal(by.view, 'cols2');
  assert.deepEqual(by.rows.map((x) => `${x.h}:${x.lbl}`), ['0:HOWARD', '0:95TH', '0:KIMBALL', '1:LOOP', '1:MIDWAY', '1:LINDEN']);
  assert.ok(by.rows.every((x) => x.y === undefined));
  assert.deepEqual([by.bars.showHeader, by.bars.showWeather], [true, true], 'three a column: room for both bars');
  // A line with three destinations: two columns as well.
  const three = [...six, { ln: 'RD', dest: 'Roosevelt', full: 'Roosevelt', known: true, dir: 5, t: now + 600, s: 0, rn: '9' }];
  const two = format(three, wide('40380', { showWeather: true }), { now });
  assert.equal(two.view, 'cols2');
  assert.deepEqual(two.rows.map((x) => `${x.h}:${x.lbl}`), ['0:HOWARD', '0:95TH', '0:ROOSEVELT', '0:KIMBALL', '1:LOOP', '1:MIDWAY', '1:LINDEN']);
});

test('wide: an alerted row\'s words (aw): the board\'s own, beside three times, 4 px clear', () => {
  // Dec 19, 2026: three times is the baseline for a row with words (they
  // take the fourth and fifth), 4 px clear of the times. The words are the
  // board's own (alertWordChoices), not CTA's: MAJOR DELAYS, else DELAYS
  // where that doesn't fit; DELAYS for other delays; none for anything
  // else, and then the times the name alone allows.
  const r = run('belmont-2026-10-03-2316.json', wide('41320', { wideLayout: 'rows' }), { alerts: new Set(['BR', 'RD']), alertWords: new Map([['BR', 'MAJOR DELAYS'], ['RD', 'SIGNIFICANT DELAYS']]) });
  const by = Object.fromEntries(r.rows.map((x) => [x.lbl, x]));
  assert.equal(by.KIMBALL.aw, 'MAJOR DELAYS');
  assert.equal(by.LOOP.aw, 'MAJOR DELAYS');
  assert.equal(by['95TH/DAN RYAN'].aw, 'DELAYS', 'SIGNIFICANT DELAYS: DELAYS');
  assert.equal(by.HOWARD.aw, 'DELAYS');
  for (const x of r.rows) {
    assert.ok(x.t.length <= 3, `${x.lbl}: three times with words`);
    // 4 px clear: name, 2, circle (5), 3, words, then at least 4 before the times' widest.
    const end = 5 + measure('small', x.lbl) + 2 + 5 + 3 + measure('small', x.aw);
    assert.ok(end + 4 <= 128 - Math.max(widestTimesWidth(x.t.length), worstTimesWidth(x.t, r.now)), `${x.lbl}: 4 px clear`);
  }
  // On the panel too, at the board's own time spacing (review: Roosevelt,
  // MAJOR DELAYS, DUE 11 20 left 2 blank px: the board spaces times 3 px,
  // and the check assumed 2).
  const R = require('./render');
  const t0 = 1_800_000_000;
  for (const mins of [[0, 10, 19, 25, 31], [0, 4, 11, 20, 30], [0, 9, 18], [5, 15, 25]]) {
    for (const [full, ln, words] of [['Roosevelt', 'RD', 'Major Delays'], ['Howard', 'RD', 'Major Delays'], ['Harlem/Lake', 'GR', 'Significant Delays'], ['Forest Park', 'BL', 'Major Delays']]) {
      const as = mins.map((m, i) => ({ ln, dest: full, full, known: true, dir: 5, t: t0 + m * 60 + 30, s: 0, rn: `r${i}` }));
      const fr = format(as, wide('41320', { wideLayout: 'rows' }), { now: t0, alerts: new Set([ln]), alertWords: new Map([[ln, words]]) });
      const row = fr.rows[0];
      if (!row.aw) continue;
      const p = { cols: 128, now: t0, tzo: -21600, screen: 'transit', bright: 100, view: 'dest', header: 'BELMONT', rows: [row], ticker: [], wx: null, warn: null };
      const f = R.render(p);
      const top = R.buildTransitView(p, t0).rows[0].top;
      let redEnd = -1, timeStart = 999;
      for (let y = top; y < top + 5; y++) for (let x = 0; x < 128; x++) {
        const [r, g, b] = f.get(x, y);
        if (r > 100 && g < 40 && b < 40 && x > 40) redEnd = Math.max(redEnd, x);
        if (r > 200 && g > 120 && b < 40) timeStart = Math.min(timeStart, x);
      }
      assert.ok(timeStart - redEnd - 1 >= 4, `${full} ${row.aw} ${mins}: ${timeStart - redEnd - 1} px`);
    }
  }
  // No form fits: no words, and the row keeps the times its name allows.
  const now = 1_800_000_000;
  const ds = [2, 7, 12, 17, 22].map((m, i) => ({ ln: 'YL', dest: 'Skokie', full: 'Dempster-Skokie', known: true, dir: 1, t: now + m * 60, s: 0, rn: String(i) }));
  const y = format(ds, wide('41680', { wideLayout: 'rows' }), { now, alerts: new Set(['YL']), alertWords: new Map([['YL', 'MAJOR DELAYS']]) });
  assert.equal(y.rows[0].aw, undefined);
  const plain = format(ds, wide('41680', { wideLayout: 'rows' }), { now, alerts: new Set(['YL']) });
  assert.equal(y.rows[0].t.length, plain.rows[0].t.length, 'no times given up for words not shown');
  assert.ok(plain.rows[0].t.length > 3);
  // Not a delay (planned work, a reroute): no words, and no times given up.
  const pw = format(ds, wide('41680', { wideLayout: 'rows' }), { now, alerts: new Set(['YL']), alertWords: new Map([['YL', 'PLANNED WORK W/PART CLOSURE']]) });
  assert.deepEqual([pw.rows[0].aw, pw.rows[0].t.length], [undefined, plain.rows[0].t.length]);
  // MAJOR DELAYS where it fits, DELAYS where it doesn't (95th/Dan Ryan).
  const rd = run('belmont-2026-10-03-2316.json', wide('41320', { wideLayout: 'rows' }), { alerts: new Set(['RD']), alertWords: new Map([['RD', 'Major Delays']]) });
  const byRd = Object.fromEntries(rd.rows.map((x) => [x.lbl, x.aw]));
  assert.deepEqual([byRd.HOWARD, byRd['95TH/DAN RYAN']], ['MAJOR DELAYS', 'DELAYS']);
  // Halves and the chronological list never get words.
  const s = run('belmont-2026-10-03-2316.json', wide('41320'), { alerts: new Set(['BR']), alertWords: new Map([['BR', 'MAJOR DELAYS']]) });
  assert.ok(s.rows.every((x) => x.aw === undefined));
});

test('wide: a name that would crowd its times keeps fewer times instead', () => {
  const now = 1_800_000_000;
  const arrivals = [10, 11, 12, 13, 14].map((m, i) => ({ ln: 'BL', dest: 'Forest', full: 'Forest Park Via Harlem', known: true, dir: 5, t: now + m * 60, s: 0, rn: String(100 + i) }));
  const r = format(arrivals, wide('40380', { wideLayout: 'rows' }), { now });
  assert.equal(r.view, 'dest');
  const row = r.rows[0];
  assert.ok(row.t.length < 5, `${row.t.length} times`);
  assert.equal(row.lbl, 'FOREST PARK VIA HARLEM');
  assert.ok(row.t.length >= 2, 'it keeps what fits');
  assert.ok(5 + measure('small', row.lbl) + 3 + worstTimesWidth(row.t, now) <= 128);
});

test('wide: alerted rows get the alert label in every layout', () => {
  const s = run('belmont-2026-10-03-2316.json', wide('41320'), { alerts: new Set(['BR']) });
  const br = s.rows.filter((x) => x.ln === 'BR');
  assert.ok(br.every((x) => x.a === 1 && typeof x.al === 'string'));
  const d = run('belmont-2026-10-03-2316.json', wide('41320', { wideLayout: 'rows' }), { alerts: new Set(['RD']) });
  assert.ok(d.rows.filter((x) => x.ln === 'RD').every((x) => x.a === 1 && x.al === x.lbl));
});

test('wide layouts: denser at once, back to a sparser one only after it has fit for WIDE_VIEW_HOLD s', () => {
  const now = 1_800_000_000;
  const arr = (dests) => dests.map(([ln, d], i) => ({ ln, dest: d, full: d, known: true, dir: 1 + (i % 2) * 4, t: now + 3000 + i * 60, s: 0, rn: String(i) }));
  const six = arr([['RD', 'Howard'], ['RD', '95th'], ['BR', 'Kimball'], ['BR', 'Loop'], ['PR', 'Linden'], ['OR', 'Midway']]);
  const three = six.slice(0, 3);
  const cfg = wide('40380', { showWeather: true });
  let r = format(six, cfg, { now });
  assert.equal(r.view, 'cols2');
  // Down to three destinations: rows would fit, but two columns hold.
  let prev = r.viewState;
  r = format(three, cfg, { now: now + 20, prevView: prev });
  assert.equal(r.view, 'cols2', 'held');
  assert.equal(r.viewState.fitSince, now + 20);
  prev = r.viewState;
  r = format(three, cfg, { now: now + 20 + WIDE_VIEW_HOLD - 1, prevView: prev });
  assert.equal(r.view, 'cols2');
  r = format(three, cfg, { now: now + 20 + WIDE_VIEW_HOLD, prevView: r.viewState });
  assert.equal(r.view, 'dest', 'fit long enough');
  assert.equal(r.viewState.fitSince, null);
  // Denser right away.
  assert.equal(format(six, cfg, { now, prevView: { view: 'dest', fitSince: null } }).view, 'cols2');
  // A board's held view from before Dec 19, 2026 (one row per line, no
  // longer built) gives way at once.
  r = format(three, cfg, { now, prevView: { view: 'byline', fitSince: null } });
  assert.equal(r.view, 'dest');
  assert.equal(format(six, cfg, { now, prevView: { view: 'byline', fitSince: now } }).view, 'cols2');
});

test('wide ticker: full names; a line with a major alert gives up room for the circle after its name', () => {
  const now = 1_800_000_000;
  const long = 'Harlem/Lake via the Loop elevated';
  const shown = [{ ln: 'G', dest: 'Harlem', full: long, t: now + 600, s: 0 }, { ln: 'BL', dest: "O'Hare", full: long, t: now + 900, s: 0 }];
  const r = format(shown.map((a, i) => ({ ...a, known: true, dir: 1, rn: String(i) })), wide('40380'), { now, alerts: new Set(['BL']) });
  const [g, bl] = r.ticker;
  assert.ok(measure('5x7', g.d) <= WIDE_TICKER_DEST_PX && measure('5x7', g.d) > WIDE_TICKER_DEST_PX - 6, g.d);
  assert.equal(bl.a, 1);
  assert.ok(measure('5x7', bl.d) <= WIDE_TICKER_DEST_PX - WIDE_TICKER_ALERT_GAP - 5, bl.d);
});

test('wide: inbound | outbound where the compass doesn\'t give a split; toward the Loop on the left', () => {
  // California (Blue, O'Hare branch, diagonal): trDr 5 (Forest Park) is inbound.
  const now = 1_800_000_000;
  const a = (ln, dest, dir, m) => ({ ln, dest, full: dest, known: true, dir, t: now + m * 60, s: 0, rn: `${ln}${m}` });
  let r = format([a('BL', "O'Hare", 1, 3), a('BL', 'Forest', 5, 4)], wide('40570'), { now });
  assert.equal(r.view, 'split');
  assert.deepEqual(r.halves, ['INBOUND', 'OUTBOUND']);
  assert.deepEqual(r.rows.map((x) => `${x.h}:${x.lbl}`), ['0:FOREST', "1:O'HARE"]);
  // Sedgwick (Brown west, Purple north): Loop-bound trains of both lines inbound.
  r = format([a('BR', 'Kimball', 1, 2), a('BR', 'Loop', 5, 3), a('PR', 'Linden', 1, 5), a('PR', 'Loop', 5, 6)], wide('40800'), { now });
  assert.deepEqual(r.halves, ['INBOUND', 'OUTBOUND']);
  assert.deepEqual(r.rows.map((x) => `${x.h}:${x.ln}:${x.lbl}`), ['0:BR:LOOP', '0:PR:LOOP', '1:BR:KIMBALL', '1:PR:LINDEN']);
});

test('wide: an end of the line is departing to | arriving from (trains ending their runs here, by where they came from)', () => {
  const r = run('howard-2026-10-03-2316.json', wide('40900'));
  assert.equal(r.view, 'split');
  assert.deepEqual(r.halves, ['DEPARTING TO', 'ARRIVING FROM']);
  assert.deepEqual(r.rows.map((x) => `${x.h}:${x.ln}:${x.lbl}`), ['0:RD:95TH', '0:PR:LINDEN', '1:PR:LINDEN', '1:RD:95TH', '1:YL:SKOKIE']);
  // Trains ending here are only in the arriving half: not the ticker or other layouts.
  assert.ok(r.ticker.every((t) => t.d !== 'Howard'));
  const rows = run('howard-2026-10-03-2316.json', wide('40900', { wideLayout: 'rows' }));
  assert.deepEqual(rows.rows.map((x) => x.lbl), ['95TH/DAN RYAN', 'LINDEN']);
  // Green's south ends share a direction: the line's name.
  const now = 1_800_000_000;
  const g = format([
    { ln: 'GR', dest: 'Ashland', full: 'Ashland/63rd', known: true, dir: 5, t: now + 120, s: 1, rn: '1' },
    { ln: 'GR', arr: 1, dest: null, full: null, dir: 1, t: now + 300, s: 0, rn: '2' },
  ], wide('40020'), { now });
  assert.deepEqual(g.rows.map((x) => `${x.h}:${x.lbl}`), ['0:ASHLAND', '1:GREEN']);
  // No departures, trains arriving (Dec 19, 2026: it was the no-trains
  // screen): the split, NO TRAINS under DEPARTING TO.
  const only = format([{ ln: 'GR', arr: 1, dest: null, dir: 1, t: now + 300, s: 0, rn: '2' }], wide('40020'), { now });
  assert.deepEqual([only.view, only.halves, only.rows.map((x) => `${x.h}:${x.lbl}`)], ['split', ['DEPARTING TO', 'ARRIVING FROM'], ['1:GREEN']]);
  // Nothing either way: the no-trains screen.
  assert.notEqual(format([], wide('40020'), { now }).view, 'split');
});

test('an end of the line with nothing departing: the trains arriving, under ARRIVING FROM (arr), on both widths', () => {
  // Howard, Oct 3, 11:16 PM, with its departures taken out (late at night
  // Train Tracker can list only trains ending their runs there). It showed
  // NO TRAINS beside 11 arriving trains (owner, Dec 19, 2026).
  const json = load('howard-2026-10-03-2316.json');
  json.ctatt.eta = json.ctatt.eta.filter((e) => e.destNm === 'Howard');
  const arr = normalize(json, { log: quiet });
  const now = nowOf(json);
  // A 64: no rows (builds from before show the no-trains screen), and the
  // arriving rows in `arr`, by where they came from, soonest first, one
  // fewer than the rows that fit (the label takes the first row's place).
  const r = format(arr, { ...base, station: { mapid: '40900' } }, { now });
  assert.deepEqual(r.rows, []);
  assert.deepEqual(r.arr.map((x) => `${x.ln}:${x.lbl}:${x.t.length}`), ['PR:LINDEN:2', 'RD:95TH:3', 'YL:SKOKIE:1']);
  assert.deepEqual([r.bars.showHeader, r.view], [true, 'dest']);
  const wx = format(arr, { ...base, showWeather: true, station: { mapid: '40900' } }, { now });
  // With the weather strip on, it stays (review: hidden to fit, it was gone
  // from older builds' no-trains screen too): the label and two rows.
  assert.deepEqual([wx.arr.length, wx.bars.showWeather, wx.bars.hidden], [2, true, []]);
  // A 128 on the rows layout: full names in `arr`. The split: its arriving half.
  const w = format(arr, wide('40900', { wideLayout: 'rows' }), { now });
  assert.deepEqual([w.view, w.rows, w.arr.map((x) => x.lbl)], ['dest', [], ['LINDEN', '95TH/DAN RYAN', 'DEMPSTER-SKOKIE']]);
  const sp = format(arr, wide('40900'), { now });
  assert.deepEqual([sp.view, sp.arr, sp.rows.map((x) => `${x.h}:${x.lbl}`)], ['split', undefined, ['1:LINDEN', '1:95TH', '1:SKOKIE']]);
  // A board with a destination list: the arriving trains of its lines only
  // (review: a Howard board set to Skokie showed Red trains arriving).
  const yl = format(arr, { ...base, rows: ['YL:Skokie'], station: { mapid: '40900' } }, { now });
  assert.deepEqual(yl.arr.map((x) => x.ln), ['YL']);
  const rd = format(arr, { ...base, rows: ['RD:95th'], station: { mapid: '40900' } }, { now });
  assert.deepEqual(rd.arr.map((x) => x.ln), ['RD']);
  const sk = format(arr.filter((a) => a.ln !== 'YL'), { ...base, rows: ['YL:Skokie'], station: { mapid: '40900' } }, { now });
  assert.deepEqual([sk.rows, sk.arr], [[], undefined], 'none of its lines arriving: the no-trains screen');
  const wsk = format(arr.filter((a) => a.ln !== 'YL'), wide('40900', { rows: ['YL:Skokie'] }), { now });
  assert.notEqual(wsk.view, 'split', 'the split too');
  // A departure listed: departures only, as before.
  const both = format(normalize(load('howard-2026-10-03-2316.json'), { log: quiet }), { ...base, station: { mapid: '40900' } }, { now });
  assert.deepEqual([both.arr, both.rows.map((x) => x.lbl)], [undefined, ['95TH', 'LINDEN']]);
});

test('wide: a half with more than three destinations shows its three soonest, held as on the 64 board', () => {
  // Logan Square (Blue): four outbound destinations. The split stays (Dec 19,
  // 2026; it fell to two columns, mixing the directions across the line).
  const now = 1_800_000_000;
  const a = (dest, dir, m, rn) => ({ ln: 'BL', dest, full: dest, known: true, dir, t: now + m * 60, s: 0, rn });
  const out = (cum) => [a("O'Hare", 1, 4, '1'), a('Rosemont', 1, 9, '2'), a('Jeff Pk', 1, 7, '3'), a('Cumberld', 1, cum, '4')];
  const inb = [a('Forest Pk', 5, 3, '5'), a('UIC', 5, 6, '6')];
  let r = format([...out(12), ...inb], wide('41020'), { now });
  assert.equal(r.view, 'split');
  assert.deepEqual(r.halves, ['INBOUND', 'OUTBOUND']);
  assert.deepEqual(r.rows.map((x) => `${x.h}:${x.lbl}`), ['0:FOREST PK', '0:UIC', '1:JEFF PK', "1:O'HARE", '1:ROSEMONT']);
  assert.deepEqual(Object.keys(r.viewState.soon.halves[1]).length, 3);
  assert.equal(r.viewState.soon.halves[0], null, 'the inbound half needed no pick');
  // Cumberland comes sooner than Rosemont, but by less than SWAP_MARGIN: Rosemont holds.
  r = format([...out(8.5), ...inb], wide('41020'), { now, prevView: r.viewState });
  assert.ok(r.rows.some((x) => x.lbl === 'ROSEMONT') && !r.rows.some((x) => x.lbl === 'CUMBERLD'));
  // By more: it takes Rosemont's place.
  r = format([...out(9 - (SWAP_MARGIN + 30) / 60), ...inb], wide('41020'), { now, prevView: r.viewState });
  assert.ok(!r.rows.some((x) => x.lbl === 'ROSEMONT') && r.rows.some((x) => x.lbl === 'CUMBERLD'));
  // An end of the line with four departures: the three soonest depart.
  const h = (ln, dest, dir, m, rn) => ({ ln, dest, full: dest, known: true, dir, t: now + m * 60, s: 0, rn });
  const howard = format([h('RD', '95th', 5, 3, 'a'), h('PR', 'Linden', 1, 8, 'b'), h('PR', 'Loop', 5, 2, 'c'), h('YL', 'Skokie', 1, 6, 'd')], wide('40900'), { now });
  assert.deepEqual([howard.view, howard.halves], ['split', ['DEPARTING TO', 'ARRIVING FROM']]);
  assert.deepEqual(howard.rows.map((x) => `${x.h}:${x.lbl}`), ['0:95TH', '0:LOOP', '0:SKOKIE']);
});

test('wide: more destinations than two columns hold -> the soonest ones, still two columns', () => {
  const t0 = 1_800_000_000;
  const lines = ['RD', 'BL', 'BR', 'GR', 'OR', 'PR'];
  // 12 destinations, two per line; the later a line, the sooner its trains.
  const arr = lines.flatMap((ln, i) => [1, 5].map((dir) => ({ ln, dest: `D${i}${dir}`, known: true, dir, t: t0 + 60 * (20 - 2 * i + (dir === 5 ? 1 : 0)), s: 0, rn: `${i}${dir}` })));
  const cfg = { ...wide('40380'), wideLayout: 'rows' };
  const r = format(arr, cfg, { now: t0 });
  assert.equal(r.view, 'cols2');
  assert.equal(r.viewState.view, 'soonest');
  assert.equal(r.rows.length, 8);
  assert.deepEqual(r.rows.map((x) => x.h), [0, 0, 0, 0, 1, 1, 1, 1]);
  // The two lines with the latest trains (Red, Blue) are the ones left out.
  assert.deepEqual([...new Set(r.rows.map((x) => x.ln))], ['BR', 'GR', 'OR', 'PR']);
  assert.ok(r.rows.every((x) => !('rn' in x)));
  assert.equal(Object.keys(r.viewState.soon).length, 8);
  // Ten fit two columns again (five a column, the header making room): held as the soonest layout for the hold first.
  const ten = arr.slice(2);
  const held = format(ten, cfg, { now: t0 + 10, prevView: r.viewState });
  assert.deepEqual([held.view, held.viewState.view, held.rows.length], ['cols2', 'soonest', 8]);
  const back = format(ten, cfg, { now: t0 + 10 + WIDE_VIEW_HOLD, prevView: held.viewState });
  assert.deepEqual([back.view, back.viewState.view, back.rows.length], ['cols2', 'cols2', 10]);
  assert.equal(format(arr, { ...cfg, busyView: 'chrono' }, { now: t0 }).view, 'chrono');
});

test('wide with buses: trains | buses, the split up to three destinations, else two columns', () => {
  const t0 = 1_800_000_000;
  const a = (ln, dest, dir, m, rn) => ({ ln, dest, known: true, dir, t: t0 + m * 60, s: 0, rn });
  const bus = (lbl, t) => ({ ln: 'BUS', lbl, t, s: t.map(() => 0), a: 0, k: 1, h: 1 });
  const busRows = [bus('22 SB', [t0 + 300]), bus('96 WB', [])];
  const morse = [a('RD', 'Howard', 1, 2, '1'), a('RD', '95th', 5, 3, '2')];
  const cfg = { ...wide('40100'), showWeather: true };
  let r = format(morse, cfg, { now: t0, busRows });
  assert.deepEqual([r.view, r.halves, r.viewState.view], ['split', ['TRAINS', 'BUSES'], 'bussplit']);
  assert.deepEqual(r.bars, { showHeader: false, showWeather: true, hidden: ['header'] }, 'no station line; the weather strip (Dec 19, 2026)');
  assert.deepEqual(r.rows.map((x) => [x.ln, x.lbl, x.h]), [['RD', 'HOWARD', 0], ['RD', '95TH', 0], ['BUS', '22 SB', 1], ['BUS', '96 WB', 1]]);
  assert.deepEqual(r.ticker.map((x) => x.ln), ['RD', 'RD']);
  // No trains: the buses alone (the board's left half says so).
  assert.deepEqual(format([], cfg, { now: t0, busRows }).rows.map((x) => x.ln), ['BUS', 'BUS']);
  // The rows layout: two columns under the header, the weather strip kept.
  r = format(morse, { ...cfg, wideLayout: 'rows' }, { now: t0, busRows });
  assert.deepEqual([r.view, r.viewState.view, r.bars.showHeader, r.bars.showWeather, 'halves' in r], ['cols2', 'buscols', true, true, false]);
  // Belmont at rush, six destinations: the four soonest on the left.
  const rush = [a('BR', 'Kimball', 1, 1, '401'), a('RD', '95th', 5, 2, '801'), a('PR', 'Loop', 5, 3, '501'), a('RD', 'Howard', 1, 4, '802'), a('BR', 'Loop', 5, 5, '402'), a('PR', 'Linden', 1, 7, '502')];
  r = format(rush, cfg, { now: t0, busRows });
  assert.deepEqual([r.view, r.bars.showHeader, r.bars.showWeather], ['cols2', true, false]);
  assert.deepEqual(r.rows.map((x) => `${x.ln} ${x.lbl} ${x.h}`), ['RD HOWARD 0', 'RD 95TH 0', 'BR KIMBALL 0', 'PR LOOP 0', 'BUS 22 SB 1', 'BUS 96 WB 1']);
  assert.equal(Object.keys(r.viewState.soon).length, 4);
  // Back to three destinations: two columns for the hold, then the split.
  const held = format(morse, cfg, { now: t0 + 10, busRows, prevView: r.viewState });
  assert.deepEqual([held.view, held.viewState], ['cols2', { view: 'buscols', fitSince: t0 + 10 }]);
  assert.equal(format(morse, cfg, { now: t0 + 10 + WIDE_VIEW_HOLD, busRows, prevView: held.viewState }).view, 'split');
  // No buses: the usual layouts.
  assert.equal(format(morse, cfg, { now: t0, busRows: [] }).viewState.view, 'split');
  assert.deepEqual(format(morse, cfg, { now: t0, busRows: [] }).halves, ['INBOUND', 'OUTBOUND']);
});

test('64 rows: a name that fits beside three times keeps them; a longer one stays whole beside two', () => {
  const now = 1_800_000_000;
  const a = (ln, dest, dir, at) => at.map((m, i) => ({ ln, dest, known: true, dir, t: now + m * 60, s: 0, rn: `${ln}${dest}${i}` }));
  const of = (at) => format([...a('BL', "O'Hare", 1, at), ...a('BL', 'Rosemont', 1, at), ...a('BL', 'Forest Pk', 5, at), ...a('GR', 'Ashl/63', 5, at), ...a('GR', 'Cg Grove', 5, at)], { ...base, showHeader: false }, { now }).rows.map((r) => [r.lbl, r.t.length]);
  const want = [["O'HARE", 3], ['ROSEMONT', 2], ['FOREST PK', 2], ['ASHL/63', 3], ['CG GROVE', 2]];
  assert.deepEqual(of([11, 22, 31]), want);
  assert.deepEqual(of([3, 5, 8]), want, 'the count follows the name, not how wide the times are now');
  // 27 px beside the widest three times, 36 px beside two.
  assert.equal(63 - 3 - widestTimesWidth(3) - 5 + 1, 27);
  assert.equal(63 - 3 - widestTimesWidth(2) - 5 + 1, 36);
  assert.deepEqual(['ASHL/63', 'CG GROVE', 'FOREST PK'].map((n) => measure('small', n)), [27, 29, 33]);
});

test('destination names: Cumberland short as CUMBERLD; a comma without the space after it', () => {
  // Dec 19, 2026 (review: CUMBERLA in a half read as a typo; `LOOP, MIDWAY`
  // left a 6 px gap).
  const { shortDest, fullDest } = require('./destinations');
  const { halfRow } = require('./arrivals');
  assert.deepEqual(shortDest('Cumberland'), { name: 'Cumberld', known: true });
  assert.equal(fullDest('Cumberland'), 'Cumberland', 'whole on a 128 row');
  assert.equal(measure('small', 'CUMBERLD'), 31, 'two times on a 64 (36 px) and in a half (34), as Rosemont');
  assert.equal(shortDest('Loop, Midway').name, 'Loop,Midway');
  assert.equal(fullDest('Loop,  Midway'), 'Loop,Midway');
  const now = 1_800_000_000;
  const [row] = format([3, 9, 15].map((m, i) => ({ ln: 'BL', dest: 'Cumberld', known: true, dir: 1, t: now + m * 60, s: 0, rn: String(i) })), base, { now }).rows;
  assert.deepEqual([row.lbl, row.t.length], ['CUMBERLD', 2]);
  assert.equal(halfRow({ ln: 'BL', dest: 'Cumberld', items: [3, 9, 15].map((m) => ({ t: now + m * 60, s: 0 })) }, 1, now, false).t.length, 2);
});

test('64 rows: a name too long beside two times is still cut, and keeps both', () => {
  const now = 1_800_000_000;
  const items = [10, 22, 31].map((m, i) => ({ ln: 'BL', dest: 'Cumberland', known: true, dir: 1, t: now + m * 60, s: 0, rn: String(i) }));
  const [row] = format(items, base, { now }).rows;
  assert.equal(row.t.length, 2);
  assert.ok(measure('small', row.lbl) <= 36 && row.lbl !== 'CUMBERLAND' && row.lbl.startsWith('CUMBER'), row.lbl);
});

test('64 rows: an alerted Forest Park row is cut and keeps two times', () => {
  const now = 1_800_000_000;
  const items = [10, 22, 31].map((m, i) => ({ ln: 'BL', dest: 'Forest Pk', known: true, dir: 5, t: now + m * 60, s: 0, rn: String(i) }));
  const [row] = format(items, base, { now, alerts: new Set(['BL']) }).rows;
  assert.equal(row.al, 'FOREST' + String.fromCodePoint(G.CUT));
  assert.equal(row.t.length, 2);
});

test('Train Tracker names map to the new short names; a 64 ticker beside `min` gets them cut', () => {
  const { shortDest } = require('./destinations');
  const { ligatures } = require('./fonts');
  assert.equal(shortDest('Forest Park').name, 'Forest Pk');
  assert.equal(shortDest('63rd Street').name, 'Ashl/63');
  assert.equal(shortDest('Ashland/63rd').name, 'Ashl/63');
  assert.equal(shortDest('Cottage Grove').name, 'Cg Grove');
  const now = 1_800_000_000;
  const t = (dest) => format([{ ln: 'GR', dest, known: true, dir: 5, t: now + 300, s: 0 }], base, { now }).ticker[0].d;
  assert.equal(t('Forest Pk'), 'Forest');
  assert.equal(t('Ashl/63'), 'Ashl/6');
  assert.equal(t('Cg Grove'), 'Cg Grov');
  for (const n of ['Forest Pk', 'Ashl/63', 'Cg Grove']) assert.ok(measure('5x7', ligatures(t(n))) <= TICKER_DEST_PX);
});

test('64 ticker with a lowercase m (tickerM): 41 px for the name, the new short names whole', () => {
  const { TICKER_M_DEST_PX } = require('./arrivals');
  const { ligatures } = require('./fonts');
  // Name from x6; a two-digit time, 1 px and the 5 px m end at column 63; 2 px clear.
  assert.equal(TICKER_M_DEST_PX, 41);
  assert.equal(63 - (measure('5x7', '99') + 1 + measure('5x7', 'm')) - 2 - 6 + 1, 41);
  const now = 1_800_000_000;
  const d = (dest, opts = {}, cfg = base) => format([{ ln: 'BL', dest, full: `${dest} (full)`, known: true, dir: 5, t: now + 300, s: 0 }], cfg, { now, ...opts }).ticker[0].d;
  for (const name of ['Forest Pk', 'Ashl/63', 'Cg Grove', '54/Crmk', 'Rosemont', 'Jeff Pk']) assert.equal(d(name, { tickerM: true }), ligatures(name), name);
  assert.equal(measure('5x7', 'Forest Pk'), 41);
  // Still too long: cut, within the room.
  const cumb = d('Cumberland', { tickerM: true });
  assert.ok(cumb !== 'Cumberland' && measure('5x7', cumb) <= 41, cumb);
  // Without it (firmware that draws `min`): cut to 32 px.
  assert.equal(d('Forest Pk'), 'Forest');
  assert.equal(d('Rosemont'), d('Rosemont', { tickerM: false }));
  assert.ok(measure('5x7', d('Rosemont')) <= TICKER_DEST_PX);
  // Two panels: the full name either way.
  const wide = { ...base, cols: 128, station: { mapid: '40380' } };
  assert.equal(d('Forest Pk', { tickerM: true }, wide), d('Forest Pk', {}, wide));
});

test('64 rows: a row\'s count of times holds as its trains count down, through DUE', () => {
  const t0 = 1_800_000_000;
  const trains = (ln, dest, dir) => [12, 24, 36, 48].map((m, i) => ({ ln, dest, known: true, dir, t: t0 + m * 60, s: 0, rn: `${dest}${i}` }));
  const all = [...trains('BL', "O'Hare", 1), ...trains('BL', 'Forest Pk', 5), ...trains('GR', 'Ashl/63', 5), ...trains('GR', 'Cg Grove', 5)];
  const want = { "O'HARE": 3, 'FOREST PK': 2, 'ASHL/63': 3, 'CG GROVE': 2 };
  for (const alerts of [new Set(), new Set(['BL', 'GR'])]) {
    // Every 20 s until the first train of each has gone and the next is DUE.
    for (let now = t0; now <= t0 + 24 * 60; now += 20) {
      const live = all.filter((a) => a.t > now - 30);
      for (const r of format(live, { ...base, showHeader: false }, { now, alerts }).rows) {
        const name = (r.al || r.lbl).replace(String.fromCodePoint(G.CUT), '');
        const full = Object.keys(want).find((n) => n.startsWith(name));
        // Alerted, the circle takes the third time from ASHL/63 too (O'HARE
        // and its circle still fit beside three), and nothing goes below two.
        assert.equal(r.t.length, alerts.size && full !== "O'HARE" ? 2 : want[full], `${full} at +${now - t0}s${alerts.size ? ' (alert)' : ''}`);
      }
    }
  }
});
