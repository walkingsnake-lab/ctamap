'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const draw = require('./render');
const { liveRows, easeInOut } = require('./draw');
const { measure } = require('./fonts');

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

test('liveRows drops arrivals 30 s past and removes empty rows', () => {
  const p = payload([
    { ln: 'RD', lbl: 'HOWARD', t: [NOW - 40, NOW + 300], s: [0, 1], a: 0 },
    { ln: 'RD', lbl: '95TH', t: [NOW - 31], s: [0], a: 0 },
  ]);
  const rows = liveRows(p, NOW);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].t, [NOW + 300]);
  assert.deepEqual(rows[0].s, [1]); // schedule flags stay aligned
});

test('liveRows holds a train past its drop time until a payload made after that moment', () => {
  const rows = [{ ln: 'RD', lbl: 'HOWARD', t: [NOW - 45, NOW - 55, NOW + 300], s: [0, 0, 0], a: 0 }];
  // A 20 s old payload predates NOW-45's drop time (NOW-15): the server may
  // have pushed its time later since, so it stays. NOW-55's drop time
  // (NOW-25) came before the payload, which settles it: dropped.
  assert.deepEqual(liveRows({ ...payload(rows), now: NOW - 20 }, NOW)[0].t, [NOW - 45, NOW + 300]);
  // A payload made after their drop times (it would no longer list them): dropped.
  assert.deepEqual(liveRows({ ...payload(rows), now: NOW }, NOW)[0].t, [NOW + 300]);
  // With no fresh payload at all, held at most HOLD_MAX past the grace.
  const old = [{ ln: 'RD', lbl: 'HOWARD', t: [NOW - 89, NOW - 91, NOW + 300], s: [0, 0, 0], a: 0 }];
  assert.deepEqual(liveRows({ ...payload(old), now: NOW - 100 }, NOW)[0].t, [NOW - 89, NOW + 300]);
  assert.equal(require('./draw').HOLD_MAX, 60);
});

test('transitTexts keys each slot for change detection', () => {
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(12), min(20)], s: [0, 0], a: 0 }]);
  assert.deepEqual(draw.transitTexts(p, NOW), { 'RD:HOWARD:0': '12', 'RD:HOWARD:1': '20' });
});

test('per-digit roll: only the changed digit moves; finished roll equals a static frame', () => {
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(11)], s: [0], a: 0 }]);
  const still = draw.renderTransit(p);
  const done = draw.renderTransit(p, { rolls: { 'RD:HOWARD:0': { from: '12', p: 1 } } });
  assert.deepEqual(done.px, still.px);
  const mid = draw.renderTransit(p, { rolls: { 'RD:HOWARD:0': { from: '12', p: 0.5 } } });
  const top = draw.rowTops(1, true, false)[0];
  // "11" is 7px wide ending at column 63: tens digit in 57-59, ones in 61-63.
  const tens = (f) => count(f, draw.C.amber, 57, top, 59, top + 4);
  const ones = (f) => count(f, draw.C.amber, 61, top, 63, top + 4);
  assert.equal(tens(mid), tens(still), 'unchanged tens digit stays put');
  assert.notEqual(ones(mid), ones(still), 'ones digit is mid-roll');
  // Nothing escapes the row's 5px band.
  assert.equal(count(mid, draw.C.amber, 0, 0, 63, top - 1), 0);
  assert.equal(count(mid, draw.C.amber, 0, top + 5, 63, 31), 0);
});

test('whole-cell roll when the length changes or DUE is involved', () => {
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(9)], s: [0], a: 0 }]);
  const top = draw.rowTops(1, true, false)[0];
  const mid = draw.renderTransit(p, { rolls: { 'RD:HOWARD:0': { from: '10', p: 0.5 } } });
  // The old "10" has a tens digit left of the new single digit; mid-roll, some of it is still visible.
  assert.ok(count(mid, draw.C.amber, 50, top, 59, top + 4) > 0);
  const due = payload([{ ln: 'RD', lbl: 'HOWARD', t: [NOW + 30], s: [0], a: 0 }]);
  const toDue = draw.renderTransit(due, { rolls: { 'RD:HOWARD:0': { from: '2', p: 0.5 } } });
  assert.ok(count(toDue, draw.C.amber, 40, top, 63, top + 4) > 0);
});

test('ticker slide moves the page up and brings the next page in from below', () => {
  const items = [1, 2, 3, 4].map((m, i) => ({ ln: i < 2 ? 'RD' : 'BL', d: `T${m}`, t: min(m * 5), s: 0, a: 0 }));
  const p = payload([], items);
  const red = '#' + [0xc6, 0x0c, 0x30].map((v) => Math.round(v * 0.55).toString(16).padStart(2, '0')).join('');
  const blue = '#' + [0x00, 0xa1, 0xde].map((v) => Math.round(v * 0.55).toString(16).padStart(2, '0')).join('');
  const start = draw.renderTicker(p, { page: 0, slide: 0 });
  const half = draw.renderTicker(p, { page: 0, slide: 0.5 });
  const end = draw.renderTicker(p, { page: 0, slide: 1 });
  const page1 = draw.renderTicker(p, { page: 1, slide: 0 });
  assert.ok(count(start, red, 10, 7, 60, 31) > 0 && count(start, blue, 10, 7, 60, 31) === 0);
  assert.ok(count(half, red, 10, 7, 60, 31) > 0 && count(half, blue, 10, 7, 60, 31) > 0);
  assert.deepEqual(end.px, page1.px);
  // The header is never covered by sliding rows.
  assert.equal(count(half, red, 0, 0, 63, 6), 0);
  assert.equal(draw.tickerPages(p, NOW), 2);
});

test('ticker wraps from the last page back to the first', () => {
  const items = [1, 2, 3].map((m) => ({ ln: 'RD', d: `T${m}`, t: min(m * 5), s: 0, a: 0 }));
  const p = payload([], items);
  assert.deepEqual(draw.renderTicker(p, { page: 1, slide: 1 }).px, draw.renderTicker(p, { page: 0 }).px);
});

test('easing is monotonic from 0 to 1', () => {
  let prev = -1;
  for (let i = 0; i <= 20; i++) { const v = easeInOut(i / 20); assert.ok(v >= prev); prev = v; }
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
});

test('a full row tightens the gaps between times to 2px instead of overlapping the label', () => {
  const t = [NOW + 30, min(15), min(32)]; // DUE 15 32
  const p = payload([{ ln: 'BR', lbl: 'KIMBALL', t, s: [0, 0, 0], a: 0 }]);
  const f = draw.renderTransit(p);
  const top = draw.rowTops(1, true, false)[0];
  // KIMBALL ends at x=31; nothing amber may appear before x=35 (3px gap).
  assert.equal(count(f, draw.C.amber, 0, top, 34, top + 4), 0);
  assert.ok(count(f, draw.C.amber, 35, top, 45, top + 4) > 0); // DUE starts at 35
  // A short label keeps the normal 3px spacing.
  const roomy = draw.renderTransit(payload([{ ln: 'RD', lbl: 'LOOP', t, s: [0, 0, 0], a: 0 }]));
  assert.equal(count(roomy, draw.C.amber, 0, top, 32, top + 4), 0);
  assert.ok(count(roomy, draw.C.amber, 33, top, 43, top + 4) > 0); // DUE starts at 33
});

// ---- transit animator ----

test('animator: a departing DUE fades out in place while the next time brightens; nothing rolls', () => {
  // Later steps carry a payload made at that time: the board drops a
  // departed train only on a payload made after its drop moment.
  // Times chosen so the 7 and 16 don't tick over during the 55 s below.
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [NOW + 20, NOW + 7 * 60 + 58, NOW + 16 * 60 + 58], s: [0, 0, 0], a: 0 }]);
  const anim = draw.createTransitAnimator();
  const first = anim.step(p, NOW, 0);
  const [due, seven, sixteen] = first.rows[0].cells;
  assert.equal(due.text, 'DUE');
  // 55 s later the DUE train is gone from the live list (30 s grace).
  const t = 1000;
  const v = anim.step({ ...p, now: NOW + 55 }, NOW + 55, t);
  const cells = v.rows[0].cells;
  const leaving = cells.find((c) => c.id === due.id);
  assert.ok(leaving && leaving.alpha === 1 && leaving.text === 'DUE', 'starts fading from full');
  const mid = anim.step({ ...p, now: NOW + 55 }, NOW + 55, t + draw.FADE_MS / 2).rows[0].cells;
  const half = mid.find((c) => c.id === due.id);
  assert.ok(half.alpha > 0 && half.alpha < 1);
  // The remaining times keep their identity and position: no roll, no jump.
  const next = mid.find((c) => c.id === seven.id);
  assert.equal(next.roll, null);
  assert.equal(next.right, seven.right);
  assert.notEqual(next.color, draw.C.amber);        // still easing toward amber
  assert.notEqual(next.color, draw.C.dimAmber);
  const done = anim.step({ ...p, now: NOW + 55 }, NOW + 55, t + draw.FADE_MS + 10).rows[0].cells;
  assert.ok(!done.some((c) => c.id === due.id));
  assert.equal(done.find((c) => c.id === seven.id).color, draw.C.amber);
  assert.ok(done.some((c) => c.id === sixteen.id));
});

test('animator: bunched trains: the departing DUE fades and the next one rolls to DUE in its own place', () => {
  // Later steps carry a payload made at that time: the board drops a
  // departed train only on a payload made after its drop moment.
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [NOW + 20, NOW + 80, NOW + 400], s: [0, 0, 0], a: 0 }]);
  const anim = draw.createTransitAnimator();
  const [due, second, third] = anim.step(p, NOW, 0).rows[0].cells;
  assert.deepEqual([due.text, second.text], ['DUE', '2']);
  anim.step({ ...p, now: NOW + 51 }, NOW + 51, 1000);
  const cells = anim.step({ ...p, now: NOW + 51 }, NOW + 51, 1000 + draw.FADE_MS / 2).rows[0].cells;
  const byId = (c) => cells.find((x) => x.id === c.id);
  assert.ok(byId(due).alpha < 1, 'the departed train fades');
  assert.equal(byId(due).text, 'DUE');
  assert.deepEqual([byId(second).text, byId(second).alpha, byId(second).roll.from], ['DUE', 1, '2']);
  assert.equal(byId(third).alpha, 1);
});

test('animator: a delay on bunched trains keeps every identity', () => {
  const anim = draw.createTransitAnimator();
  const at = (d) => payload([{ ln: 'RD', lbl: 'HOWARD', t: [NOW + 200 + d, NOW + 260 + d, NOW + 600 + d], s: [0, 0, 0], a: 0 }]);
  const a = anim.step(at(0), NOW, 0).rows[0].cells;
  const b = anim.step(at(40), NOW, 100).rows[0].cells;
  assert.deepEqual(b.map((c) => c.id), a.map((c) => c.id));
  assert.ok(b.every((c) => c.alpha === 1));
});

test('animator: a countdown change rolls the same arrival', () => {
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(12)], s: [0], a: 0 }]);
  const anim = draw.createTransitAnimator();
  const a = anim.step(p, NOW, 0).rows[0].cells[0];
  const b = anim.step(p, NOW + 60, 100).rows[0].cells[0];
  assert.equal(a.id, b.id);
  assert.equal(b.text, '11');
  assert.deepEqual(b.roll, { from: '12', p: 0 });
});

test('animator: refreshed predictions keep identity (matched by time)', () => {
  const anim = draw.createTransitAnimator();
  const a = anim.step(payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(5), min(12)], s: [0, 0], a: 0 }]), NOW, 0).rows[0].cells;
  // New update: both trains slipped by 20 s.
  const b = anim.step(payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(5) + 20, min(12) + 20], s: [0, 0], a: 0 }]), NOW, 100).rows[0].cells;
  assert.deepEqual(b.map((c) => c.id), a.map((c) => c.id));
  assert.ok(b.every((c) => c.alpha === 1));
});

test('animator: a row whose last train leaves fades out, then the others slide to their new places', () => {
  const rowsAt = (gone) => [
    { ln: 'RD', lbl: 'HOWARD', t: [min(4)], s: [0], a: 0 },
    { ln: 'RD', lbl: '95TH', t: gone ? [] : [NOW + 10], s: [0], a: 0 },
    { ln: 'BR', lbl: 'KIMBALL', t: [min(9)], s: [0], a: 0 },
  ].filter((r) => r.t.length);
  const anim = draw.createTransitAnimator();
  const v0 = anim.step(payload(rowsAt(false)), NOW, 0);
  const kimball0 = v0.rows.find((r) => r.key === 'BR:KIMBALL').top;
  const v1 = anim.step(payload(rowsAt(true)), NOW + 60, 1000);
  assert.equal(v1.rows.find((r) => r.key === 'RD:95TH').alpha, 1);
  const during = anim.step(payload(rowsAt(true)), NOW + 60, 1000 + draw.FADE_MS / 2);
  assert.ok(during.rows.find((r) => r.key === 'RD:95TH').alpha < 1);
  assert.equal(during.rows.find((r) => r.key === 'BR:KIMBALL').top, kimball0, 'others wait for the fade');
  const after = anim.step(payload(rowsAt(true)), NOW + 60, 1000 + draw.FADE_MS + draw.MOVE_MS + 10);
  assert.ok(!after.rows.some((r) => r.key === 'RD:95TH'));
  assert.deepEqual(after.rows.map((r) => r.top), draw.rowTops(2, true, false));
});

test('animator frames render without errors and match the static frame when settled', () => {
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(3), min(8)], s: [0, 1], a: 0 }]);
  const anim = draw.createTransitAnimator();
  anim.step(p, NOW, 0);
  const view = anim.step(p, NOW, 5000);
  assert.deepEqual(draw.renderTransit(p, { view }).px, draw.renderTransit(p).px);
});

test('ticker pacing is slow: long hold, gentle slide', () => {
  assert.ok(draw.timing({}).pageHold >= 8000);
  assert.ok(draw.timing({}).slide >= 1000);
});

test('speed settings come from the payload, with defaults for anything missing', () => {
  assert.deepEqual(draw.timing({}), { pageHold: 8000, slide: 1200, radarFrame: 500, radarHold: 4000, game: 60 });
  assert.deepEqual(draw.timing({ anim: { pageHold: 5000, game: 30 } }), { pageHold: 5000, slide: 1200, radarFrame: 500, radarHold: 4000, game: 30 });
  // Baseball rotation follows `game`.
  const g = (id) => ({ id, st: 'pre', start: 0, away: {}, home: {} });
  const games = [g(1), g(2)];
  assert.deepEqual([0, 30, 60, 90].map((s) => draw.pickGame(games, 1_800_000_000 + s, 30).i), [0, 1, 0, 1]);
  assert.deepEqual([0, 30, 60, 90].map((s) => draw.pickGame(games, 1_800_000_000 + s).i), [0, 0, 1, 1]);
});

test('ticker row fill follows tickerFill (percent of the line color)', () => {
  const p = payload([], [{ ln: 'RD', d: 'Howard', t: NOW + 300, s: 0, a: 0 }]);
  const at = (fill) => hex(draw.render({ ...p, tickerFill: fill }, { screen: 'ticker' }).get(60, 8));
  const red = [0xc6, 0x0c, 0x30];
  const scaled = (k) => '#' + red.map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
  assert.equal(at(undefined), scaled(0.55));
  assert.equal(at(30), scaled(0.3));
  assert.equal(at(80), scaled(0.8));
});

// ---- chronological view ----

const chronoRow = (ln, lbl, t, rn, s = 0) => ({ ln, lbl, t: [t], s: [s], a: 0, rn });
const chronoPayload = (rows) => ({ ...payload(rows), view: 'chrono' });

test('chrono: "4m" with a 1px gap, DUE bare, right-aligned; first row amber', () => {
  assert.equal(draw.chronoText(min(4), NOW), '4m');
  assert.equal(draw.chronoText(min(12), NOW), '12m');
  assert.equal(draw.chronoText(NOW + 30, NOW), 'DUE');
  const p = chronoPayload([chronoRow('RD', 'HOWARD', min(4), '801'), chronoRow('BR', 'KIMBALL', min(12), '402')]);
  const f = draw.renderTransit(p);
  const [top0, top1] = draw.rowTops(2, true, false);
  // m (5px) ends on the last column; one blank column before it.
  assert.equal(count(f, draw.C.amber, 59, top0, 63, top0 + 4), 10);
  assert.equal(count(f, draw.C.amber, 58, top0, 58, top0 + 4), 0);
  assert.ok(count(f, draw.C.amber, 55, top0, 57, top0 + 4) > 0);
  assert.equal(count(f, draw.C.amber, 0, top1, 63, top1 + 4), 0);
  assert.ok(count(f, draw.C.dimAmber, 50, top1, 63, top1 + 4) > 0);
});

test('chrono: the board shows at most the row cap; extra trains wait', () => {
  const rows = [1, 2, 3, 4, 5, 6].map((m) => chronoRow('BL', "O'HARE", min(m * 3), String(100 + m)));
  const v = draw.buildTransitView(chronoPayload(rows), NOW);
  assert.equal(v.rows.length, 4);
  assert.deepEqual(v.rows.map((r) => r.top), draw.rowTops(4, true, false));
});

test('chrono animator: the first train slides up and out, the list follows, the next train slides in', () => {
  // Later steps carry a payload made at that time: the board drops a
  // departed train only on a payload made after its drop moment.
  const rows = [chronoRow('RD', 'HOWARD', NOW + 10, '801'), ...[4, 7, 9, 12].map((m, i) => chronoRow('BR', 'LOOP', min(m), String(400 + i)))];
  const p = chronoPayload(rows);
  const tops = draw.rowTops(4, true, false);
  const pitch = tops[1] - tops[0];
  const anim = draw.createTransitAnimator();
  const v0 = anim.step(p, NOW, 0);
  assert.deepEqual(v0.rows.map((r) => r.key), ['rn:801', 'rn:400', 'rn:401', 'rn:402']);
  // 45 s later the first train is past the 30 s grace.
  const t = 1000;
  anim.step({ ...p, now: NOW + 45 }, NOW + 45, t);
  const mid = anim.step({ ...p, now: NOW + 45 }, NOW + 45, t + draw.MOVE_MS / 2);
  const by = (v, k) => v.rows.find((r) => r.key === k);
  const gone = by(mid, 'rn:801');
  assert.ok(gone.top < tops[0] && gone.top > tops[0] - pitch, 'departing row moves up');
  assert.ok(gone.alpha < 1 && gone.alpha > 0);
  assert.ok(by(mid, 'rn:400').top < tops[1] && by(mid, 'rn:400').top > tops[0], 'list slides at the same time');
  const incoming = by(mid, 'rn:403');
  assert.ok(incoming.top > tops[3] && incoming.alpha < 1, 'next train comes in from below');
  const end = anim.step({ ...p, now: NOW + 45 }, NOW + 45, t + draw.FADE_MS + 10);
  assert.deepEqual(end.rows.map((r) => r.key), ['rn:400', 'rn:401', 'rn:402', 'rn:403']);
  assert.deepEqual(end.rows.map((r) => r.top), tops);
  assert.equal(by(end, 'rn:400').cells[0].color, draw.C.amber);
  assert.deepEqual(draw.renderTransit({ ...p, now: NOW + 45 }, { now: NOW + 45, view: end }).px, draw.renderTransit({ ...p, now: NOW + 45 }, { now: NOW + 45 }).px);
});

test('chrono animator: two trains swapping order slide past each other, no fade', () => {
  const anim = draw.createTransitAnimator();
  const a = chronoRow('RD', 'HOWARD', min(5), '801');
  const b = chronoRow('RD', '95TH', min(6), '802');
  anim.step(chronoPayload([a, b]), NOW, 0);
  const swapped = chronoPayload([{ ...b, t: [min(4)] }, a]);
  anim.step(swapped, NOW, 1000);
  const mid = anim.step(swapped, NOW, 1000 + draw.MOVE_MS / 2);
  assert.ok(mid.rows.every((r) => r.alpha === 1));
  const end = anim.step(swapped, NOW, 1000 + draw.MOVE_MS + 10);
  assert.equal(end.rows.find((r) => r.key === 'rn:802').top, draw.rowTops(2, true, false)[0]);
});

test('chrono: rows are drawn in time order however the payload lists them', () => {
  // Seen on the board: a DUE train listed below a 5m one.
  const rows = [chronoRow('BR', 'KIMBALL', NOW + 20, '401'), chronoRow('PK', '54/CRMK', min(5), '305'),
    chronoRow('GR', 'HARLEM', NOW + 40, '002'), chronoRow('GR', '63RD', min(5) + 2, '013')];
  const v = draw.buildTransitView(chronoPayload(rows), NOW);
  assert.deepEqual(v.rows.map((r) => r.lbl), ['KIMBALL', 'HARLEM', '54/CRMK', '63RD']);
  assert.deepEqual(v.rows.map((r) => r.cells[0].text), ['DUE', 'DUE', '5m', '5m']);
  assert.deepEqual(v.rows.map((r) => r.num), [1, 2, 3, 4]);
});

test('chrono: every row has its own animator key, even when a run number repeats', () => {
  // A run listed twice (e.g. this trip and the next), and odd numbers like
  // 1000 shared by two trains.
  const rows = [chronoRow('BR', 'KIMBALL', min(2), '1000'), chronoRow('PK', '54/CRMK', min(3), '1000'), chronoRow('BR', 'KIMBALL', min(9), '1225')];
  rows.push(chronoRow('BR', 'KIMBALL', min(14), '1225'));
  const v = draw.buildTransitView(chronoPayload(rows), NOW);
  assert.equal(new Set(v.rows.map((r) => r.key)).size, 4);
  // ...so the animator keeps four rows, each at its own place.
  const anim = draw.createTransitAnimator();
  const shown = anim.step(chronoPayload(rows), NOW, 0);
  assert.equal(shown.rows.length, 4);
  assert.deepEqual(shown.rows.map((r) => r.top).sort((a, b) => a - b), draw.rowTops(4, true, false));
});

test('switching views cross-fades: old rows fade out, then the new ones fade in', () => {
  const anim = draw.createTransitAnimator();
  anim.step(payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(4), min(9)], s: [0, 0], a: 0 }]), NOW, 0);
  const chrono = chronoPayload([chronoRow('RD', 'HOWARD', min(4), '801'), chronoRow('RD', 'HOWARD', min(9), '802')]);
  anim.step(chrono, NOW, 1000);
  const mid = anim.step(chrono, NOW, 1000 + draw.FADE_MS / 2);
  assert.ok(mid.rows.find((r) => r.key === 'RD:HOWARD').alpha < 1);
  assert.ok(mid.rows.filter((r) => r.key.startsWith('rn:')).every((r) => r.alpha === 0));
  const end = anim.step(chrono, NOW, 1000 + 2 * draw.FADE_MS + 10);
  assert.deepEqual(end.rows.map((r) => r.key), ['rn:801', 'rn:802']);
  assert.ok(end.rows.every((r) => r.alpha === 1));
});

// ---- radar screen ----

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

test('radar: palette, marker, frame indicator, clock and AM/PM, warning icon', () => {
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
  // Stack is top-aligned (rows 2-19): the indicator's 1x1 dots on row 2,
  // 2 px apart, the current (last) one amber at the right edge.
  assert.deepEqual([59, 60, 61, 62, 63].map((x) => hex(f.get(x, 2))), [draw.C.indicator, '#000000', draw.C.indicator, '#000000', draw.C.amber]);
  for (let x = 58; x < 64; x++) assert.equal(hex(f.get(x, 3)), '#000000', 'one row tall');
  assert.ok(count(f, draw.C.radarTime, 40, 6, 63, 12) > 20, 'clock "4:00" on rows 6-12');
  assert.ok(count(f, draw.C.radarAmpm, 40, 15, 63, 19) > 5, 'PM on rows 15-19');
  assert.ok(count(f, draw.C.warnSevere, 40, 15, 63, 19) > 3, 'bolt left of PM');
  for (let y = 20; y < 32; y++) for (let x = 40; x < 64; x++) assert.deepEqual(f.get(x, y), [0, 0, 0], 'nothing below the stack');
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
  assert.equal(hex(empty.get(59, 2)), draw.C.amber); // the first dot
});

test('radar with no frames yet draws the clock at the current time (no crash)', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000;
  for (const radar of [{ on: false, frames: [], ft: [], timeBox: null, split: false }, { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 32], split: true }, undefined]) {
    for (const idx of [undefined, -1, 0, 3]) {
      const f = draw.render({ now, bright: 100, warn: null, radar }, { screen: 'weather', now, idx, frames: {} });
      assert.ok(count(f, draw.C.radarTime, 40, 0, 63, 31) > 15, 'clock drawn');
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
  assert.equal(count(f, draw.C.radarTime, 0, 0, 63, 31), 0, 'no radar clock');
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
  assert.ok(count(withFrames, draw.C.radarTime, 40, 6, 63, 12) > 15, 'radar clock');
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

test('minutes round up, like CTA: DUE through 60 s, then 2, 3, ...; never 1', () => {
  const cases = [[-30, 'DUE'], [0, 'DUE'], [1, 'DUE'], [60, 'DUE'], [61, '2'], [120, '2'], [121, '3'], [599, '10'], [600, '10'], [601, '11']];
  for (const [s, want] of cases) assert.equal(draw.timeText(NOW + s, NOW), want, `${s} s`);
  assert.equal(draw.chronoText(NOW + 61, NOW), '2m');
  assert.equal(draw.chronoText(NOW + 60, NOW), 'DUE');
  // A fresh CTA prediction of "2 min" (arrival = prediction time + 120 s) shows 2.
  assert.equal(draw.timeText(NOW + 120, NOW), '2');
  // Ticker: same rule, "Due" / "2 min".
  const p = { now: NOW, bright: 100, header: null, ticker: [{ ln: 'RD', d: 'Howard', t: NOW + 61, s: 0, a: 0 }, { ln: 'RD', d: '95th', t: NOW + 60, s: 0, a: 0 }] };
  const f = draw.render(p, { screen: 'ticker', now: NOW });
  const g = draw.render({ ...p, ticker: [{ ...p.ticker[0], t: NOW + 120 }, p.ticker[1]] }, { screen: 'ticker', now: NOW });
  assert.deepEqual(f.px, g.px, '61 s and 120 s both draw as 2 min');
});

test('chrono: position digit in the block\'s exact color, then the block', () => {
  const p = chronoPayload([chronoRow('RD', 'HOWARD', min(2), '1'), chronoRow('BR', 'KIMBALL', min(4), '2'), chronoRow('PR', 'LINDEN', min(6), '3')]);
  const f = draw.renderTransit(p);
  const tops = draw.rowTops(3, true, false);
  ['RD', 'BR', 'PR'].forEach((ln, i) => {
    const n = count(f, draw.LINE[ln], 0, tops[i], 2, tops[i] + 4);
    assert.ok(n >= 5 && n < 15, `${ln} digit ${i + 1}: ${n} px (a solid block would be 15)`);
    assert.equal(count(f, draw.LINE[ln], 4, tops[i], 6, tops[i] + 4), 15, '3x5 block after a 1px gap');
    assert.equal(count(f, draw.LINE[ln], 3, tops[i], 3, tops[i] + 4), 0, 'gap');
    assert.ok(count(f, draw.C.label, 9, tops[i], 9, tops[i] + 4) > 0, 'label at x9');
    assert.equal(count(f, draw.C.label, 7, tops[i], 8, tops[i] + 4), 0);
  });
  // Destination rows keep the solid blocks.
  const d = draw.renderTransit(payload([{ ln: 'BR', lbl: 'KIMBALL', t: [min(4)], s: [0], a: 0 }]));
  assert.equal(count(d, draw.LINE.BR, 0, 0, 2, 31), 15);
});

test('chrono: an alert puts the red alert circle after the label; the block and digit stay', () => {
  const p = chronoPayload([{ ...chronoRow('GR', 'HARLEM', min(3), '1'), a: 1, al: 'HARLEM' }]);
  const plain = chronoPayload([chronoRow('GR', 'HARLEM', min(3), '1')]);
  const top = draw.rowTops(1, true, false)[0];
  const on = draw.renderTransit(p, { blink: true });
  const off = draw.renderTransit(p, { blink: false });
  assert.deepEqual([...on.px], [...off.px]);                       // static
  assert.equal(count(on, draw.LINE.GR, 4, top, 6, top + 4), 15);   // the block stays solid
  const ix = 9 + measure('small', 'HARLEM') + 2;
  assert.equal(count(on, draw.C.red, 0, top, ix - 1, top + 4), 0);
  assert.equal(count(on, draw.C.red, ix, top, ix + 4, top + 4), 17);
  assert.equal(count(on, draw.C.white, ix, top, ix + 4, top + 4), 4);
  const n = draw.renderTransit(plain);
  assert.equal(count(on, draw.LINE.GR, 0, top, 2, top + 4), count(n, draw.LINE.GR, 0, top, 2, top + 4));
  // Without `al` (an older payload) the label itself is used.
  const noAl = draw.renderTransit(chronoPayload([{ ...chronoRow('GR', 'HARLEM', min(3), '1'), a: 1 }]));
  assert.deepEqual([...noAl.px], [...on.px]);
});

test('chrono animator: position digits roll down as the list slides up', () => {
  // Later steps carry a payload made at that time: the board drops a
  // departed train only on a payload made after its drop moment.
  const rows = [chronoRow('RD', 'HOWARD', NOW + 10, '801'), chronoRow('BR', 'LOOP', min(4), '400'), chronoRow('PR', 'LINDEN', min(7), '401')];
  const p = chronoPayload(rows);
  const anim = draw.createTransitAnimator();
  const v0 = anim.step(p, NOW, 0);
  assert.deepEqual(v0.rows.map((r) => r.num), [1, 2, 3]);
  anim.step({ ...p, now: NOW + 45 }, NOW + 45, 1000); // first train gone
  const mid = anim.step({ ...p, now: NOW + 45 }, NOW + 45, 1000 + draw.ROLL_MS / 2);
  const loop = mid.rows.find((r) => r.key === 'rn:400');
  assert.equal(loop.num, 1);
  assert.equal(loop.numRoll.from, '2');
  assert.ok(loop.numRoll.p > 0 && loop.numRoll.p < 1);
  const end = anim.step({ ...p, now: NOW + 45 }, NOW + 45, 1000 + draw.FADE_MS + 10);
  assert.deepEqual(end.rows.map((r) => [r.key, r.num, r.numRoll]), [['rn:400', 1, null], ['rn:401', 2, null]]);
  assert.deepEqual(draw.renderTransit({ ...p, now: NOW + 45 }, { now: NOW + 45, view: end }).px, draw.renderTransit({ ...p, now: NOW + 45 }, { now: NOW + 45 }).px);
});

test('only the soonest train of a destination reads DUE; a bunched second shows 2', () => {
  const { timeText, chronoText } = require('./draw');
  assert.equal(timeText(NOW + 20, NOW), 'DUE');
  assert.equal(timeText(NOW + 45, NOW, false), '2');
  assert.equal(timeText(NOW + 200, NOW, false), '4'); // normal times unaffected
  assert.equal(chronoText(NOW + 45, NOW, false), '2m');
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [NOW + 20, NOW + 45, NOW + 400], s: [0, 0, 0], a: 0 }]);
  const texts = Object.values(draw.transitTexts(p, NOW));
  assert.deepEqual(texts, ['DUE', '2', '7']);
  const chrono = { ...payload([{ ln: 'RD', lbl: 'HOWARD', t: [NOW + 20], s: [0], a: 0 }, { ln: 'RD', lbl: 'HOWARD', t: [NOW + 45], s: [0], a: 0 }, { ln: 'RD', lbl: '95TH', t: [NOW + 50], s: [0], a: 0 }]), view: 'chrono' };
  assert.deepEqual(Object.values(draw.transitTexts(chrono, NOW)), ['DUE', '2m', 'DUE']); // a different destination can be DUE too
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

// ---- baseball (design spec §8) ----

const CHC = { ab: 'CHC', c: '#2a5bd8' }, STL = { ab: 'STL', c: '#d62a2a' };
const bbGame = (extra) => ({ id: 1, start: NOW - 3600, away: { ...CHC, r: 3, w: 92, l: 70 }, home: { ...STL, r: 2, w: 88, l: 74 }, ...extra });
const LIVE = bbGame({ st: 'live', inn: 7, half: 'T', b: 2, s: 1, o: 2, on: [1, 0, 1] });
const bb = (...games) => ({ ...payload([]), screen: 'baseball', mlb: { games } });
const AMBER = draw.C.amber;

test('baseball live: team blocks, white scores, infield bases by runner, divider', () => {
  const f = draw.renderBaseball(bb(LIVE));
  assert.equal(count(f, CHC.c, 0, 2, 2, 7), 18);           // 3x6 away block at the left edge
  assert.equal(count(f, STL.c, 0, 12, 2, 17), 18);         // 3x6 home block
  assert.ok(count(f, draw.BB.live, 22, 2, 30, 8) > 0);     // away score right-aligned to x30
  assert.equal(count(f, draw.BB.live, 31, 2, 40, 18), 0);
  assert.equal(count(f, draw.C.divider, 0, 24, 63, 24), 64);
  // 1st (56,7) and 3rd (46,7) occupied: amber 5x5 diamonds (13 px); 2nd empty: dark grey.
  assert.equal(count(f, AMBER, 54, 5, 58, 9), 13);
  assert.equal(count(f, AMBER, 44, 5, 48, 9), 13);
  assert.equal(count(f, draw.BB.base, 49, 0, 53, 4), 13);
  assert.ok(count(f, draw.BB.infield, 40, 0, 62, 13) > 0);
  // Inning on rows 15-19; count and outs on the bottom line.
  assert.ok(count(f, draw.C.label, 38, 15, 63, 19) > 0);
  assert.ok(count(f, draw.C.grey, 40, 25, 62, 31) > 0);
});

test('baseball final: winner name and score amber, loser score darkened, FINAL bottom right', () => {
  const f = draw.renderBaseball(bb(bbGame({ st: 'final' })));
  assert.ok(count(f, AMBER, 6, 2, 20, 8) > 0);             // CHC name
  assert.ok(count(f, AMBER, 22, 2, 30, 8) > 0);            // CHC score
  assert.equal(count(f, AMBER, 0, 12, 63, 31), 0);         // nothing else amber
  assert.ok(count(f, draw.BB.lose, 22, 12, 30, 18) > 0);   // STL score
  assert.ok(count(f, draw.C.label, 6, 12, 20, 18) > 0);    // STL name stays white
  assert.ok(count(f, draw.C.label, 40, 25, 62, 31) > 0);   // FINAL
});

test('baseball pregame: records by the names, first pitch bottom right, no scores or infield', () => {
  const f = draw.renderBaseball(bb(bbGame({ st: 'pre', start: NOW + 1500, away: { ...CHC, r: 0, w: 109, l: 53 } })));
  assert.ok(count(f, draw.C.grey, 22, 3, 50, 7) > 0);      // 109-53 after CHC
  assert.equal(count(f, draw.BB.base, 38, 0, 63, 20), 0);
  assert.equal(count(f, draw.BB.live, 0, 0, 63, 31), 0);
  assert.ok(count(f, draw.C.label, 40, 25, 62, 31) > 0);   // time
  assert.ok(count(f, draw.C.grey, 50, 25, 62, 31) > 0);    // AM/PM
});

test('baseball rotates games one minute each; no games shows the clock', () => {
  const other = bbGame({ id: 2, st: 'live', inn: 1, half: 'B', b: 0, s: 0, o: 0, on: [0, 0, 0], away: { ab: 'NYY', c: '#3a5fa8', r: 0 }, home: { ab: 'BOS', c: '#c8323d', r: 0 } });
  const p = bb(LIVE, other);
  const t0 = Math.floor(NOW / 120) * 120; // a minute where game 0 is up
  assert.equal(draw.pickGame(p.mlb.games, t0).i, 0);
  assert.equal(draw.pickGame(p.mlb.games, t0 + 60).i, 1);
  assert.equal(count(draw.renderBaseball(p, { now: t0 }), CHC.c, 0, 2, 2, 7), 18);
  assert.equal(count(draw.renderBaseball(p, { now: t0 + 60 }), '#3a5fa8', 0, 2, 2, 7), 18);
  assert.ok(count(draw.renderBaseball(bb()), draw.C.clock, 0, 0, 63, 31) > 0);
});

test('baseball score roll: a finished roll equals a static frame', () => {
  const still = draw.renderBaseball(bb(LIVE));
  const done = draw.renderBaseball(bb(LIVE), { rolls: { away: { from: '2', p: 1 } } });
  assert.deepEqual(done.px, still.px);
  const mid = draw.renderBaseball(bb(LIVE), { rolls: { away: { from: '2', p: 0.5 } } });
  assert.notDeepEqual(mid.px, still.px);
  assert.equal(count(mid, draw.BB.live, 0, 9, 63, 11), 0); // clipped to the score's rows
});

test('radar visits interrupt baseball like transit; forced screens are left alone', () => {
  const { autoScreen } = require('./draw');
  const radar = { on: true, frames: [], ft: [], visit: { every: 240, for: 60 } };
  const t = Math.floor(NOW / 240) * 240;
  assert.equal(autoScreen({ screen: 'baseball', radar }, t + 10), 'weather');
  assert.equal(autoScreen({ screen: 'baseball', radar }, t + 100), 'baseball');
  assert.equal(autoScreen({ screen: 'baseball', radar: { ...radar, on: false } }, t + 10), 'baseball');
  assert.equal(autoScreen({ screen: 'ticker', radar: { ...radar, visit: null } }, t + 10), 'ticker'); // forced: no visit sent
  assert.equal(autoScreen({ screen: 'ticker', radar }, t + 10), 'weather'); // ticker as the Auto screen gets visits too
});

test('baseball: a live game takes precedence; pregame and finals rotate only when nothing is live', () => {
  const pre = bbGame({ id: 3, st: 'pre', start: NOW + 900 });
  const fin = bbGame({ id: 4, st: 'final' });
  const t0 = Math.floor(NOW / 180) * 180;
  for (let k = 0; k < 6; k++) {
    const pick = draw.pickGame([pre, LIVE, fin], t0 + k * 60);
    assert.deepEqual([pick.i, pick.of], [1, 1]); // always the live game
  }
  const seen = new Set([0, 1, 2].map((k) => draw.pickGame([pre, fin], t0 + k * 60).i));
  assert.deepEqual([...seen].sort(), [0, 1]);
  const live2 = { ...LIVE, id: 5 };
  assert.deepEqual([0, 1].map((k) => draw.pickGame([pre, LIVE, fin, live2], t0 + k * 60).i).sort(), [1, 3]);
});

test('baseball live: inning, count, and outs roll; TOP -> BOT rolls only the changed letters', () => {
  const next = { ...LIVE, half: 'B', b: 0, s: 0, o: 0 };
  const still = draw.renderBaseball(bb(next));
  const rolls = { inn: { from: 'TOP 7', p: 1 }, count: { from: '2-1', p: 1 }, outs: { from: '2 OUT', p: 1 } };
  assert.deepEqual(draw.renderBaseball(bb(next), { rolls }).px, still.px);
  const half = { inn: { from: 'TOP 7', p: 0.5 }, count: { from: '2-1', p: 0.5 }, outs: { from: '2 OUT', p: 0.5 } };
  const mid = draw.renderBaseball(bb(next), { rolls: half });
  assert.notDeepEqual(mid.px, still.px);
  // The 'O' and ' 7' of the inning don't move: compare those columns.
  const innLeft = 51 - Math.floor(draw.measure('small', 'BOT 7') / 2);
  const col = (f, x) => [15, 16, 17, 18, 19].map((y) => hex(f.get(x, y))).join();
  const m = (str) => draw.measure('small', str);
  const oLeft = innLeft + m('B') + 1, sevenLeft = innLeft + m('BOT ') + 1;
  const steady = [...Array(m('O')).keys()].map((i) => oLeft + i).concat([...Array(m('7')).keys()].map((i) => sevenLeft + i));
  for (const x of steady) assert.equal(col(mid, x), col(still, x));
  assert.ok([...Array(m('B')).keys()].some((i) => col(mid, innLeft + i) !== col(still, innLeft + i)));
  // Rolls stay inside their own rows.
  assert.equal(count(mid, draw.C.label, 38, 13, 63, 14), 0);
  assert.equal(count(mid, draw.C.label, 0, 23, 63, 24), 0);
});

test('baseballTexts: scores always, live status only while live; key changes with game or state', () => {
  const t = draw.baseballTexts(bb(LIVE), NOW);
  assert.deepEqual(t, { key: '1:live', texts: { away: '3', home: '2', inn: 'TOP 7', count: '2-1', outs: '2 OUT' } });
  assert.deepEqual(draw.baseballTexts(bb(bbGame({ st: 'final' })), NOW), { key: '1:final', texts: { away: '3', home: '2' } });
  assert.equal(draw.baseballTexts(bb(), NOW), null);
});

test('baseball breaks: MID 4 / END 5, empty bases, no count or outs', () => {
  for (const [half, inn, text] of [['M', 4, 'MID 4'], ['E', 5, 'END 5']]) {
    const g = { ...LIVE, half, inn, b: 0, s: 0, o: 0, on: [0, 0, 0] };
    assert.equal(draw.baseballTexts(bb(g), NOW).texts.inn, text);
    const f = draw.renderBaseball(bb(g));
    assert.ok(count(f, draw.C.label, 38, 15, 63, 19) > 0);
    assert.equal(count(f, draw.C.label, 0, 25, 63, 31) + count(f, draw.C.grey, 0, 25, 63, 31), 0); // bottom line empty
    assert.equal(count(f, AMBER, 38, 0, 63, 12), 0);
  }
});

test('baseball: both layouts share the divider (row 24) and the bottom line (baseline 31)', () => {
  const rows = (f, x0, x1) => { const ys = []; for (let y = 25; y < 32; y++) for (let x = x0; x <= x1; x++) if (f.get(x, y) && hex(f.get(x, y)) !== '#000000') { ys.push(y); break; } return ys; };
  for (const layout of ['classic', 'logos']) {
    const g = draw.renderBaseball({ ...bb(bbGame({ st: 'final' })), mlb: { layout, games: [bbGame({ st: 'final' })] } });
    assert.equal(count(g, draw.C.divider, 0, 24, 63, 24), 64, layout);
    assert.equal(Math.max(...rows(g, 40, 62)), 30, layout);
  }
});

test('baseball score flash: amber for a minute after a change, fades to white, then plain', () => {
  const at = NOW - 10;
  const side = { ...CHC, r: 4, at };
  const hold = draw.SCORE_HOLD_S, fade = draw.SCORE_FADE_S;
  assert.equal(draw.scoreColor(side, at + 5), AMBER);
  assert.equal(draw.scoreColor(side, at + hold - 1), AMBER);
  const mid = draw.scoreColor(side, at + hold + fade / 2);
  assert.notEqual(mid, AMBER); assert.notEqual(mid, draw.BB.live);
  assert.equal(draw.scoreColor(side, at + hold + fade), draw.BB.live);
  assert.equal(draw.scoreColor({ ...CHC, r: 4 }, NOW), draw.BB.live);
  const flash = bb({ ...LIVE, away: { ...LIVE.away, at }, home: { ...LIVE.home } });
  const f = draw.renderBaseball(flash, { now: NOW });
  assert.ok(count(f, AMBER, 22, 2, 30, 8) > 0);              // changed score amber
  assert.equal(count(f, AMBER, 22, 12, 30, 18), 0);          // other score white
  assert.ok(count(f, draw.BB.live, 22, 12, 30, 18) > 0);
});

test('radar corner age: "3m" in dark grey under the indicator; none: the radar and the indicator', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000;
  const radar = { on: true, frames: ['a', 'b', 'c'], ft: [now - 1500, now - 600, now - 170], timeBox: [40, 0, 24, 22], split: false, showTime: true, temp: 63, icon: 'sun' };
  const frames = { a: new Uint8Array(2048).fill(3), b: new Uint8Array(2048).fill(3), c: new Uint8Array(2048).fill(3) };
  const at = (extra, opts = {}, warn = null) => draw.render({ now, bright: 100, warn, radar: { ...radar, ...extra } }, { screen: 'weather', now, frames, idx: 2, ...opts });
  const sub = (f, x0, y0, x1, y1) => count(f, draw.C.radarSub, x0, y0, x1, y1);
  const ageCells = (f) => { const out = []; for (let y = 6; y <= 10; y++) for (let x = 40; x < 64; x++) out.push(hex(f.get(x, y)) === draw.C.radarSub); return out; };
  // Frame indicator on rows 2-3, the age on rows 6-10 (dark grey Tom Thumb),
  // no clock, AM/PM or anything else in the corner.
  const f = at({ clock: 'age' });
  assert.ok(count(f, draw.C.amber, 40, 2, 63, 3) > 0, 'indicator');
  assert.ok(sub(f, 40, 6, 63, 10) > 5, 'age text');
  assert.ok(sub(f, 60, 6, 63, 10) > 0, 'right-aligned to x63');
  assert.equal(count(f, draw.C.radarTime, 40, 4, 63, 22), 0, 'no clock');
  assert.equal(count(f, draw.C.radarAmpm, 40, 4, 63, 22), 0, 'no AM/PM');
  assert.equal(sub(f, 40, 11, 63, 22), 0, 'nothing below');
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
  assert.ok(count(none, draw.C.amber, 40, 2, 63, 3) > 0, 'indicator');
  assert.equal(count(none, draw.C.radarSub, 0, 0, 63, 31) + count(none, draw.C.radarTime, 0, 0, 63, 31) + count(none, draw.C.label, 0, 0, 63, 31), 0, 'no text');
  const indicator = (f) => { const out = []; for (let y = 2; y <= 3; y++) for (let x = 40; x < 64; x++) out.push(hex(f.get(x, y))); return out; };
  assert.deepEqual(indicator(none), indicator(f), 'the same indicator as age');
  const first = none.get(0, 0);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (!(y >= 1 && y <= 4 && x >= 38)) assert.deepEqual(none.get(x, y), first, `radar pixel ${x},${y}`);
  assert.ok(count(at({ clock: 'none' }, {}, { kind: 'tor', lvl: 'watch' }), draw.C.watch, 30, 26, 63, 31) > 5, 'warning tag stays');
});

test('radar clock now: the current time in white; conditions under the clock', () => {
  const now = Date.UTC(2026, 9, 4, 16, 46) / 1000; // 11:46 AM in Chicago
  const radar = { on: true, frames: ['a', 'b', 'c'], ft: [now - 3600, now - 1800, now - 600], timeBox: [40, 0, 24, 22], split: false, showTime: true, temp: 63, icon: 'sun' };
  const at = (extra, opts = {}) => draw.render({ now, bright: 100, warn: null, radar: { ...radar, ...extra } }, { screen: 'weather', now, frames: {}, idx: 0, ...opts });
  // Frame time (default): dim, and it's the frame's time, not now.
  const frame = at({});
  assert.ok(count(frame, draw.C.radarTime, 40, 6, 63, 12) > 15);
  assert.equal(count(frame, draw.C.clock, 40, 6, 63, 12), 0);
  // Now: white, and the same pixels on every frame of the loop.
  const live = at({ clock: 'now' });
  assert.equal(count(live, draw.C.radarTime, 40, 6, 63, 12), 0);
  assert.ok(count(live, draw.C.clock, 40, 6, 63, 12) > 15);
  const ref = draw.render({ now, bright: 100, warn: null, radar: { ...radar, ft: [now, now, now] } }, { screen: 'weather', now, frames: {}, idx: 0 });
  const clockPx = (f, c) => { const out = []; for (let y = 6; y <= 12; y++) for (let x = 40; x < 64; x++) out.push(hex(f.get(x, y)) === c); return out; };
  assert.deepEqual(clockPx(live, draw.C.clock), clockPx(ref, draw.C.radarTime), 'shows the current time');
  assert.deepEqual(clockPx(live, draw.C.clock), clockPx(at({ clock: 'now' }, { idx: 2 }), draw.C.clock), 'on every frame');
  // Conditions (cond): time + A/P on one line, the temperature under it,
  // no icon, the warning tag at the bottom right.
  assert.equal(count(frame, draw.C.label, 40, 14, 63, 31), 0);
  const cond = at({ cond: true });
  assert.equal(count(cond, draw.C.radarAmpm, 40, 14, 63, 20), 0, 'no AM/PM row');
  assert.ok(count(cond, draw.C.radarSub, 59, 8, 63, 12) > 4, 'A/P on the clock line, rows 8-12');
  assert.equal(count(cond, draw.C.radarSub, 40, 6, 63, 7), 0);
  assert.ok(count(cond, draw.C.radarSub, 40, 15, 63, 19) > 8, '63° on rows 15-19, dark gray');
  let maxX = 0; for (let y = 14; y < 21; y++) for (let x = 40; x < 64; x++) if (hex(cond.get(x, y)) === draw.C.radarSub) maxX = Math.max(maxX, x);
  assert.equal(maxX, 63);
  const colored = (fr, y0, y1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = 0; x < 64; x++) if (hex(fr.get(x, y)) !== '#000000') n++; return n; };
  assert.equal(colored(cond, 21, 31), 0, 'no icon');
  // 12:46 PM: the 26px line ends at the edge, 2px past the 24px box.
  const noon = draw.render({ now, bright: 100, warn: null, radar: { ...radar, cond: true, clock: 'now' } }, { screen: 'weather', now: now + 3600, frames: {}, idx: 0 });
  let minX = 64; for (let y = 6; y < 13; y++) for (let x = 0; x < 64; x++) if (hex(noon.get(x, y)) === draw.C.clock) minX = Math.min(minX, x);
  assert.equal(minX, 39);
  // No temperature yet: just the clock line.
  assert.equal(count(at({ cond: true, temp: null }), draw.C.radarSub, 40, 14, 63, 31), 0);
  // Warning tag at the bottom right, as with time off; nothing next to A/P.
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
  assert.equal(count(f, draw.C.radarTime, 0, 0, 63, 31), 0);       // no frame time
  assert.equal(hex(f.get(63, 2)), draw.C.amber);                   // indicator unchanged
  assert.ok(count(f, draw.C.label, 40, 4, 63, 8) > 8);             // 63° in label white, rows 4-8: 2 rows under the dots
  assert.equal(count(f, draw.C.label, 40, 9, 63, 21), 0);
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
  // No weather yet: the time shows instead of an empty corner.
  assert.deepEqual(off(null, { temp: null }).px, draw.render({ ...base, radar: { ...radar, temp: null } }, { screen: 'weather', now, frames: {} }).px);
  const none = draw.render({ ...base, radar: { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 22], split: false, showTime: false, temp: null, icon: null } }, { screen: 'weather', now });
  assert.ok(count(none, draw.C.radarTime, 40, 0, 63, 21) > 10, 'never a blank screen');
  const on2 = draw.render({ ...base, radar: { ...radar, showTime: true } }, { screen: 'weather', now, frames: {} });
  assert.deepEqual(on.px, on2.px);
  // Time on: a tornado watch next to AM/PM is yellow; a tornado warning blinks.
  const watchOn = draw.render({ ...base, warn: { kind: 'tor', lvl: 'watch' }, radar }, { screen: 'weather', now, frames: {} });
  assert.ok(count(watchOn, draw.C.watch, 40, 15, 63, 19) > 3);
  const torOn = (blink) => draw.render({ ...base, warn: tor, radar }, { screen: 'weather', now, frames: {}, blink });
  assert.ok(count(torOn(false), draw.C.warnTornado, 40, 15, 63, 19) > 3);
  assert.equal(count(torOn(true), draw.C.warnTornado, 40, 15, 63, 19), 0);
});

test('weather strip: a tornado warning tag blinks; watches and severe warnings stay', () => {
  const p = (warn) => ({ ...payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(5)], s: [0], a: 0 }]), wx: { icon: 'storm', temp: 54, word: 'STORMS' }, warn });
  const tag = (warn, blink, c) => count(draw.renderTransit(p(warn), { blink }), c, 20, 27, 63, 31); // the tag sits at the right
  assert.ok(tag({ kind: 'tor', lvl: 'warning' }, false, draw.C.warnTornado) > 15);
  assert.equal(tag({ kind: 'tor', lvl: 'warning' }, true, draw.C.warnTornado), 0);
  assert.ok(tag({ kind: 'tor', lvl: 'watch' }, true, draw.C.watch) > 15);
  assert.ok(tag({ kind: 'svr', lvl: 'warning' }, true, draw.C.warnSevere) > 15);
});

test('animator: times slide only after a leaving DUE has faded; a new arrival waits for the slide', () => {
  // Later steps carry a payload made at that time: the board drops a
  // departed train only on a payload made after its drop moment.
  const row = (t) => payload([{ ln: 'RD', lbl: 'HOWARD', t, s: t.map(() => 0), a: 0 }]);
  const anim = draw.createTransitAnimator();
  const first = anim.step(row([NOW + 10, min(7), min(16)]), NOW, 0).rows[0].cells;
  const p2 = row([NOW + 10, min(7), min(16), min(25)]);
  const t0 = 1000;
  const at = (d) => anim.step({ ...p2, now: NOW + 45 }, NOW + 45, t0 + d).rows[0].cells;
  const id = (k) => first[k].id;
  const start = at(0);
  const sevenRight = start.find((c) => c.id === id(1)).right;
  // While DUE fades, nothing else moves or appears.
  const midFade = at(draw.FADE_MS / 2);
  assert.ok(midFade.find((c) => c.id === id(0)).alpha < 1);
  assert.equal(midFade.find((c) => c.id === id(1)).right, sevenRight);
  assert.equal(midFade.find((c) => c.id === id(2)).right, start.find((c) => c.id === id(2)).right);
  const newcomer = (cells) => cells.find((c) => ![0, 1, 2].some((k) => c.id === id(k)));
  assert.equal(newcomer(midFade).alpha, 0);
  // Then they slide (DUE gone), and the new time fades in only after the slide.
  const slide = at(draw.FADE_MS + draw.MOVE_MS / 2);
  assert.ok(!slide.some((c) => c.id === id(0)));
  const moving = slide.find((c) => c.id === id(1)).right;
  assert.ok(moving < sevenRight && moving > 0);
  assert.equal(newcomer(slide).alpha, 0);
  const after = at(draw.FADE_MS + draw.MOVE_MS + draw.FADE_MS / 2);
  assert.ok(newcomer(after).alpha > 0 && newcomer(after).alpha < 1);
  const done = at(draw.FADE_MS + draw.MOVE_MS + draw.FADE_MS + 10);
  assert.ok(done.every((c) => c.alpha === 1));
});

// ---- baseball, logo layout ----

const LOGO = (rgb) => Uint8Array.from({ length: 864 }, (_, i) => rgb[i % 3]);
const lgGame = (extra) => ({
  id: 1, start: NOW - 3600,
  away: { ab: 'CHC', c: '#2a5bd8', r: 3, w: 92, l: 70, lg: 'CHC-1', bd: '#142d5a' },
  home: { ab: 'STL', c: '#d62a2a', r: 2, w: 88, l: 74, lg: null, bd: '#761717' }, ...extra,
});
const lg = (...games) => ({ ...payload([]), screen: 'baseball', mlb: { layout: 'logos', dim: 1, games } });
const LOGOS = { 'CHC-1': LOGO([0x40, 0x10, 0x10]) };

test('logo layout live: bands to x37, logo crop at the left, white scores, infield on the right', () => {
  const f = draw.renderBaseball(lg(lgGame({ st: 'live', inn: 7, half: 'T', b: 2, s: 1, o: 2, on: [1, 0, 1] })), { logos: LOGOS });
  assert.equal(count(f, '#401010', 0, 0, 23, 11), 24 * 12);         // the whole crop, rows 0-11
  assert.ok(count(f, '#142d5a', 24, 0, 37, 11) > 60);               // away band
  assert.equal(count(f, '#142d5a', 38, 0, 63, 11), 0);              // band stops at x37
  assert.ok(count(f, '#761717', 0, 12, 37, 23) > 150);              // home band, no logo
  assert.ok(count(f, draw.BB.live, 24, 3, 37, 9) > 5);              // away score in its box
  assert.equal(count(f, '#000000', 24, 0, 37, 11), 0);              // no shadow
  assert.equal(count(f, draw.C.divider, 0, 24, 63, 24), 64);
  assert.equal(count(f, AMBER, 54, 6, 58, 10), 13);                 // 1st base, infield centered on row 8
});

test('logo layout without a logo shows the abbreviation in the band ink, in the logo slot', () => {
  const f = draw.renderBaseball(lg(lgGame({ st: 'live', inn: 1, half: 'T', on: [0, 0, 0] })), { logos: {} });
  assert.ok(count(f, draw.BB.live, 0, 12, 23, 23) > 10);            // "STL" white on a dark band
  // Light band (logo not loaded yet): black like the score, not white.
  const gold = lgGame({ st: 'live', inn: 1, half: 'T', on: [0, 0, 0] });
  gold.away = { ...gold.away, bd: '#ffc52f', c: '#ffc52f' };
  const lt = draw.renderBaseball(lg(gold), { logos: {} });
  assert.equal(count(lt, draw.BB.live, 0, 0, 23, 11), 0);
  assert.ok(count(lt, '#000000', 0, 0, 23, 11) > 10);
  assert.equal(count(f, '#401010', 0, 0, 63, 31), 0);
});

test('logo layout pregame: abbreviations in the score boxes, records in the panel, TODAY bottom left', () => {
  const f = draw.renderBaseball(lg(lgGame({ st: 'pre', start: NOW + 1500 })), { logos: LOGOS });
  assert.ok(count(f, draw.BB.live, 24, 3, 38, 9) > 10);             // CHC
  assert.ok(count(f, draw.C.grey, 40, 3, 63, 8) > 10);              // 92-70
  assert.ok(count(f, draw.C.grey, 0, 27, 20, 31) > 10);             // TODAY
  assert.ok(count(f, draw.C.label, 40, 27, 62, 31) > 5);            // first pitch
});

test('logo layout shows the band layout until every logo in the game has loaded', () => {
  const g = lgGame({ st: 'live', inn: 7, half: 'T', b: 2, s: 1, o: 2, on: [1, 0, 1] });
  const bands = draw.renderBaseball({ ...lg(g), mlb: { layout: 'bands', dim: 1, games: [g] } }, { logos: {} });
  assert.deepEqual(draw.renderBaseball(lg(g), { logos: {} }).px, bands.px, 'no logo yet: the band layout');
  assert.equal(count(draw.renderBaseball(lg(g), { logos: {} }), '#401010', 0, 0, 23, 11), 0);
  // Two logos, one loaded: still bands, not one logo among abbreviations.
  const two = lgGame({ st: 'live', inn: 7, half: 'T', on: [0, 0, 0], home: { ab: 'STL', c: '#d62a2a', r: 2, w: 88, l: 74, lg: 'STL-1', bd: '#761717' } });
  const half = draw.renderBaseball(lg(two), { logos: LOGOS });
  assert.equal(count(half, '#401010', 0, 0, 23, 11), 0, 'one of two loaded: bands');
  const all = draw.renderBaseball(lg(two), { logos: { ...LOGOS, 'STL-1': LOGO([0x10, 0x40, 0x10]) } });
  assert.equal(count(all, '#401010', 0, 0, 23, 11), 24 * 12);
  assert.equal(count(all, '#104010', 0, 12, 23, 23), 24 * 12);
  // A side with no logo uploaded (lg null) doesn't hold the other back.
  assert.equal(count(draw.renderBaseball(lg(lgGame({ st: 'live', inn: 7, half: 'T', on: [0, 0, 0] })), { logos: LOGOS }), '#401010', 0, 0, 23, 11), 24 * 12);
});

test('logo layout pregame: the abbreviations sit 1px left of the score boxes\' center', () => {
  const f = draw.renderBaseball(lg(lgGame({ st: 'pre', start: NOW + 1500 })), { logos: LOGOS });
  let x0 = 64; for (let x = 16; x < 38; x++) for (let y = 3; y <= 9; y++) if (hex(f.get(x, y)) === draw.BB.live) x0 = Math.min(x0, x);
  assert.equal(x0, 30 - 1 - Math.floor(draw.measure('5x7', 'CHC') / 2));
  // Live and final scores stay centered.
  const live = draw.renderBaseball(lg(lgGame({ st: 'live', inn: 3, half: 'T', on: [0, 0, 0], away: { ab: 'CHC', c: '#2a5bd8', r: 3, w: 1, l: 1, lg: 'CHC-1', bd: '#142d5a' } })), { logos: LOGOS });
  let l0 = 64; for (let x = 16; x < 38; x++) for (let y = 3; y <= 9; y++) if (hex(live.get(x, y)) === draw.BB.live) l0 = Math.min(l0, x);
  assert.equal(l0, 30 - Math.floor(draw.measure('5x7', '3') / 2));
});

test('logo layout final: winner amber, loser white (not dimmed), records, FINAL', () => {
  const f = draw.renderBaseball(lg(lgGame({ st: 'final' })), { logos: LOGOS });
  assert.ok(count(f, AMBER, 24, 3, 37, 9) > 5);
  assert.ok(count(f, draw.BB.live, 24, 15, 37, 21) > 5);
  assert.equal(count(f, draw.BB.lose, 0, 0, 63, 31), 0);
  assert.ok(count(f, draw.C.label, 40, 27, 62, 31) > 5);
});

test('logo layout score roll stays inside its digit rows; a finished roll equals a static frame', () => {
  const g = lgGame({ st: 'live', inn: 3, half: 'B', b: 0, s: 2, o: 1, on: [0, 1, 0] });
  const still = draw.renderBaseball(lg(g), { logos: LOGOS });
  assert.deepEqual(draw.renderBaseball(lg(g), { logos: LOGOS, rolls: { home: { from: '1', p: 1 } } }).px, still.px);
  const mid = draw.renderBaseball(lg(g), { logos: LOGOS, rolls: { home: { from: '1', p: 0.5 } } });
  assert.notDeepEqual(mid.px, still.px);
  assert.equal(count(mid, draw.BB.live, 24, 12, 37, 13), 0);        // above the digit rows + border: band only
  assert.equal(count(mid, draw.BB.live, 24, 23, 37, 23), 0);
});

test('embossText: black right, below, and below-right; nothing else', () => {
  const f = draw.renderBaseball(bb());
  f.fill(0, 0, 64, 32, '#202020');
  draw.embossText(f, '5x7', '1', 10, 10, '#ffffff');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
    const c = hex(f.get(x, y));
    if (c !== '#000000') continue;
    const lit = (dx, dy) => hex(f.get(x - dx, y - dy)) === '#ffffff' || false;
    assert.ok(lit(1, 0) || lit(0, 1) || lit(1, 1) || (x > 0 && y > 0 && [[1, 0], [0, 1], [1, 1]].some(([dx, dy]) => hex(f.get(x - dx, y - dy)) === '#ffffff')), `${x},${y}`);
  }
});

test('logo layout dims logos and bands on the board by mlb.dim (default 0.9)', () => {
  const g = lgGame({ st: 'live', inn: 1, half: 'T', on: [0, 0, 0] });
  const at = (dim) => draw.renderBaseball({ ...payload([]), screen: 'baseball', mlb: { layout: 'logos', dim, games: [g] } }, { logos: LOGOS });
  assert.equal(count(at(0.5), '#200808', 0, 0, 23, 11), 24 * 12);   // 0x40,0x10,0x10 at 50%
  assert.ok(count(at(0.5), '#0a172d', 24, 0, 37, 11) > 60);          // band #142d5a at 50%
  assert.equal(count(at(undefined), '#3a0e0e', 0, 0, 23, 11), 24 * 12); // default 90%
});

test('bands layout: team-color bands, white abbreviations, no logos', () => {
  const g = lgGame({ st: 'live', inn: 1, half: 'T', on: [0, 0, 0] });
  const f = draw.renderBaseball({ ...payload([]), screen: 'baseball', mlb: { layout: 'bands', dim: 1, games: [g] } }, { logos: LOGOS });
  assert.equal(count(f, '#401010', 0, 0, 63, 31), 0);               // no logo drawn
  assert.ok(count(f, draw.BB.live, 0, 3, 23, 9) > 8);                // CHC in the logo slot
  assert.equal(count(f, '#000000', 0, 0, 37, 11), 0);                // no shadow
  assert.ok(count(f, draw.BB.live, 24, 3, 37, 9) > 3);               // score
});

test('logo and band layouts: black (unlit) text on a light band; amber stays amber', () => {
  const light = { ab: 'ATL', c: '#ce1141', r: 4, lg: null, bd: '#d5d7d9' };
  for (const layout of ['logos', 'bands']) {
    const g = lgGame({ st: 'live', inn: 1, half: 'T', on: [0, 0, 0], home: light });
    const f = draw.renderBaseball({ ...payload([]), screen: 'baseball', mlb: { layout, dim: 0.9, games: [g] } }, { logos: LOGOS });
    assert.ok(count(f, '#000000', 24, 15, 37, 21) > 5, layout);     // home score cut out of the light band
    assert.equal(count(f, draw.BB.live, 0, 12, 37, 23), 0, layout);
    assert.ok(count(f, draw.BB.live, 24, 3, 37, 9) > 3, layout);    // dark band: white
    const fin = draw.renderBaseball({ ...payload([]), screen: 'baseball', mlb: { layout, dim: 0.9, games: [lgGame({ st: 'final', home: { ...light, r: 9 } })] } }, { logos: LOGOS });
    assert.ok(count(fin, AMBER, 24, 15, 37, 21) > 3, layout);       // the winner is amber even on a light band
  }
});

test('classic pregame: TODAY bottom left', () => {
  const f = draw.renderBaseball(bb(bbGame({ st: 'pre', start: NOW + 1500 })));
  assert.ok(count(f, draw.C.grey, 0, 27, 20, 31) > 10);
});

test('radar corner: shoreline in the clock box keeps a 1px margin from the time, AM/PM, temperature, and icon', () => {
  const now = Date.UTC(2026, 9, 4, 16, 0) / 1000;
  // A shoreline running right through the clock box.
  const bytes = new Uint8Array(2048);
  for (let y = 0; y < 32; y++) for (let x = 38; x < 64; x++) bytes[y * 64 + x] = 6;
  const base = { now, bright: 100, warn: { kind: 'svr', lvl: 'warning' }, radar: { on: true, frames: ['a', 'b'], ft: [now - 360, now], timeBox: [40, 0, 24, 22], split: false } };
  for (const extra of [{}, { showTime: false, temp: 63, icon: 'sun' }]) {
    const f = draw.render({ ...base, radar: { ...base.radar, ...extra } }, { screen: 'weather', frames: { a: bytes, b: bytes } });
    const shore = draw.RADAR[6];
    let corner = 0;
    for (let y = 0; y < 22; y++) for (let x = 40; x < 64; x++) {
      const c = hex(f.get(x, y));
      if (c === '#000000' || c === shore) continue;
      corner++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < 64 && yy >= 0 && yy < 32) assert.notEqual(hex(f.get(xx, yy)), shore, `shoreline touches (${x},${y}) ${JSON.stringify(extra)}`);
      }
    }
    assert.ok(corner > 20);
    assert.equal(hex(f.get(41, 21)), shore, 'the shoreline still draws elsewhere in the box');
  }
});


test('header: name and clock flush to the edges in the transit dark grey; divider toggles', () => {
  const rows = [{ ln: 'RD', lbl: 'HOWARD', t: [min(3)], s: [0], a: 0 }];
  const wx = { icon: 'rain', temp: 54, word: 'RAIN' };
  const base = { ...payload(rows), header: 'MORSE', wx };
  const f = draw.renderTransit(base);
  assert.ok(count(f, draw.C.dimHead, 0, 1, 0, 5) > 0, 'name starts at x0');
  assert.ok(count(f, draw.C.dimHead, 63, 1, 63, 5) > 0, 'clock ends at x63');
  assert.equal(count(f, draw.C.clock, 0, 0, 63, 6), 0, 'clock in the dark grey');
  assert.equal(count(f, draw.C.head, 0, 0, 63, 6), 0, 'not the ticker header grey');
  assert.equal(count(f, draw.C.divider, 0, 7, 63, 7), 0, 'no header line by default');
  assert.equal(count(f, draw.C.divider, 0, 8, 63, 31), 0, 'no line above the weather strip');
  const g = draw.renderTransit({ ...base, headerDivider: true });
  assert.equal(count(g, draw.C.divider, 0, 7, 63, 7), 64);
  assert.equal(count(g, draw.C.divider, 0, 25, 63, 25), 64, 'and over the weather strip');
  assert.equal(count(g, draw.C.divider, 0, 8, 63, 24) + count(g, draw.C.divider, 0, 26, 63, 31), 0);
  // No strip, no bottom line; no header, the bottom line alone.
  assert.equal(count(draw.renderTransit({ ...base, headerDivider: true, wx: null }), draw.C.divider, 0, 25, 63, 25), 0);
  const nh = draw.renderTransit({ ...base, header: null, headerDivider: true });
  assert.deepEqual([count(nh, draw.C.divider, 0, 7, 63, 7), count(nh, draw.C.divider, 0, 25, 63, 25)], [0, 64]);
  // The ticker header keeps the lighter header grey; it has no divider (its
  // rows start at row 7).
  const t = draw.render({ ...base, headerDivider: true, ticker: [] }, { screen: 'ticker' });
  assert.ok(count(t, draw.C.head, 63, 1, 63, 5) > 0);
  assert.equal(count(t, draw.C.dimHead, 0, 0, 63, 6), 0);
});

test('animator: rows already shown stay lit while another row leaves', () => {
  const A = { ln: 'RD', lbl: 'HOWARD', t: [NOW + 300, NOW + 700], s: [0, 0], a: 0 };
  const B = { ln: 'RD', lbl: '95TH', t: [NOW + 400, NOW + 900], s: [0, 0], a: 0 };
  const X = { ln: 'RD', lbl: 'LOOP', t: [NOW + 500], s: [0], a: 0 };
  const anim = draw.createTransitAnimator();
  const alphas = (v) => Object.fromEntries(v.rows.map((r) => [r.lbl, r.alpha]));
  // A fresh animator shows every row at once.
  assert.deepEqual(alphas(anim.step(payload([A, B]), NOW, 0)), { HOWARD: 1, '95TH': 1 });
  anim.step(payload([A, B, X]), NOW, 5000);
  assert.equal(alphas(anim.step(payload([A, B, X]), NOW, 7000)).LOOP, 1);
  // LOOP leaves: it fades; HOWARD and 95TH never blink out.
  for (const dt of [0, 200, 350, 699, 800]) {
    const a = alphas(anim.step(payload([A, B]), NOW, 60000 + dt));
    assert.equal(a.HOWARD, 1);
    assert.equal(a['95TH'], 1, `95TH at +${dt} ms`);
  }
});

test('clock rolls: a changed clock rolls from the frame it changes, then settles', () => {
  const t = 1791140000 - (1791140000 % 60) + 59;
  const p = { now: t, tzo: -18000, screen: 'transit', bright: 100, header: 'MORSE', rows: [{ ln: 'RD', lbl: 'HOWARD', t: [t + 3600], s: [0], a: 0 }], ticker: [], wx: { icon: 'sun', temp: 63, word: 'SUNNY' } };
  const r = draw.createNumRoller();
  const frame = (ms, now, pl = p) => { r.begin(ms); const f = draw.render(pl, { screen: 'transit', now, roller: r }); r.end(); return f; };
  frame(0, t);
  assert.equal(r.busy(0), false);
  assert.equal(r.clock(), true);
  const first = frame(1000, t + 1);   // the minute rolls over: p = 0 shows the old time
  assert.deepEqual(first.px, draw.render(p, { screen: 'transit', now: t }).px);
  assert.equal(r.busy(1000), true);
  const mid = frame(1000 + draw.ROLL_MS / 2, t + 1);
  const done = frame(1000 + draw.ROLL_MS + 1, t + 1);
  assert.notDeepEqual(mid.px, done.px);
  assert.deepEqual(done.px, draw.render(p, { screen: 'transit', now: t + 1 }).px);
  // The weather strip's temperature rolls when it changes (S3), and the
  // big overnight clock is a rolling clock too.
  frame(5000, t + 5, { ...p, wx: { ...p.wx, temp: 64 } });
  assert.equal(r.busy(5100), true);
  assert.equal(r.busy(5000 + draw.ROLL_MS + 1), false);
  frame(6000, t + 6, { ...p, rows: [] });
  assert.equal(r.clock(), true);
});

const FIVE_DAYS = [['SA', 71, 'sun'], ['SU', 78, 'sun'], ['MO', 66, 'rain'], ['TU', 52, 'cloudy'], ['WE', 60, 'pcloudy_day']].map(([d, hi, icon]) => ({ d, hi, icon }));

test('number rolls: the big clocks and the weather screen numbers roll mid-change, then settle', () => {
  const t = 1791140000 - (1791140000 % 60) + 59;
  const wx = { icon: 'sun', temp: 63, word: 'SUNNY', feels: 61, wind: 'NW 12', hi: 69, lo: 51, pop: 20, rl: 1 };
  const cases = [
    ['overnight clock', { now: t, tzo: -18000, screen: 'transit', bright: 100, header: null, rows: [], wx: null }, 'transit', (pl) => pl, (n) => n + 1],
    ['no games clock', { now: t, tzo: -18000, screen: 'baseball', bright: 100, mlb: { games: [] } }, 'baseball', (pl) => pl, (n) => n + 1],
    ['weather numbers', { now: t, tzo: -18000, screen: 'weather', bright: 100, warn: null, radar: { on: false, frames: [], wx } }, 'weather',
      (pl) => ({ ...pl, radar: { ...pl.radar, wx: { ...wx, temp: 64, pop: 30 } } }), (n) => n],
    ['top bar temperature', { now: t, tzo: -18000, screen: 'weather', bright: 100, warn: null, radar: { on: false, frames: [], wx: { ...wx, days: FIVE_DAYS } } }, 'weather',
      (pl) => ({ ...pl, radar: { ...pl.radar, wx: { ...pl.radar.wx, temp: 64 } } }), (n) => n],
  ];
  for (const [name, p, screen, change, later] of cases) {
    const r = draw.createNumRoller();
    const frame = (ms, now, pl) => { r.begin(ms); const f = draw.render(pl, { screen, now, roller: r }); r.end(); return f; };
    frame(0, t, p);
    const q = change(p), n2 = later(t);
    const first = frame(1000, n2, q);
    assert.deepEqual(first.px, draw.render(p, { screen, now: t }).px, `${name}: starts on the old frame`);
    assert.equal(r.busy(1000), true, name);
    const mid = frame(1000 + draw.ROLL_MS / 2, n2, q);
    const done = frame(1000 + draw.ROLL_MS + 1, n2, q);
    assert.notDeepEqual(mid.px, done.px, `${name}: mid-roll`);
    assert.notDeepEqual(mid.px, first.px, `${name}: mid-roll`);
    assert.deepEqual(done.px, draw.render(q, { screen, now: n2 }).px, `${name}: settles`);
  }  // Feels-like rolls too; its color follows the new value from the start
  // (one step along the temperature scale), so only the roll is checked.
  const r = draw.createNumRoller();
  const wp = (w) => ({ now: t, tzo: -18000, screen: 'weather', bright: 100, warn: null, radar: { on: false, frames: [], wx: w } });
  const frame = (ms, pl) => { r.begin(ms); const f = draw.render(pl, { screen: 'weather', now: t, roller: r }); r.end(); return f; };
  frame(0, wp(wx));
  frame(1000, wp({ ...wx, feels: 62 }));
  const mid = frame(1000 + draw.ROLL_MS / 2, wp({ ...wx, feels: 62 }));
  const done = frame(1000 + draw.ROLL_MS + 1, wp({ ...wx, feels: 62 }));
  assert.notDeepEqual(mid.px, done.px, 'feels mid-roll');
  assert.deepEqual(done.px, draw.render(wp({ ...wx, feels: 62 }), { screen: 'weather', now: t }).px, 'feels settles');
});

test('clock rolls off (croll false): clocks change in place, other numbers still roll', () => {
  const t = 1791140000 - (1791140000 % 60) + 59;
  const p = { now: t, tzo: -18000, screen: 'transit', bright: 100, croll: false, header: 'MORSE', rows: [{ ln: 'RD', lbl: 'HOWARD', t: [t + 3600], s: [0], a: 0 }], ticker: [], wx: { icon: 'sun', temp: 63, word: 'SUNNY' } };
  const r = draw.createNumRoller();
  const frame = (ms, now, pl = p) => { r.begin(ms); const f = draw.render(pl, { screen: 'transit', now, roller: r }); r.end(); return f; };
  frame(0, t);
  const first = frame(1000, t + 1);
  assert.deepEqual(first.px, draw.render(p, { screen: 'transit', now: t + 1 }).px, 'the new minute shows at once');
  assert.equal(r.clock(), true, 'the roller still knows a clock is on screen');
  // The weather strip's temperature isn't a clock: it still rolls.
  frame(5000, t + 5, { ...p, wx: { ...p.wx, temp: 64 } });
  const mid = frame(5000 + draw.ROLL_MS / 2, t + 5, { ...p, wx: { ...p.wx, temp: 64 } });
  assert.notDeepEqual(mid.px, draw.render({ ...p, wx: { ...p.wx, temp: 64 } }, { screen: 'transit', now: t + 5 }).px, 'temperature mid-roll');
  // Fixed rolls (tests, parity) follow the same rule.
  const nums = { 'hdr.clock': { from: '11:15', p: 0.5 } };
  assert.deepEqual(draw.render(p, { screen: 'transit', now: t, nums }).px, draw.render(p, { screen: 'transit', now: t }).px);
  assert.notDeepEqual(draw.render({ ...p, croll: true }, { screen: 'transit', now: t, nums }).px, draw.render(p, { screen: 'transit', now: t }).px);
});

test('number rolls: texts new to the screen just appear; reset drops rolls', () => {
  const r = draw.createNumRoller();
  r.begin(0); assert.equal(r.take('a', '1'), null); r.end();
  r.begin(10); assert.deepEqual(r.take('a', '2'), { from: '1', p: 0 }); r.end();
  r.reset();
  r.begin(20); assert.equal(r.take('a', '3'), null); assert.equal(r.take('b', '1'), null); r.end();
  assert.equal(r.busy(20), false);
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

test('timeSteps (ts): the third time a step dimmer than the second', () => {
  const rows = [{ ln: 'RD', lbl: 'HOWARD', t: [min(2), min(9), min(14)], s: [0, 0, 0], a: 0 },
    { ln: 'RD', lbl: '95TH', t: [min(3), min(8), min(13)], s: [1, 1, 1], a: 0 }];
  const [top0, top1] = draw.rowTops(2, true, false);
  const on = draw.renderTransit({ ...payload(rows), ts: true });
  const off = draw.renderTransit(payload(rows));
  // "14" / "13" end on column 63; the middle time sits left of them.
  assert.ok(count(on, draw.C.dimAmber2, 57, top0, 63, top0 + 4) > 0);
  assert.equal(count(on, draw.C.dimAmber, 57, top0, 63, top0 + 4), 0);
  assert.ok(count(on, draw.C.dimAmber, 40, top0, 56, top0 + 4) > 0);
  assert.ok(count(on, draw.C.schDim2, 57, top1, 63, top1 + 4) > 0);
  assert.ok(count(off, draw.C.dimAmber, 57, top0, 63, top0 + 4) > 0);
  assert.equal(count(off, draw.C.dimAmber2, 0, 0, 63, 31), 0);
});

// ---- announce screen (design spec §15) ----

test('messageLayout: note wraps 5x7 to 3 lines, then Tom Thumb (uppercase) to 5, else does not fit', () => {
  assert.deepEqual(draw.messageLayout('Dinner at 7', 'note'), { lines: ['Dinner at 7'] });
  assert.deepEqual(draw.messageLayout('Grab milk on the way home please', 'note'), { lines: ['Grab milk on', 'the way home', 'please'] });
  const long = draw.messageLayout('Leaving at 8:15 for the game. Meet at the north end of the Addison platform.', 'note');
  assert.equal(long.sm, 1);
  assert.ok(long.lines.length <= 5 && long.lines.every((l) => l === l.toUpperCase() && measure('small', l) <= 64));
  assert.equal(draw.messageLayout('word '.repeat(60), 'note'), null);
});

test('messageLayout: line breaks force a new line; emoji and private-use glyphs are dropped; empty is null', () => {
  assert.deepEqual(draw.messageLayout('Hi\nthere', 'note'), { lines: ['Hi', 'there'] });
  assert.deepEqual(draw.messageLayout('  Cake \u{1F382}  time ', 'note'), { lines: ['Cake time'] });
  assert.equal(draw.cleanMessage(`a${String.fromCodePoint(0xe002)}b\r\nc\td`), 'ab\nc d');
  assert.equal(draw.cleanMessage('‘Hi’ — café…'), '‘Hi’ — café…', 'phone punctuation and Latin-1 stay');
  assert.equal(draw.messageLayout('\u{1F382}', 'note'), null);
  assert.equal(draw.messageLayout('', 'big'), null);
});

test('messageLayout: typewriter leaves room for the cursor; big word is one 2x line; split-flap is gone', () => {
  assert.deepEqual(draw.MSG_STYLES, ['note', 'type', 'big', 'roll']);
  assert.equal(draw.messageLayout('Dinner at 7', 'flap'), null, 'removed Nov 2026');
  const typed = draw.messageLayout('Gone to the gym. Back by 6.', 'type');
  assert.ok(typed.lines.every((l) => measure('5x7', l) + 1 + 4 <= 64), 'the cursor fits after every line');
  assert.deepEqual(draw.messageLayout('Yay!', 'big'), { lines: ['Yay!'] });
  assert.equal(draw.messageLayout('Hooray!!', 'big'), null);
  assert.equal(draw.messageLayout('Go\nnow', 'big'), null);
  assert.equal(draw.messageLayout('Hi', 'marquee'), null, 'styles not built yet');
});

test('messageLayout at 128 (wide boards): lines as wide as both panels; a big word at 3x when it fits, else 2x', () => {
  assert.deepEqual(draw.messageLayout('Grab milk on the way home please', 'note', 128), { lines: ['Grab milk on the way home', 'please'] });
  const typed = draw.messageLayout('Gone to the gym. Back by 6. Dinner in the fridge.', 'type', 128);
  assert.equal(typed.lines.length, 2);
  assert.ok(typed.lines.every((l) => measure('5x7', l) + 1 + 4 <= 128), 'the cursor fits after every line');
  assert.deepEqual(draw.messageLayout('Go Cubs', 'big', 128), { lines: ['Go Cubs'], x3: 1 });
  assert.deepEqual(draw.messageLayout('Hooray!!', 'big', 128), { lines: ['Hooray!!'], x3: 1 });
  assert.deepEqual(draw.messageLayout('Welcome home', 'big', 128), { lines: ['Welcome home'] }, 'too wide for 3x');
  assert.equal(draw.messageLayout('Welcome home, everyone', 'big', 128), null);
  assert.equal(draw.messageLayout('Hooray!!', 'big', 64), null, 'a 64 board is unchanged');
  assert.deepEqual(draw.messageLayout('Yay!', 'big'), { lines: ['Yay!'] }, 'no x3 at 64');
  assert.equal(draw.messageLayout('Happy birthday, Sam! Dinner at Lula at 7.', 'roll', 128).lines.length, 2);
});

test('announce at 128: a 128-wide frame, centered on both panels; the 3x word is 18 px tall in capitals and centered', () => {
  const f = draw.render({ bright: 100, cols: 128, screen: 'announce', msg: { id: 1, style: 'note', ...draw.messageLayout('Dinner at 7', 'note', 128) } });
  assert.equal(f.w, 128);
  let x0 = 128, x1 = -1;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) if (f.get(x, y).some((v) => v)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  assert.ok(Math.abs(x0 - (127 - x1)) <= 1, `centered: ${x0}..${x1}`);
  const big = draw.render({ bright: 100, cols: 128, screen: 'announce', msg: { id: 1, style: 'big', ...draw.messageLayout('GO', 'big', 128) } });
  const rows = []; for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) if (big.get(x, y).some((v) => v)) { rows.push(y); break; }
  assert.deepEqual([rows[0], rows[rows.length - 1]], [7, 24]);
  const cta = draw.render({ bright: 100, cols: 128, screen: 'announce', msg: null });
  assert.equal(cta.w, 128);
});

const msgPayload = (text, style) => ({ bright: 100, screen: 'announce', msg: { id: 1, style, ...draw.messageLayout(text, style) } });
const litRows = (f) => { const rows = new Set(); for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (f.get(x, y).some((v) => v)) rows.add(y); return [...rows]; };

test('announce: no message shows a call to action; a note is centered', () => {
  const cta = draw.render({ bright: 100, screen: 'announce', msg: null });
  assert.ok(litRows(cta).length > 0);
  const f = draw.render(msgPayload('Dinner at 7', 'note'));
  let x0 = 64, x1 = -1;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (f.get(x, y).some((v) => v)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  assert.ok(Math.abs(x0 - (63 - x1)) <= 1, `centered: ${x0}..${x1}`);
  assert.deepEqual(hex(f.get(x0, litRows(f).find((y) => f.get(x0, y).some((v) => v)))), '#d8d8d8');
});

test('announce typewriter: types one character every 90 ms, cursor steady while typing, then blinking', () => {
  const p = msgPayload('Go!', 'type');
  const amber = (f) => { let n = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (hex(f.get(x, y)) === '#ffb000') n++; return n; };
  const cursor = (f) => { let n = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) if (hex(f.get(x, y)) === '#cc8d00') n++; return n; };
  const at = (t) => draw.render(p, { t });
  assert.equal(amber(at(0)), 0);
  assert.equal(cursor(at(0)), 28, '4 x 7 block');
  assert.ok(amber(at(400 + 90)) > 0 && amber(at(400 + 90)) < amber(at(400 + 180)));
  const intro = draw.messageIntroMs(p.msg);
  assert.equal(intro, 400 + 3 * 90);
  assert.equal(cursor(at(intro)), 28);
  assert.equal(cursor(at(intro + 530)), 0, 'blink off');
  assert.equal(cursor(at(intro + 1060)), 28);
  assert.deepEqual([draw.messageTick(p.msg, intro - 1), draw.messageTick(p.msg, intro), draw.messageTick(p.msg, intro + 530)], [-1, 0, 1]);
  assert.equal(draw.messageTick(msgPayload('Hi', 'note').msg, 5000), 0, 'still styles never change');
});

test('messageLayout: credits roll scrolls, so it takes more than a screen (up to 16 lines of 5x7)', () => {
  const long = 'Leaving at 8:15 for the game. Meet at the north end of the Addison platform, by the stairs.';
  const lay = draw.messageLayout(long, 'roll');
  assert.ok(lay.lines.length > 3 && !lay.sm);
  assert.ok(lay.lines.every((l) => measure('5x7', l) <= 64));
  assert.equal(draw.messageLayout(Array(17).fill('Hi').join('\n'), 'roll'), null, '17 lines');
});

test('announce credits roll: rises 1 px every 150 ms from below the panel, fades at the edges, pauses, loops', () => {
  const p = msgPayload('Dinner at 7\nbring wine', 'roll');
  const rows = (t) => litRows(draw.render(p, { t }));
  assert.deepEqual(rows(0), [], 'starts below the panel');
  // The first line's top row (baseline - 7) enters at the bottom after 2 + k steps.
  const top = (t) => Math.min(...rows(t));
  const a = top(20 * 150), b = top(21 * 150);
  assert.equal(a - b, 1, 'one pixel per step');
  assert.equal(top(20 * 150 + 149), a, 'no move between steps');
  // Gone after the last line clears the top, then a blank pause, then it comes round again.
  const travel = 40 + 2 + 10;
  assert.deepEqual(rows(travel * 150), []);
  assert.deepEqual(rows(travel * 150 + 1499), []);
  assert.deepEqual(rows(travel * 150 + 1500), [], 'next pass starts below the panel');
  assert.equal(top(travel * 150 + 1500 + 20 * 150), a, 'same as the first pass');
  // Edge rows fade: a line crossing the bottom rows is dimmer than mid-panel.
  const f = draw.render(p, { t: 7 * 150 });  // first line on rows 26-32
  const lit = (y) => { for (let x = 0; x < 64; x++) { const c = f.get(x, y); if (c.some((v) => v)) return c[0]; } return 0; };
  assert.ok(lit(31) > 0 && lit(31) < 0xd8 && lit(29) > lit(31), `fade ${lit(29)} > ${lit(31)}`);
  // A still (no t): the block centered.
  const still = litRows(draw.render(p));
  assert.ok(Math.abs(still[0] - (31 - still[still.length - 1])) <= 2, still.join());
  // The board redraws once per step.
  assert.deepEqual([draw.messageTick(p.msg, 0), draw.messageTick(p.msg, 149), draw.messageTick(p.msg, 150)], [0, 0, 1]);
  assert.equal(draw.messageIntroMs(p.msg), 0);
});

test('announce big word: 2x text, shaded pink at the top to amber at the bottom', () => {
  const f = draw.render(msgPayload('HI', 'big'));
  const rows = litRows(f);
  assert.equal(rows.length % 2, 0, 'doubled rows');
  const colorAt = (y) => { for (let x = 0; x < 64; x++) if (f.get(x, y).some((v) => v)) return f.get(x, y); return null; };
  const top = colorAt(rows[0]), bot = colorAt(rows[rows.length - 1]);
  assert.ok(top[1] < bot[1], 'greener (more amber) lower down');
});

test('width: a 128 payload (cols) shows 64-wide screens on both panels; slides and fades run across 128', () => {
  const p = payload([{ ln: 'RD', lbl: 'HOWARD', t: [min(3), min(9)], s: [0, 0], a: 0 }]);
  const narrow = draw.render(p);
  assert.equal(narrow.w, 64);
  for (const screen of ['weather']) {  // every clock face and announce have a 128 layout now
    const f = draw.render({ ...p, cols: 128 }, { screen });
    const n = draw.render(p, { screen });
    assert.equal(f.w, 128, screen);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) assert.deepEqual(f.get(x, y), n.get(x % 64, y), `${screen} ${x},${y}`);
  }
  // Only cols 128 is wide.
  assert.equal(draw.render({ ...p, cols: 96 }).w, 64);
  // The slide travels the whole width, plus the gap.
  assert.equal(draw.slideOffset(draw.SCREEN_SLIDE_MS, 128), 128 + draw.SLIDE_GAP);
  assert.equal(draw.slideOffset(draw.SCREEN_SLIDE_MS), 64 + draw.SLIDE_GAP);
  // From a 64-wide frame (a status screen): widened as the board showed it.
  const wide = { ...p, cols: 128 };
  const from = Array.from(draw.render(p, { screen: 'weather' }).px);
  const wfrom = Array.from(draw.render(wide, { screen: 'weather' }).px);
  const a = draw.render(wide, { screen: 'ticker', fade: { from, t: 40 } });
  const b = draw.render(wide, { screen: 'ticker', fade: { from: wfrom, t: 40 } });
  assert.deepEqual(Array.from(a.px), Array.from(b.px));
  const c = draw.render(wide, { screen: 'ticker', slide: { from, t: 150, dir: 1 } });
  const d = draw.render(wide, { screen: 'ticker', slide: { from: wfrom, t: 150, dir: 1 } });
  assert.deepEqual(Array.from(c.px), Array.from(d.px));
});

test('width: wide transit and ticker draw 128 across; overnight once, in the middle', () => {
  const rows = [{ ln: 'RD', lbl: 'HOWARD', t: [min(3), min(9)], s: [0, 0], a: 0 }];
  const ticker = [{ ln: 'RD', d: 'Howard', t: min(3), s: 0, a: 0 }, { ln: 'RD', d: '95th/Dan Ryan', t: min(5), s: 1, a: 0 }];
  const p = { ...payload(rows, ticker), cols: 128 };
  // Rows: the header clock and the times at the right edge, nothing mirrored.
  const f = draw.render(p);
  assert.equal(f.w, 128);
  assert.ok(count(f, '#ffb000', 120, 7, 127, 31) > 0, 'the first time at the right edge');
  assert.equal(count(f, '#d8d8d8', 64, 7, 100, 31), 0, 'no second label');
  // Split: the halves' labels, a row in each.
  const split = { ...p, view: 'split', halves: ['NORTHBOUND', 'SOUTHBOUND'], rows: [{ ...rows[0], h: 0 }, { ln: 'RD', lbl: '95TH', t: [min(4)], s: [0], a: 0, h: 1 }] };
  const sf = draw.render(split);
  assert.ok(count(sf, '#808080', 0, 1, 40, 5) > 0 && count(sf, '#808080', 66, 1, 110, 5) > 0, 'both labels');
  assert.ok(count(sf, '#ffb000', 40, 8, 61, 22) > 0 && count(sf, '#ffb000', 100, 8, 127, 22) > 0, 'times in both halves');
  // Divider lines: under the labels (row 7) and over the station line (25),
  // as the other views; no station line, no bottom line.
  assert.equal(count(sf, draw.C.divider, 0, 0, 127, 31), 0, 'no lines by default');
  const sd = draw.render({ ...split, headerDivider: true });
  assert.deepEqual([7, 25].map((y) => count(sd, draw.C.divider, 0, y, 127, y)), [128, 128]);
  assert.ok(count(sd, draw.C.dimHead, 0, 27, 127, 31) > 0, 'the station line dim');
  const sn = draw.render({ ...split, header: null, headerDivider: true });
  assert.deepEqual([7, 25].map((y) => count(sn, draw.C.divider, 0, y, 127, y)), [128, 0]);
  // An empty half says so.
  const half = draw.render({ ...split, rows: [split.rows[0]] });
  assert.ok(count(half, '#6c6c6c', 66, 14, 127, 19) > 0, 'NO TRAINS');
  // Ticker: the band to the right edge, the status icon at 120-126.
  const t = draw.render(p, { screen: 'ticker' });
  assert.equal(t.w, 128);
  assert.ok(count(t, '#ffffff', 120, 9, 126, 15) > 0, 'the live icon');
  assert.ok(count(t, '#ffffff', 120, 22, 126, 28) > 0, 'the schedule icon');
  // Overnight: the 64 owl, clock and NO TRAINS 32 px in, once; the line across.
  const night = draw.render({ ...p, rows: [] });
  assert.equal(night.w, 128);
  assert.equal(count(night, '#cccccc', 0, 0, 31, 30) + count(night, '#cccccc', 96, 0, 127, 30), 0, 'nothing outside columns 32-95');
  assert.ok(count(night, '#cccccc', 48, 5, 95, 15) > 0, 'the clock');
  assert.deepEqual(night.get(0, 31), night.get(127, 31), 'the line across');
});

test('baseball at 128: the line score for every layout; the batting half amber; X for a home half not needed', () => {
  const t = 1791140000;
  const side = (ab, c, r, rs, h, e) => ({ ab, c, r, rs, h, e, w: 1, l: 0 });
  const live = { id: 1, st: 'live', start: t - 3600, inn: 7, half: 'T', b: 2, s: 1, o: 2, on: [1, 0, 1],
    away: side('CHC', '#2a5bd8', 3, [0, 1, 0, 0, 2, 0], 7, 0), home: side('STL', '#d62a2a', 2, [1, 0, 0, 1, 0, 0], 5, 1) };
  const pay = (layout, g) => ({ now: t, tzo: 0, bright: 100, screen: 'baseball', cols: 128, mlb: { layout, games: [g] } });
  const f = draw.render(pay('classic', live));
  assert.equal(f.w, 128);
  assert.deepEqual(Array.from(draw.render(pay('logos', live)).px), Array.from(f.px), 'no logos at 128 yet');
  const lit = (x0, x1, y0, y1, color) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (hex(f.get(x, y)) === color) return true; return false; };
  assert.ok(lit(73, 76, 1, 5, '#ffb000'), 'the 7th inning header amber');
  assert.ok(lit(73, 76, 10, 14, '#ffb000'), 'away batting in the 7th: 0 in amber');
  assert.ok(!lit(73, 76, 18, 22, '#8f8f8f') && !lit(73, 76, 18, 22, '#ffb000'), 'home 7th not played');
  assert.ok(lit(118, 126, 26, 30, '#ffb000'), 'runners on the bases');
  assert.ok(lit(95, 95, 0, 23, '#333333'), 'divider column');
  // Final, home ahead after the top of the 9th: X.
  const fin = { ...live, st: 'final', away: { ...live.away, r: 1, rs: [0, 0, 0, 1, 0, 0, 0, 0, 0] }, home: { ...live.home, rs: [1, 0, 0, 1, 0, 0, 0, 0, null] } };
  const ff = draw.render(pay('classic', fin));
  const xs = []; for (let x = 89; x <= 93; x++) for (let y = 18; y <= 22; y++) if (ff.get(x, y).some((v) => v)) xs.push(x);
  assert.ok(xs.length > 0, 'X drawn in the home 9th');
  // No games: centered on 128.
  const ng = draw.render({ now: t, tzo: 0, bright: 100, screen: 'baseball', cols: 128, mlb: { games: [] } });
  let a = 128, b = -1; for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) if (ng.get(x, y).some((v) => v)) { a = Math.min(a, x); b = Math.max(b, x); }
  assert.ok(Math.abs(a - (127 - b)) <= 1, `centered: ${a}..${b}`);
});

// ---- buses (design spec §5, "Buses") ----
test('bus rows: the grey block, kept with "--" when nothing is predicted', () => {
  const now = 1_800_000_000;
  const bus = (lbl, t) => ({ ln: 'BUS', lbl, t, s: t.map(() => 0), a: 0, k: 1 });
  const p = { now, tzo: -21600, screen: 'transit', bright: 100, header: 'BUSES', view: 'dest', rows: [bus('22 SB', [now + 300, now + 800]), bus('96 WB', []), { ln: 'RD', lbl: 'HOWARD', t: [], s: [], a: 0 }], wx: null, warn: null };
  const v = draw.buildTransitView(p, now);
  // The kept row stays; a train row with no times still leaves.
  assert.deepEqual(v.rows.map((r) => r.lbl), ['22 SB', '96 WB']);
  assert.deepEqual(v.rows[1].cells.map((c) => [c.text, c.right, c.color, c.t]), [['--', 63, '#555555', 0]]);
  assert.deepEqual(v.rows[0].cells.map((c) => c.text), ['5', '14']);
  const f = draw.render(p, { now });
  assert.deepEqual([...f.get(0, v.rows[0].top)], [0x8a, 0x8a, 0x8a]);
  assert.deepEqual([...f.get(63, v.rows[1].top + 2)], [0x55, 0x55, 0x55]);
  // Its last bus gone (the payload is fresh): the row is still there.
  const later = draw.buildTransitView({ ...p, now: now + 400, rows: [bus('22 SB', [now + 300])] }, now + 400);
  assert.deepEqual(later.rows.map((r) => r.cells.map((c) => c.text)), [['--']]);
});

test('bus rows: "--" fades in after the last time fades out, and out before a new one', () => {
  const now = 1_800_000_000;
  const p = (t, at) => ({ now: at, tzo: -21600, screen: 'transit', bright: 100, header: 'BUSES', view: 'dest', rows: [{ ln: 'BUS', lbl: '96 WB', t, s: t.map(() => 0), a: 0, k: 1 }], wx: null, warn: null });
  const anim = draw.createTransitAnimator();
  const cells = (q, at, ms) => anim.step(q, at, ms).rows[0].cells.map((c) => [c.text, Math.round(c.alpha * 100)]);
  assert.deepEqual(cells(p([now + 20], now), now, 0), [['DUE', 100]]);
  assert.deepEqual(cells(p([], now + 60), now + 60, 1000), [['--', 0], ['DUE', 100]]);
  assert.deepEqual(cells(p([], now + 60), now + 60, 1000 + draw.FADE_MS), [['--', 0]]);
  assert.deepEqual(cells(p([], now + 60), now + 60, 1000 + 2 * draw.FADE_MS), [['--', 100]]);
  assert.deepEqual(cells(p([now + 600], now + 90), now + 90, 5000), [['9', 0], ['--', 100]]);
  assert.deepEqual(cells(p([now + 600], now + 90), now + 90, 5000 + 2 * draw.FADE_MS), [['9', 100]]);
});

test('peek: the bus variant draws pv.tr over the trains, and the train rows over the buses', () => {
  const now = 1_800_000_000;
  const trains = { tv: null, stn: '40100', header: 'MORSE', view: 'dest', halves: null, rows: [{ ln: 'RD', lbl: 'HOWARD', t: [now + 120], s: [0], a: 0 }], wx: null };
  const buses = { tv: 'bus', stn: 'bus', header: 'BUSES', view: 'dest', halves: null, rows: [{ ln: 'BUS', lbl: '22 SB', t: [], s: [], a: 0, k: 1 }], wx: null };
  const knob = { ring: ['transit', 'weather', 'cycle'], at: 0, vars: [['transit', 'ticker', 'bus'], [], []], sel: [0, 0, 0] };
  const onTrains = { now, tzo: -21600, bright: 100, ...trains, ticker: [], knob, pv: { tr: buses } };
  assert.equal(draw.peekView(onTrains, 0, 0).p, onTrains);
  assert.deepEqual([draw.peekView(onTrains, 0, 2).screen, draw.peekView(onTrains, 0, 2).p.header, draw.peekView(onTrains, 0, 2).p.rows[0].lbl, draw.peekView(onTrains, 0, 2).p.stn], ['transit', 'BUSES', '22 SB', 'bus']);
  assert.deepEqual([draw.peekView(onTrains, 0, 1).screen, draw.peekView(onTrains, 0, 1).p], ['ticker', onTrains]);
  const onBuses = { ...onTrains, ...buses, pv: { tr: trains } };
  assert.equal(draw.peekView(onBuses, 0, 2).p, onBuses);
  assert.deepEqual([draw.peekView(onBuses, 0, 0).p.header, draw.peekView(onBuses, 0, 0).p.tv, draw.peekView(onBuses, 0, 0).p.rows[0].lbl], ['MORSE', null, 'HOWARD']);
  // Without pv.tr (old payloads): what's on the panel.
  assert.equal(draw.peekView({ ...onTrains, pv: {} }, 0, 2).p.header, 'MORSE');
});

test('stale data: times become schedule-only; bus rows beside trains keep theirs, the buses view greys its own', () => {
  const now = 1_800_000_000;
  const train = { ln: 'RD', lbl: 'HOWARD', t: [now + 60, now + 600], s: [0, 0], a: 0 };
  const bus = { ln: 'BUS', lbl: '22 SB', t: [now + 300], s: [0], a: 0, k: 1 };
  const s = (p) => liveRows(p, now).map((r) => r.s);
  assert.deepEqual(s({ now, rows: [train, bus] }), [[0, 0], [0]], 'fresh: as sent');
  assert.deepEqual(s({ now, rows: [train, bus], stale: 1 }), [[1, 1], [0]], 'trains stale: trains grey, the bus not');
  assert.deepEqual(s({ now, tv: 'bus', rows: [bus], stale: 1 }), [[1]], 'Bus Tracker stale on the buses view');
});
