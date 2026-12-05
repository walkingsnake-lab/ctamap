'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createMlb, shown, trackScores, nextDelay, url, prioritize, PRE_S, FINAL_S, FAST_S, SLOW_S } = require('./mlb');

const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'mlb', 'schedule-2026-10-03-alds-final.json'), 'utf8'));
const G = FIX.dates[0].games[0];               // CWS 3 @ CLE 0, ALDS Game 1, final
const START = Date.parse(G.gameDate) / 1000;    // 12:00 PM CDT

// The recorded game, edited into other situations.
function game(edit) {
  const g = structuredClone(G);
  edit(g);
  return g;
}
const schedule = (...games) => ({ ...FIX, dates: [{ ...FIX.dates[0], games }] });
const pre = (g) => {
  g.status = { abstractGameState: 'Preview', codedGameState: 'S', detailedState: 'Scheduled', statusCode: 'S' };
  delete g.teams.away.score; delete g.teams.home.score;
  g.teams.away.leagueRecord = { wins: 0, losses: 0 }; g.teams.home.leagueRecord = { wins: 0, losses: 0 };
  delete g.linescore;
};
const live = (ls) => (g) => {
  g.status = { abstractGameState: 'Live', codedGameState: 'I', detailedState: 'In Progress', statusCode: 'I' };
  g.teams.away.score = 2; g.teams.home.score = 1;
  Object.assign(g.linescore, ls);
};
const regularSeason = (awayId, homeId) => (g) => {
  g.gameType = 'R';
  g.teams.away.team.id = awayId; g.teams.home.team.id = homeId;
};

test('a final: abbreviations, runs, and records (postseason record in the postseason)', () => {
  const [g] = shown(FIX, START + 3 * 3600);
  assert.deepEqual(g, {
    id: 849829, st: 'final', start: START,
    away: { ab: 'CWS', c: '#a0a3a8', r: 3, w: 1, l: 0 },
    home: { ab: 'CLE', c: '#e50022', r: 0, w: 0, l: 1 },
  });
});

test('finals hold 15 min after the server first sees them', () => {
  const finals = new Map();
  const seen = START + 3 * 3600;
  assert.equal(shown(FIX, seen, finals).length, 1);
  assert.equal(shown(FIX, seen + FINAL_S - 1, finals).length, 1);
  assert.equal(shown(FIX, seen + FINAL_S, finals).length, 0);
});

test('a final first seen long after first pitch (server restart the next morning) is not shown', () => {
  assert.equal(shown(FIX, START + 7 * 3600).length, 0);
});

test('pregame shows from 30 min before first pitch, with 0-0 and the records', () => {
  const s = schedule(game(pre));
  assert.equal(shown(s, START - PRE_S - 1).length, 0);
  const [g] = shown(s, START - PRE_S);
  assert.equal(g.st, 'pre');
  assert.deepEqual(g.away, { ab: 'CWS', c: '#a0a3a8', r: 0, w: 0, l: 0 });
  // A delayed start stays in pregame.
  assert.equal(shown(s, START + 1800)[0].st, 'pre');
});

test('live: inning, half, count, outs, runners', () => {
  const s = schedule(game(live({
    currentInning: 7, inningState: 'Top', inningHalf: 'Top', balls: 2, strikes: 1, outs: 2,
    offense: { first: { id: 1 }, third: { id: 2 } },
  })));
  const [g] = shown(s, START + 7200);
  assert.deepEqual(
    { st: g.st, inn: g.inn, half: g.half, b: g.b, s: g.s, o: g.o, on: g.on, r: [g.away.r, g.home.r] },
    { st: 'live', inn: 7, half: 'T', b: 2, s: 1, o: 2, on: [1, 0, 1], r: [2, 1] },
  );
});

test('breaks: Middle and End come through as M and E for the same inning, empty', () => {
  const mid = shown(schedule(game(live({ currentInning: 4, inningState: 'Middle', balls: 0, strikes: 3, outs: 3, offense: { first: { id: 1 } } }))), START + 7200)[0];
  assert.deepEqual([mid.inn, mid.half, mid.o, mid.b, mid.s, mid.on], [4, 'M', 0, 0, 0, [0, 0, 0]]);
  const end = shown(schedule(game(live({ currentInning: 5, inningState: 'End', outs: 3 }))), START + 7200)[0];
  assert.deepEqual([end.inn, end.half], [5, 'E']);
});

test('which games: Cubs and White Sox any time, other teams only in the postseason', () => {
  const t = START - 600;
  const cubsRegular = game((g) => { pre(g); regularSeason(112, 138)(g); g.gamePk = 1; });
  const otherRegular = game((g) => { pre(g); regularSeason(158, 138)(g); g.gamePk = 2; });
  const otherPost = game((g) => { pre(g); g.gamePk = 3; });
  const soxRegular = game((g) => { pre(g); regularSeason(116, 145)(g); g.gamePk = 4; });
  assert.deepEqual(shown(schedule(otherPost, otherRegular, cubsRegular, soxRegular), t).map((g) => g.id).sort(), [1, 3, 4]);
});

test('postponed games are skipped; games sort by first pitch', () => {
  const ppd = game((g) => { pre(g); g.status.detailedState = 'Postponed'; });
  assert.equal(shown(schedule(ppd), START - 600).length, 0);
  const late = game((g) => { pre(g); g.gamePk = 9; g.gameDate = '2026-10-03T21:00:00Z'; });
  const early = game((g) => { pre(g); g.gamePk = 8; });
  assert.deepEqual(shown(schedule(late, early), START - 600).map((g) => g.id), [8]);
  assert.deepEqual(shown(schedule(late, early), START + 4 * 3600 - 600).map((g) => g.id), [8, 9]);
});

test('poll fast while a game is live or about to start, slow otherwise', () => {
  assert.equal(nextDelay(FIX, START + 3 * 3600), SLOW_S);
  assert.equal(nextDelay(schedule(game(live({}))), START + 3600), FAST_S);
  assert.equal(nextDelay(schedule(game(pre)), START - PRE_S - 60), SLOW_S);
  assert.equal(nextDelay(schedule(game(pre)), START - PRE_S + 60), FAST_S);
});

test('schedule URL covers yesterday and today in Chicago, with the linescore', () => {
  const u = new URL(url(Date.parse('2026-10-04T00:30:00-05:00') / 1000));
  assert.equal(u.searchParams.get('startDate'), '2026-10-03');
  assert.equal(u.searchParams.get('endDate'), '2026-10-04');
  assert.equal(u.searchParams.get('hydrate'), 'linescore');
});

test('team map: all 30 teams, unique abbreviations, hex colors', () => {
  const { TEAMS } = require('./teams');
  const rows = Object.values(TEAMS);
  assert.equal(rows.length, 30);
  assert.equal(new Set(rows.map((r) => r[0])).size, 30);
  for (const [, c] of rows) assert.match(c, /^#[0-9a-f]{6}$/);
});

test('score changes between polls are stamped on the live game, only for the team that scored', () => {
  const t = START + 7200;
  const s1 = schedule(game(live({ currentInning: 3 })));          // away 2, home 1
  const s2 = schedule(game((g) => { live({ currentInning: 3 })(g); g.teams.home.score = 2; }));
  const seen = new Map(), changes = new Map();
  trackScores(s1, t, seen, changes);                               // first sight: no flash
  assert.equal(shown(s1, t, new Map(), changes)[0].home.at, undefined);
  trackScores(s2, t + 15, seen, changes);
  const [g] = shown(s2, t + 20, new Map(), changes);
  assert.equal(g.home.at, t + 15);
  assert.equal(g.away.at, undefined);
  trackScores(s2, t + 30, seen, changes);                          // unchanged: stamp stays
  assert.equal(shown(s2, t + 31, new Map(), changes)[0].home.at, t + 15);
});

test('score change stamps are whole seconds (CircuitPython floats would round them by minutes)', () => {
  const t = START + 7200;
  const s1 = schedule(game(live({ currentInning: 3 })));
  const s2 = schedule(game((g) => { live({ currentInning: 3 })(g); g.teams.home.score = 2; }));
  const seen = new Map(), changes = new Map();
  trackScores(s1, t + 0.25, seen, changes);
  trackScores(s2, t + 15.75, seen, changes);
  assert.equal(shown(s2, t + 20, new Map(), changes)[0].home.at, t + 15);
});

test('forced view: today\'s games all day from midnight; finals until 3 AM the next morning', () => {
  const { dayStart } = require('./mlb');
  const midnight = dayStart(START);                                   // 2026-10-03 00:00 CDT
  assert.equal(new Date(midnight * 1000).toISOString(), '2026-10-03T05:00:00.000Z');
  const s = schedule(game(pre));
  assert.equal(shown(s, midnight - 60, new Map(), new Map(), 'forced').length, 0);   // still yesterday
  assert.equal(shown(s, midnight + 60, new Map(), new Map(), 'forced')[0].st, 'pre');
  assert.equal(shown(s, midnight + 60).length, 0);                                    // auto: not yet
  // Final (12:00 PM game): through the evening and until 3 AM, not after.
  const f = (t) => shown(FIX, t, new Map(), new Map(), 'forced').length;
  assert.equal(f(START + 3 * 3600), 1);
  assert.equal(f(midnight + 86400 - 60), 1);                          // 11:59 PM
  assert.equal(f(midnight + 86400 + 3 * 3600 - 60), 1);               // 2:59 AM
  assert.equal(f(midnight + 86400 + 3 * 3600), 0);                    // 3:00 AM
  // Auto keeps its 15-minute hold; forced ignores the stale-final rule.
  assert.equal(shown(FIX, START + 7 * 3600).length, 0);
  assert.equal(f(START + 7 * 3600), 1);
});

test('per board: teams, pregame and final windows', () => {
  const t = START - 600;
  const cubs = game((g) => { pre(g); regularSeason(112, 138)(g); g.gamePk = 1; });
  const sox = game((g) => { pre(g); regularSeason(116, 145)(g); g.gamePk = 4; });
  const post = game((g) => { pre(g); g.gamePk = 3; g.teams.away.team.id = 147; g.teams.home.team.id = 111; }); // NYY @ BOS, postseason
  const ids = (opts, now = t) => shown(schedule(cubs, sox, post), now, new Map(), new Map(), 'auto', opts).map((g) => g.id).sort();
  assert.deepEqual(ids({ teams: ['sox'] }), [4]);
  assert.deepEqual(ids({ teams: ['cubs', 'post'] }), [1, 3]);
  assert.deepEqual(ids({ teams: [] }), []);
  // Pregame window: 30 min by default, wider or zero per board.
  assert.deepEqual(ids({}, START - 45 * 60), []);
  assert.deepEqual(ids({ pre: 60 * 60 }, START - 45 * 60), [1, 3, 4]);
  assert.deepEqual(ids({ pre: 0 }, START - 60), []);
  // Final window: shown for `final` s after the server first sees it.
  const fin = game(() => {});
  const finals = new Map();
  assert.equal(shown(schedule(fin), START + 3 * 3600, finals, new Map(), 'auto', { final: 300 }).length, 1);
  assert.equal(shown(schedule(fin), START + 3 * 3600 + 299, finals, new Map(), 'auto', { final: 300 }).length, 1);
  assert.equal(shown(schedule(fin), START + 3 * 3600 + 300, finals, new Map(), 'auto', { final: 300 }).length, 0);
});

test('priority: favorite keeps only live Cubs/Sox games while one is on', () => {
  const g = (id, st, away, home) => ({ id, st, away: { ab: away }, home: { ab: home } });
  const games = [g(1, 'live', 'NYY', 'BOS'), g(2, 'live', 'CWS', 'CLE'), g(3, 'pre', 'CHC', 'STL')];
  assert.deepEqual(prioritize(games, 'favorite').map((x) => x.id), [2]);
  assert.deepEqual(prioritize(games, 'favorite', ['cubs']).map((x) => x.id), [1, 2, 3]); // no live Cubs game: unchanged
  assert.deepEqual(prioritize(games, 'live').map((x) => x.id), [1, 2, 3]);
  assert.deepEqual(prioritize(games, 'all').map((x) => x.id), [1, 2, 3]);
});

test('wide boards (line): live games and finals carry runs by inning, hits and errors; pregame and 64 boards do not', () => {
  const [g] = shown(FIX, START + 3 * 3600, new Map(), new Map(), 'forced', { line: true });
  assert.deepEqual(g.away.rs, [0, 0, 0, 2, 0, 0, 1, 0, 0]);
  assert.deepEqual([g.away.h, g.away.e, g.home.h, g.home.e], [6, 0, 3, 0]);
  assert.equal(g.home.rs.length, 9);
  assert.equal(shown(FIX, START + 3 * 3600, new Map(), new Map(), 'forced')[0].away.rs, undefined, 'not without line');
  // Live, top of the 3rd: halves not played yet are null.
  const lv = structuredClone(G);
  live({ currentInning: 3, inningState: 'Top', inningHalf: 'Top' })(lv);
  lv.linescore.innings = [
    { num: 1, away: { runs: 1, hits: 2, errors: 0 }, home: { runs: 0, hits: 0, errors: 1 } },
    { num: 2, away: { runs: 1, hits: 1, errors: 0 }, home: { runs: 1, hits: 1, errors: 0 } },
    { num: 3, away: { hits: 0, errors: 0 }, home: {} },
  ];
  const [l] = shown(schedule(lv), START + 3600, new Map(), new Map(), 'forced', { line: true });
  assert.deepEqual([l.away.rs, l.home.rs], [[1, 1, null], [0, 1, null]]);
  const p = structuredClone(G);
  pre(p);
  const [pg] = shown(schedule(p), START - 600, new Map(), new Map(), 'forced', { line: true });
  assert.equal(pg.away.rs, undefined);
});

test('a malformed schedule never throws from the poll timer (it would take the process down)', async () => {
  const bad = { dates: [{ games: [{}, { teams: {} }, null, { teams: { away: {} }, gameType: 'R' }] }] };
  assert.equal(nextDelay(bad, START), SLOW_S);
  const errors = [];
  const mlb = createMlb({ fetch: async () => bad, log: { error: (...a) => errors.push(a.join(' ')) } });
  const failed = [];
  const onRejection = (e) => failed.push(e);
  process.on('unhandledRejection', onRejection);
  try {
    mlb.start();
    // The fetch resolves at once: its refresh and schedule() are done (and
    // any rejection reported) before the next turn of the event loop.
    for (let i = 0; i < 2; i++) await new Promise((r) => setImmediate(r));
  } finally {
    mlb.stop();
    process.off('unhandledRejection', onRejection);
  }
  assert.deepEqual(failed, []);
  assert.deepEqual(mlb.get('forced'), []);
});
