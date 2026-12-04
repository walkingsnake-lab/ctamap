'use strict';
// The reference renderer: baseball (design spec §8): classic, logo and band layouts.
const test = require('node:test');
const assert = require('node:assert/strict');
const draw = require('./render');
const { hex, NOW, payload, count } = require('./test-helpers/draw');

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
