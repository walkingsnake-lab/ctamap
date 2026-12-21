'use strict';
// The board router: baseball screens, logos and the MLB poller.
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize } = require('./arrivals');
const {
  quiet, fakeLogos, fakeMlb, FULL, serve, morseJson, fakeTracker, post,
} = require('./test-helpers/board-server');

test('Cycle: its screens take turns; nothing takes it over (ballgames, alerts); baseball priority', async () => {
  const now = Math.floor(Date.now() / 1000);
  const live = (id, away, home) => ({ id, st: 'live', start: now - 3600, inn: 3, half: 'T', away: { ab: away, c: '#000000', r: 1 }, home: { ab: home, c: '#000000', r: 0 } });
  let games = [];
  const mlb = { get: (mode, opts) => { mlb.asked = opts; return games; }, raw: () => null };
  let warn = null;
  const nws = { get: async () => (warn ? [{ status: 'Actual', messageType: 'Alert', kind: 'svr', lvl: warn, rank: warn === 'warning' ? 3 : 2 }] : []) };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), mlb, nws });
  const post = (body) => s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify(body) });
  const get = async () => (await s.req(FULL)).body;
  const h = { headers: { 'X-Board-Token': 'tok' } };
  // Defaults: transit, no rotation.
  let b = await get();
  assert.deepEqual([b.screen, b.rot, b.hclock, b.croll], ['transit', null, true, true]);
  assert.ok(!('lnc' in b), 'line-colored names retired Dec 19, 2026: no longer sent');
  // The Cycle (screen 'auto'): transit and weather by default.
  await post({ screen: 'auto' });
  b = await get();
  assert.deepEqual([b.screen, b.rot], ['transit', { screens: ['transit', 'weather'], every: 60 }]);
  await post({ cycle: ['ticker', 'transit'], autoEvery: 120 });
  b = await get();
  assert.deepEqual([b.screen, b.rot], ['ticker', { screens: ['ticker', 'transit'], every: 120 }]);
  // The board's copy carries every Cycle screen's sections.
  let board = (await s.req('/board/update?b=home', h)).body;
  assert.ok('rows' in board && 'ticker' in board);
  // A board without clock firmware cycles only through what it draws.
  await post({ cycle: ['clock', 'weather', 'transit'] });
  board = (await s.req('/board/update?b=home', h)).body;
  assert.deepEqual([board.screen, board.rot], ['weather', { screens: ['weather', 'transit'], every: 120 }]);
  assert.ok(board.radar.frames, 'radar rides along for the weather turn');
  board = (await s.req('/board/update?b=home&hk=skyline', h)).body;
  assert.deepEqual(board.rot.screens, ['clock', 'weather', 'transit']);
  for (const bad of [['transit'], ['transit', 'transit'], ['transit', 'radar'], 'transit']) assert.equal((await post({ cycle: bad })).status, 400, JSON.stringify(bad));
  // Neither a game nor an NWS warning takes the Cycle over, and games aren't
  // even fetched unless baseball is shown.
  games = [live(1, 'CHC', 'STL')];
  warn = 'warning';
  await post({ alertJump: 'all' });
  b = await get();
  assert.deepEqual([b.screen, b.mlb.games], ['weather', []]); // the simulator's copy: no clock firmware reported
  warn = null;
  // Baseball as a Cycle turn gets the day's games.
  await post({ cycle: ['transit', 'baseball'] });
  assert.deepEqual((await get()).mlb.games.map((g) => g.id), [1]);
  // A shown Baseball screen asks for every game today.
  await post({ bbTeams: ['sox'], bbPre: 60, bbFinal: 5 });
  await get();
  assert.deepEqual(mlb.asked, { teams: ['cubs', 'sox', 'post'], pre: 3600, final: 300, line: false });
  // Priority: 'favorite' keeps only live Cubs/Sox games while one is on;
  // 'all' tells the board to rotate every game.
  games = [live(1, 'NYY', 'BOS'), live(2, 'CWS', 'CLE')];
  await post({ bbPriority: 'favorite' });
  assert.deepEqual((await get()).mlb.games.map((g) => g.id), [2]);
  await post({ bbPriority: 'all' });
  b = await get();
  assert.deepEqual([b.mlb.games.length, b.mlb.all], [2, true]);
  // Header clock and clock rolls.
  assert.ok(!('ts' in b), 'retired Dec 17, 2026: no longer sent');
  await post({ headerClock: false, clockRoll: false });
  b = await get();
  assert.deepEqual([b.hclock, b.croll], [false, false]);
  await s.close();
});

test('baseball: shown only when chosen (or a Cycle turn), never as a takeover', async () => {
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const tracker = () => fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now });
  const game = { id: 7, st: 'live', start: now - 3600, away: { ab: 'CHC', c: '#2a5bd8', r: 1, w: 92, l: 70 }, home: { ab: 'STL', c: '#d62a2a', r: 0, w: 88, l: 74 }, inn: 3, half: 'T', b: 0, s: 0, o: 0, on: [0, 0, 0] };
  const h = { headers: { 'X-Board-Token': 'tok' } };

  let s = await serve({ tracker: tracker(), mlb: fakeMlb([]) });
  s.store.update('home', { screen: 'auto' });
  let b = (await s.req(FULL)).body;
  assert.equal(b.screen, 'transit');
  assert.deepEqual(b.mlb, { layout: 'classic', games: [] });
  await s.close();

  s = await serve({ tracker: tracker(), mlb: fakeMlb([game]) });
  s.store.update('home', { screen: 'auto' });
  b = (await s.req(FULL)).body;
  assert.equal(b.screen, 'transit'); // a game on doesn't take the Cycle over
  const post = (body) => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  s.store.update('home', { screen: 'baseball' });
  b = (await s.req(FULL)).body;
  assert.equal(b.screen, 'baseball');
  assert.deepEqual(b.mlb.games, [game]);
  // A weather warning doesn't take the board off the game.
  await post({ warn: { kind: 'tor', lvl: 'warning' } });
  assert.equal((await s.req(FULL)).body.screen, 'baseball');
  // The phone can pick baseball directly.
  await post({});
  await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/state?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ screen: 'baseball' }) });
  assert.equal((await s.req(FULL)).body.screen, 'baseball');
  await s.close();

});

test('baseball: the simulator test game goes first in the list, in the chosen state', async () => {
  const b0 = (r) => r.body.mlb.games[0];
  const now = Math.floor(Date.now() / 1000);
  const arrivals = normalize(morseJson, { log: quiet });
  const shift = now - Math.min(...arrivals.map((a) => a.t)) + 120;
  const s = await serve({ tracker: fakeTracker({ arrivals: arrivals.map((a) => ({ ...a, t: a.t + shift })), fetchedAt: now }) });
  const post = (body) => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/test?b=home`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await post({ game: 'extra' })).status, 400);
  s.store.update('home', { screen: 'baseball' });
  for (const st of ['pre', 'live', 'final']) {
    const r = await post({ game: st });
    assert.equal((await r.json()).game, st);
    const b = (await s.req('/board/secret123/api/update?b=home')).body;
    assert.equal(b.mlb.games[0].st, st);
    assert.equal(b.mlb.games[0].away.ab, 'CHC');
    assert.equal(b.screen, 'baseball');
  }
  assert.equal(b0(await s.req('/board/secret123/api/update?b=home')).away.rs, undefined, 'no line score at 64');
  // A wide board's test game carries a line score that adds up to the runs.
  s.store.setCols('home', 128);
  for (const st of ['live', 'final']) {
    await post({ game: st });
    const g = b0(await s.req('/board/secret123/api/update?b=home'));
    for (const k of ['away', 'home']) assert.equal(g[k].rs.reduce((x, y) => x + (y || 0), 0), g[k].r, `${st} ${k}`);
  }
  await post({});
  assert.equal((await s.req('/board/secret123/api/update?b=home')).body.mlb.games.length, 0);
  await s.close();
});

test('forced Baseball asks for the wider forced windows; auto uses the auto ones', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { team } = require('./teams');
  const g = { id: 9, st: 'pre', start: now + 6 * 3600, away: { ...team(112), r: 0, w: 1, l: 0 }, home: { ...team(138), r: 0, w: 0, l: 1 } };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), mlb: fakeMlb([], [g]) });
  let b = (await s.req('/board/secret123/api/update?b=home')).body;
  assert.equal(b.screen, 'transit');
  assert.deepEqual(b.mlb.games, []);
  s.store.update('home', { screen: 'baseball' });
  b = (await s.req('/board/secret123/api/update?b=home')).body;
  assert.equal(b.screen, 'baseball');
  assert.equal(b.mlb.games[0].id, 9);
  await s.close();
});

test('baseball logo layout: payload carries logo ids and band colors; the board fetches logo crops', async () => {
  const now = Math.floor(Date.now() / 1000);
  const game = { id: 7, st: 'live', start: now - 3600, away: { ab: 'CHC', c: '#2a5bd8', r: 1 }, home: { ab: 'STL', c: '#d62a2a', r: 0 }, inn: 3, half: 'T', b: 0, s: 0, o: 0, on: [0, 0, 0] };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), mlb: fakeMlb([game]), logos: fakeLogos({ CHC: '#142d5a' }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  s.store.update('home', { baseballLayout: 'logos', screen: 'baseball' });
  const b = (await s.req(FULL)).body;
  assert.equal(b.mlb.layout, 'logos');
  assert.equal(b.mlb.dim, 0.9);
  assert.deepEqual([b.mlb.games[0].away.lg, b.mlb.games[0].away.bd], ['CHC-1', '#142d5a']);
  assert.deepEqual([b.mlb.games[0].home.lg, b.mlb.games[0].home.bd], [null, '#d62a2a']); // no logo: the team color (the board dims)
  const logo = await fetch(`http://127.0.0.1:${s.port}/board/logo/CHC-1`, h);
  assert.equal(logo.status, 200);
  assert.equal((await logo.arrayBuffer()).byteLength, 864);
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/logo/CHC-1`)).status, 401);
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/logo/NOPE-1`, h)).status, 404);
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/logo/CHC-1`)).status, 200);
  assert.deepEqual((await s.req('/board/secret123/api/logos')).body, { teams: ['CHC'], updated: null });
  const one = await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/logos?team=XYZ`, { method: 'POST', body: 'nope' });
  assert.equal(one.status, 400);
  const bad = await fetch(`http://127.0.0.1:${s.port}/board/secret123/api/logos`, { method: 'POST', body: 'nope' });
  assert.equal(bad.status, 400);
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&screen=baseball`)).status, 200);
  await s.close();
});

test('baseball: a wide board asks the poller for the line score', async () => {
  const asked = [];
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: Math.floor(Date.now() / 1000) }), mlb: { get: (mode, opts) => { asked.push(opts); return []; }, raw: () => null } });
  s.store.update('home', { screen: 'baseball' });
  await s.req('/board/secret123/api/update?b=home');
  assert.equal(asked.at(-1).line, false);
  s.store.setCols('home', 128);
  await s.req('/board/secret123/api/update?b=home');
  assert.equal(asked.at(-1).line, true);
  await s.close();
});

test('MLB starts polling only once a board shows baseball', async () => {
  let starts = 0;
  const mlb = { ...fakeMlb(), start() { starts++; return this; } };
  const s = await serve({ tracker: fakeTracker(null), mlb });
  const H = { headers: { 'X-Board-Token': 'tok' } };
  assert.equal((await s.req('/board/update?b=home', H)).status, 200);
  assert.equal(starts, 0);
  s.store.update('home', { screen: 'baseball' });
  await s.req('/board/update?b=home', H);
  await s.req('/board/update?b=home', H);
  assert.equal(starts, 1);
  await s.close();
});
