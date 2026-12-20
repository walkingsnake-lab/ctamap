'use strict';
// The reference renderer (server/board/draw.js, through render.js): transit rows, the ticker, the animator, the chrono view, the header, clock and number rolls, widths, buses. Other screens: draw-*.test.js; shared helpers: test-helpers/draw.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const draw = require('./render');
const { liveRows, easeInOut } = require('./draw');
const { measure } = require('./fonts');
const { hex, NOW, min, payload, count } = require('./test-helpers/draw');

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

test('a payload\'s old `ts` (the removed dim-later-times option) changes nothing: the third time is the second\'s color', () => {
  const rows = [{ ln: 'RD', lbl: 'HOWARD', t: [min(2), min(9), min(14)], s: [0, 0, 0], a: 0 },
    { ln: 'RD', lbl: '95TH', t: [min(3), min(8), min(13)], s: [1, 1, 1], a: 0 }];
  const [top0, top1] = draw.rowTops(2, true, false);
  const on = draw.renderTransit({ ...payload(rows), ts: true });
  // "14" / "13" end on column 63.
  assert.ok(count(on, draw.C.dimAmber, 57, top0, 63, top0 + 4) > 0);
  assert.ok(count(on, draw.C.schDim, 57, top1, 63, top1 + 4) > 0);
  assert.deepEqual(on.px, draw.renderTransit(payload(rows)).px);
  assert.equal(draw.C.dimAmber2, undefined);
  assert.equal(draw.C.schDim2, undefined);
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
  // No station line (Dec 19, 2026), even with a header in the payload: by
  // default only the line between the halves, top to bottom (x63). Divider
  // lines: under the labels (row 7) only.
  assert.equal(count(sf, draw.C.dimHead, 0, 24, 127, 31), 0, 'no station line');
  assert.equal(count(sf, draw.C.divider, 0, 0, 127, 31), 32, 'only the line between the halves');
  assert.equal(count(sf, draw.C.divider, 63, 0, 63, 31), 32, 'rows 0-31');
  const sd = draw.render({ ...split, headerDivider: true });
  assert.deepEqual([7, 25].map((y) => count(sd, draw.C.divider, 0, y, 127, y)), [128, 1]);
  // Rows as under a header: one row a half at 16 (18 under the divider).
  assert.ok(count(sf, '#ffb000', 40, 16, 61, 20) > 0 && count(sf, '#ffb000', 40, 0, 61, 15) === 0, 'the row at 16');
  // An empty half says so, where one row would sit.
  const half = draw.render({ ...split, rows: [split.rows[0]] });
  assert.ok(count(half, '#6c6c6c', 66, 16, 127, 20) > 0, 'NO TRAINS');
  assert.equal(count(half, '#6c6c6c', 66, 0, 127, 15) + count(half, '#6c6c6c', 66, 21, 127, 31), 0, 'NO TRAINS on rows 16-20');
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

test('wide halves: a line between them, the full height between the bars, in two columns and the split alike', () => {
  const row = (ln, lbl, h, extra = {}) => ({ ln, lbl, t: [min(3), min(9)], s: [0, 0], a: 0, h, ...extra });
  const rows = [row('RD', 'HOWARD', 0), row('RD', '95TH', 0), row('GR', 'HARLEM', 0), row('GR', 'COTTAGE', 1), row('OR', 'MIDWAY', 1)];
  const p = { ...payload(rows, []), cols: 128, view: 'cols2', header: 'ROOSEVELT', wx: null };
  const line = (f) => { const ys = []; for (let y = 0; y < 32; y++) if (hexOf(f.get(63, y)) === draw.C.divider) ys.push(y); return ys; };
  const hexOf = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Two columns under the header: from row 7 (under the header) to the bottom, at x63 only.
  const f = draw.render(p);
  assert.deepEqual(line(f), range(7, 31));
  assert.equal(count(f, draw.C.divider, 0, 0, 127, 31), 25, 'nothing else in the divider grey');
  assert.equal(count(f, '#000000', 62, 0, 62, 31) + count(f, '#000000', 64, 0, 65, 31), 32 * 3, 'the rest of the gutter stays dark');
  // However few rows: the same line.
  assert.deepEqual(line(draw.render({ ...p, rows: [rows[0], rows[3]] })), range(7, 31));
  // The animator's frames carry it too.
  const anim = draw.createTransitAnimator();
  assert.deepEqual(line(draw.render(p, { view: anim.step(p, p.now, 0) })), line(f));
  // With the header's divider: from row 8, meeting it (row 7 is the divider);
  // over the weather strip: to 25 (24, meeting its divider on 25); no header: from the top.
  assert.deepEqual(line(draw.render({ ...p, headerDivider: true })), range(7, 31));
  assert.deepEqual(draw.buildTransitView({ ...p, headerDivider: true }, p.now).gut, [8, 31]);
  assert.deepEqual(line(draw.render({ ...p, wx: { t: 41, c: 0 } })), range(7, 25));
  assert.deepEqual(draw.buildTransitView({ ...p, wx: { t: 41, c: 0 }, headerDivider: true }, p.now).gut, [8, 24]);
  assert.deepEqual(line(draw.render({ ...p, header: null })), range(0, 31));
  // One column only: no second list to part from.
  assert.deepEqual(line(draw.render({ ...p, rows: rows.filter((r) => !r.h) })), []);
  // The split (Dec 19, 2026): top to bottom, between the labels (no
  // station line), with or without divider lines; also beside a half that
  // says NO TRAINS.
  const sp = { ...p, view: 'split', halves: ['INBOUND', 'OUTBOUND'] };
  assert.deepEqual(line(draw.render({ ...sp, rows: [rows[0], rows[3]] })), range(0, 31));
  assert.deepEqual(line(draw.render({ ...sp, rows })), range(0, 31));
  assert.deepEqual(line(draw.render({ ...sp, headerDivider: true, rows })), range(0, 31));
  assert.deepEqual(line(draw.render({ ...sp, header: null, rows })), range(0, 31));
  assert.deepEqual(line(draw.render({ ...sp, rows }, { view: draw.createTransitAnimator().step({ ...sp, rows }, p.now, 0) })), range(0, 31), 'the animator\'s frames too');
  assert.deepEqual(line(draw.render({ ...sp, rows: rows.filter((r) => !r.h) })), range(0, 31));
  // With the weather strip (Dec 19, 2026): to row 25 over it (24 meeting its
  // divider), rows as under a header with the strip: 8, 14, 20.
  const spw = { ...sp, wx: { icon: 'pcloudy_day', temp: 63, word: 'PT CLOUDY', hi: 69, lo: 51 }, rows };
  assert.deepEqual(line(draw.render(spw)), range(0, 25));
  assert.deepEqual(draw.buildTransitView({ ...spw, headerDivider: true }, p.now).gut, [0, 24]);
  assert.deepEqual(draw.buildTransitView(spw, p.now).rows.filter((r) => r.h === 0).map((r) => r.top), [8, 14, 20]);
  const fw = draw.render({ ...spw, headerDivider: true });
  assert.equal(count(fw, draw.C.divider, 0, 25, 127, 25), 128, 'the line over the strip');
  let lit = 0;
  for (let y = 27; y < 32; y++) for (let x = 0; x < 128; x++) if (fw.get(x, y).some((v) => v)) lit++;
  assert.ok(lit > 20, 'the strip');
  // Its rows sit as under a header: three a half at 9, 17, 25 (10, 18, 26 under the divider).
  assert.deepEqual(draw.buildTransitView({ ...sp, rows }, p.now).rows.filter((r) => r.h === 0).map((r) => r.top), [9, 17, 25]);
  assert.deepEqual(draw.buildTransitView({ ...sp, headerDivider: true, rows }, p.now).rows.filter((r) => r.h === 0).map((r) => r.top), [10, 18, 26]);
});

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
  // The trains' arriving rows (`arr`) come along (review: a Howard board on
  // buses late at night peeked NO TRAINS); a buses view clears them.
  const arriving = { ...trains, header: 'HOWARD', rows: [], arr: [{ ln: 'RD', lbl: '95TH', t: [now + 180], s: [0], a: 0 }] };
  const peeked = draw.peekView({ ...onBuses, pv: { tr: arriving } }, 0, 0).p;
  assert.deepEqual([peeked.rows, peeked.arr[0].lbl, draw.buildTransitView(peeked, now).arrTop != null], [[], '95TH', true]);
  assert.equal(draw.peekView({ ...onTrains, ...arriving, pv: { tr: buses } }, 0, 2).p.arr, null, 'buses: no arriving rows');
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

// The 64 ticker's first row: band rows 7..18, 5x7 text on rows 10..16.
const whiteCols = (f) => { const cols = []; for (let x = 0; x < 64; x++) if (count(f, '#ffffff', x, 7, x, 18) > 0) cols.push(x); return cols; };
const whiteColsIn = (f, x0, x1) => { const cols = []; for (let x = x0; x <= x1; x++) if (count(f, '#ffffff', x, 7, x, 18) > 0) cols.push(x); return cols; };

test('64 ticker: the name from x6, digits, 1 px and a lowercase m ending at column 63', () => {
  const item = (d, t) => ({ ln: 'BL', d, t, s: 0, a: 0 });
  const m = draw.render(payload([], [item('Forest Pk', min(12))]), { screen: 'ticker' });
  assert.equal(measure('5x7', 'Forest Pk'), 41);
  // The name: columns 6..46; 2 px clear; "12" on 49..57; 1 px; the m on 59..63.
  assert.equal(whiteColsIn(m, 0, 6).join(), '6');
  assert.ok(whiteColsIn(m, 46, 46).length === 1);
  assert.deepEqual(whiteColsIn(m, 47, 48), []);
  assert.ok(whiteColsIn(m, 49, 57).length >= 7);
  assert.deepEqual(whiteColsIn(m, 58, 58), []);
  assert.deepEqual(whiteColsIn(m, 59, 63), [59, 60, 61, 62, 63], 'the m, 5 px');
  // Two panels keep their own row: `min`, right-aligned at 116.
  const wide = payload([], [item('Forest Park', min(12))]);
  const w = draw.render({ ...wide, cols: 128 }, { screen: 'ticker' });
  let last = -1;
  for (let x = 0; x <= 116; x++) if (count(w, '#ffffff', x, 7, x, 18) > 0) last = x;
  assert.equal(last, 116);
  assert.equal(count(w, '#ffffff', 117, 7, 119, 18), 0);
});

test('64 ticker: Due ends at column 63; a second train within the minute reads 2m', () => {
  const item = (t) => ({ ln: 'RD', d: 'Howard', t, s: 0, a: 0 });
  const f = draw.render(payload([], [item(NOW + 20), item(NOW + 45)]), { screen: 'ticker' });
  const second = (x0, x1) => { const cols = []; for (let x = x0; x <= x1; x++) if (count(f, '#ffffff', x, 20, x, 31) > 0) cols.push(x); return cols; };
  // Row 1: "Due" (14 px) on 50..63.
  assert.equal(Math.max(...whiteCols(f)), 63);
  assert.deepEqual(whiteColsIn(f, 44, 49), []);
  assert.ok(whiteColsIn(f, 50, 50).length === 1);
  // Row 2: "2" on 54..57, 1 px, the m on 59..63.
  assert.deepEqual(second(59, 63), [59, 60, 61, 62, 63]);
  assert.deepEqual(second(58, 58), []);
  assert.ok(second(54, 57).length >= 3);
  assert.deepEqual(second(44, 53), []);
});

test('the status red is #a01414: the alert circle and the stale line', () => {
  assert.equal(draw.C.red, '#a01414');
  const rows = [{ ln: 'RD', lbl: 'HOWARD', al: 'HOWARD', t: [min(2), min(9)], s: [0, 0], a: 1 }];
  const f = draw.renderTransit({ ...payload(rows), stale: 1 });
  assert.equal(count(f, '#a01414', 0, 0, 63, 0), 64, 'the stale line');
  assert.equal(count(f, '#a01414', 0, 1, 63, 31), 17, 'the circle');
  assert.equal(count(f, '#ff2020', 0, 0, 63, 31), 0);
  const tk = draw.render(payload([], [{ ln: 'RD', d: 'Howard', t: min(5), s: 0, a: 1 }]), { screen: 'ticker' });
  assert.equal(count(tk, '#a01414', 0, 7, 4, 18), 17, 'the ticker\'s circle in the index column');
});

test('two-panel ticker: the alert circle on the band keeps #ff2020, which shows on the Red Line', () => {
  const p = { ...payload([], [{ ln: 'RD', d: 'Howard', t: min(5), s: 0, a: 1 }]), cols: 128 };
  for (const tickerFill of [55, 80]) {
    const f = draw.render({ ...p, tickerFill }, { screen: 'ticker' });
    assert.equal(count(f, '#ff2020', 5, 7, 127, 18), 17, `the circle at ${tickerFill}%`);
    assert.equal(count(f, '#a01414', 0, 7, 127, 18), 0);
  }
});

// ---- the ticker's frozen cycle (design: docs/superpowers/specs/2026-12-18-ticker-frozen-cycle-design.md) ----
const tk = (ln, d, m) => ({ ln, d, t: min(m), s: 0, a: 0 });
const RED55 = '#' + [0xc6, 0x0c, 0x30].map((v) => Math.round(v * 0.55).toString(16).padStart(2, '0')).join('');
const names = (items) => items.map((x) => x.d);

test('ticker draws a given list in place of the payload\'s, as it is', () => {
  const given = [tk('RD', 'Howard', 4), tk('BL', 'OHare', 9)];
  const p = payload([], [tk('BR', 'Kimball', 2), tk('RD', '95th', 3)]);
  assert.deepEqual(draw.renderTicker(p, { items: given }).px, draw.renderTicker(payload([], given)).px);
  // A train long gone keeps its row, reading Due: the payload's own list would drop it.
  const gone = [{ ...tk('RD', 'Howard', 4), t: NOW - 300 }, tk('RD', '95th', 6)];
  const due = [{ ...tk('RD', 'Howard', 4), t: NOW + 20 }, tk('RD', '95th', 6)];
  assert.deepEqual(draw.renderTicker(p, { items: gone }).px, draw.renderTicker(payload([], due)).px);
  // Stale data marks a given list schedule-only too.
  assert.deepEqual(draw.renderTicker({ ...p, stale: 1 }, { items: given }).px, draw.renderTicker({ ...payload([], given), stale: 1 }).px);
  assert.deepEqual(names(draw.liveTicker(payload([], [...given, { ...tk('G', 'Gone', 1), t: NOW - 31 }]), NOW)), ['Howard', 'OHare']);
});

test('ticker rowFade dims the rows and leaves the header lit', () => {
  const p = payload([], [tk('RD', 'Howard', 4), tk('RD', '95th', 9)]);
  const full = draw.renderTicker(p);
  assert.deepEqual(draw.renderTicker(p, { rowFade: 1 }).px, full.px);
  const off = draw.renderTicker(p, { rowFade: 0 });
  for (let y = 7; y < 32; y++) for (let x = 0; x < 64; x++) assert.deepEqual(off.get(x, y), [0, 0, 0]);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 64; x++) assert.deepEqual(off.get(x, y), full.get(x, y));
  const half = draw.renderTicker(p, { rowFade: 0.5 });
  assert.deepEqual(half.get(30, 8), full.get(30, 8).map((v) => Math.round(v * 0.5)));
  assert.ok(count(full, RED55, 5, 7, 63, 31) > 0 && count(half, RED55, 5, 7, 63, 31) === 0);
});

// Runs a pager from t0 to t1 (ms) in 25 ms steps; `at` may swap the payload.
function runPager(pg, p, t0, t1, each) {
  let out = null;
  for (let t = t0; t <= t1; t += 25) {
    const q = typeof p === 'function' ? p(t) : p;
    out = pg.step(q, NOW, t);
    if (each) each(out, t, q);
  }
  return out;
}
const SIX = [tk('RD', 'A', 1), tk('RD', 'B', 2), tk('BL', 'C', 3), tk('BL', 'D', 4), tk('BR', 'E', 5), tk('BR', 'F', 6)];
const HOLD = 8000, SLIDE = 1200, FADE = 125;
const WRAP = 3 * HOLD + 2 * SLIDE; // the last page's hold ends

test('ticker pager: the list holds still for the cycle, then fades to the newest at page 1', () => {
  assert.equal(draw.TICKER_FADE_MS, FADE);
  const a = payload([], SIX), b = payload([], [...SIX].reverse());
  const pg = draw.createTickerPager();
  const seen = [];
  let minFade = 1;
  runPager(pg, (t) => (t < 3000 ? a : b), 0, WRAP - 25, (o, t) => {
    assert.deepEqual(names(o.items), names(SIX), `at ${t}`);
    assert.equal(o.rowFade, 1);
    assert.equal(o.pages, 3);
    if (seen[seen.length - 1] !== o.page) seen.push(o.page);
    if (o.page === 2) assert.equal(o.slide, 0);
  });
  assert.deepEqual(seen, [0, 1, 2]);
  // A slide between pages, as before.
  const mid = draw.createTickerPager();
  assert.ok(runPager(mid, a, 0, HOLD + SLIDE / 2).slide > 0.4);
  assert.ok(mid.busy(a, HOLD + SLIDE / 2) && !mid.busy(a, HOLD / 2));
  // The wrap: out, the new list at page 1, in.
  const out = pg.step(b, NOW, WRAP + 100);
  assert.deepEqual(names(out.items), names(SIX));
  assert.ok(out.rowFade < 0.25 && out.page === 2 && out.slide === 0);
  assert.ok(pg.busy(b, WRAP + 100));
  runPager(pg, b, WRAP + 125, WRAP + 125 + FADE - 25, (o) => {
    assert.deepEqual(names(o.items), names(SIX).reverse());
    assert.equal(o.page, 0);
    minFade = Math.min(minFade, o.rowFade);
  });
  assert.equal(minFade, 0);
  const settled = pg.step(b, NOW, WRAP + 125 + FADE);
  assert.equal(settled.rowFade, 1);
  assert.ok(!pg.busy(b, WRAP + 125 + FADE));
});

test('ticker pager: a payload landing in the fade-out is the one shown after it', () => {
  const a = payload([], SIX), b = payload([], SIX.slice(2)), c = payload([], [tk('G', 'Z', 3)]);
  const pg = draw.createTickerPager();
  runPager(pg, a, 0, WRAP - 25);
  const o = runPager(pg, (t) => (t < WRAP + 50 ? b : c), WRAP, WRAP + 300, (x, t) => {
    if (t < WRAP + 125) assert.deepEqual(names(x.items), names(SIX)); // no flicker back mid-fade
  });
  // Three pages down to one item: page 1.
  assert.deepEqual(names(o.items), ['Z']);
  assert.equal(o.page, 0);
  assert.equal(o.pages, 1);
});

test('ticker pager: one page changes quietly unless its rows change', () => {
  const two = [tk('RD', 'Howard', 4), tk('RD', '95th', 9)];
  const later = [tk('RD', 'Howard', 5), { ...tk('RD', '95th', 10), s: 1 }];
  const pg = draw.createTickerPager();
  let dimmed = false;
  const o = runPager(pg, (t) => (t < 3000 ? payload([], two) : payload([], later)), 0, 3 * HOLD + 500, (x, t, q) => {
    dimmed = dimmed || x.rowFade < 1 || pg.busy(q, t);
    if (t < HOLD) assert.equal(x.items[0].t, min(4)); // frozen for the hold
  });
  assert.equal(dimmed, false);
  assert.equal(o.items[0].t, min(5));
  assert.equal(o.items[1].s, 1);
  // A different destination: the fade.
  const other = payload([], [tk('RD', 'Howard', 5), tk('BR', 'Kimball', 7)]);
  let low = 1;
  const end = runPager(pg, other, 3 * HOLD + 525, 5 * HOLD, (x) => { low = Math.min(low, x.rowFade); });
  assert.ok(low < 0.3);
  assert.deepEqual(names(end.items), ['Howard', 'Kimball']);
  assert.equal(end.rowFade, 1);
});

test('ticker pager: departed trains keep their rows until the wrap', () => {
  const soon = SIX.map((x, i) => ({ ...x, t: NOW + 5 + i }));
  const pg = draw.createTickerPager();
  const p = payload([], soon);
  // The clock runs on: by the last page every train is long past its drop time.
  let last = null;
  for (let t = 0; t < WRAP; t += 25) last = pg.step(p, NOW + t / 1000 + 600, t);
  // (the first step took the list at NOW + 600: nothing left)
  assert.equal(last.items.length, 0);
  const pg2 = draw.createTickerPager();
  pg2.step(p, NOW, 0);
  for (let t = 25; t < WRAP; t += 25) last = pg2.step(p, NOW + 600, t);
  assert.equal(last.items.length, 6);
  assert.equal(last.page, 2);
  for (let t = WRAP; t <= WRAP + 400; t += 25) last = pg2.step(p, NOW + 600, t);
  assert.deepEqual(last, { items: [], page: 0, pages: 1, slide: 0, rowFade: 1 });
});

test('ticker pager: a long gap, an empty list, and reset', () => {
  const a = payload([], SIX), b = payload([], [...SIX].reverse());
  const pg = draw.createTickerPager();
  runPager(pg, a, 0, WRAP - 25);
  assert.ok(pg.due(a, WRAP) && !pg.due(a, WRAP - 25));
  // Not drawn for a minute past the hold: the newest list at page 1, and busy ends by itself.
  assert.ok(!pg.busy(a, WRAP + 30000));
  // The fade-out was never drawn, so there's no fade in from black either.
  const late = pg.step(b, NOW, WRAP + 60000);
  assert.deepEqual(names(late.items), names(SIX).reverse());
  assert.deepEqual([late.page, late.rowFade], [0, 1]);
  assert.ok(!pg.busy(b, WRAP + 60050));
  // The same on an earlier page (the knob menu, a lost connection): a whole
  // page late and more, the list on hand is old news.
  for (const from of [3000, HOLD + SLIDE + 3000]) {
    const g = draw.createTickerPager();
    runPager(g, a, 0, from);
    const back = g.step(b, NOW, from + 600000);
    assert.deepEqual(names(back.items), names(SIX).reverse(), `from ${from}`);
    assert.deepEqual([back.page, back.slide, back.rowFade], [0, 0, 1]);
    assert.ok(!g.busy(b, from + 600025));
  }
  // Only late (a slow request on a board without its network task): the
  // next page of the same list, not a restart.
  const slow = draw.createTickerPager();
  runPager(slow, a, 0, 3000);
  const on = slow.step(b, NOW, HOLD + SLIDE + 4000);
  assert.deepEqual(names(on.items), names(SIX));
  assert.equal(on.page, 1);
  // Late into the fade-out window on the last page after drawing some of it: the fade carries on.
  const part = draw.createTickerPager();
  runPager(part, a, 0, WRAP + 50);
  const rest = part.step(b, NOW, WRAP + 4000);
  assert.deepEqual([names(rest.items)[0], rest.page, rest.rowFade], ['F', 0, 0]);
  // Nothing showing: trains are taken as soon as there are some.
  const e = draw.createTickerPager();
  assert.deepEqual(e.step(payload([], []), NOW, 0).items, []);
  assert.ok(!e.busy(payload([], []), 9000) && runPager(e, payload([], []), 25, 20000).rowFade === 1);
  const got = e.step(a, NOW, 20100);
  assert.equal(got.items.length, 6);
  assert.equal(got.rowFade, 0);
  assert.equal(e.step(a, NOW, 20100 + FADE).rowFade, 1);
  // reset(): the newest list at once, no fade.
  pg.reset();
  const fresh = pg.step(a, NOW, 90000);
  assert.deepEqual(names(fresh.items), names(SIX));
  assert.deepEqual([fresh.page, fresh.rowFade], [0, 1]);
});

test('ticker pager: a longer hold set mid-fade goes back to holding', () => {
  const a = payload([], SIX);
  const pg = draw.createTickerPager();
  runPager(pg, a, 0, WRAP + 50);
  const longer = { ...a, anim: { pageHold: 15000, slide: SLIDE } };
  runPager(pg, longer, WRAP + 75, WRAP + 3000, (o) => {
    assert.equal(o.rowFade, 1);
    assert.deepEqual(names(o.items), names(SIX));
  });
});

test('a row waiting to fade in leaves the row fading out where it is untouched', () => {
  // A destination swapped for another in the same slot: the new row waits
  // at alpha 0 while the old one fades. Drawn then, its block and label
  // painted black over the old row (found in review, Dec 19, 2026).
  const now = 1_800_000_000;
  const r = (ln, lbl, m) => ({ ln, lbl, t: [now + m * 60, now + (m + 9) * 60], s: [0, 0], a: 0 });
  for (const [cols, extra] of [[64, {}], [128, { view: 'split', halves: ['INBOUND', 'OUTBOUND'] }]]) {
    const h = (row, side) => (cols === 128 ? { ...row, h: side } : row);
    const base = { now, tzo: -21600, screen: 'transit', bright: 100, header: 'BELMONT', view: 'dest', wx: null, warn: null, ...(cols === 128 ? { cols } : {}), ...extra };
    const p0 = { ...base, rows: [h(r('RD', 'HOWARD', 3), 0), h(r('PR', 'LINDEN', 1), 0), h(r('RD', '95TH', 2), 1)] };
    const p1 = { ...base, rows: [h(r('RD', 'HOWARD', 3), 0), h(r('BR', 'LOOP', 5), 0), h(r('RD', '95TH', 2), 1)] };
    const anim = draw.createTransitAnimator();
    anim.step(p0, now, 0);
    anim.step(p1, now, 5000);
    const v = anim.step(p1, now, 5000 + 100);
    const old = v.rows.find((x) => x.lbl === 'LINDEN'), neu = v.rows.find((x) => x.lbl === 'LOOP');
    assert.ok(old && old.alpha > 0 && old.alpha < 1, `${cols}: LINDEN fading out`);
    assert.ok(neu && neu.alpha === 0, `${cols}: LOOP waiting`);
    assert.equal(Math.round(old.top), Math.round(neu.top), `${cols}: the same slot`);
    // The frame matches one drawn without the waiting row.
    const f = draw.render(p1, { now, view: v });
    const g = draw.render(p1, { now, view: { ...v, rows: v.rows.filter((x) => x !== neu) } });
    for (let y = 0; y < 32; y++) for (let x = 0; x < f.w; x++) assert.deepEqual(f.get(x, y), g.get(x, y), `${cols}: pixel ${x},${y}`);
  }
});
