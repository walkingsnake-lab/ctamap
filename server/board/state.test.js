'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore, ValidationError, MAX_BOARDS } = require('./state');

const quiet = { warn() {}, error() {} };
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'board-state-'));

test('a fresh store starts with the home board at Morse and writes the file', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  const home = store.get('home');
  assert.equal(home.v, 1);
  assert.deepEqual(home.station, { mapid: '40100', name: 'MORSE' });
  assert.equal(home.screen, 'transit');
  assert.deepEqual([home.cycle, home.hideLines, home.otherLines], [['transit', 'weather'], [], true]);
  assert.equal(home.bright, 'auto');
  assert.equal(home.brightMin, 40);
  assert.deepEqual([home.night, home.nightFrom, home.nightTo, home.nightScreen], [false, 1380, 360, 'off']);
  assert.ok(!('wxVisit' in home) && !('radarEvery' in home) && !('radarFor' in home), 'Rain nearby is gone');
  // Settings defaults reproduce the behavior before they were settings.
  assert.deepEqual([home.autoScreens, home.autoEvery, home.alertJump, home.bbTeams, home.bbPre, home.bbFinal, home.bbPriority, home.headerClock],
    [['transit'], 60, 'off', ['cubs', 'sox', 'post'], 30, 15, 'live', true]);
  assert.ok(!('lineNames' in home), 'line-colored names retired Dec 19, 2026');
  assert.ok(fs.existsSync(path.join(dir, 'board-state.json')));
});

test('an older state file: Rain nearby settings dropped, new settings get their defaults', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'board-state.json'), JSON.stringify({ boards: { home: { v: 3, station: { mapid: '40100', name: 'MORSE' }, rows: [], screen: 'auto', bright: 'auto', radarEvery: 6, radarFor: 90, wxVisit: 'rain', rainHold: { rain: true }, lineNames: 'line' } } }));
  const store = createStore({ dir, log: quiet });
  const b = store.get('home');
  for (const k of ['wxVisit', 'radarEvery', 'radarFor', 'rainHold', 'lineNames']) assert.ok(!(k in b), k);
  // Line-colored names (retired Dec 19, 2026) can't be set again.
  assert.throws(() => store.update('home', { lineNames: 'line' }), /unknown field/);
  assert.deepEqual([b.night, b.nightScreen], [false, 'off']);
  assert.deepEqual([b.autoScreens, b.bbTeams, b.headerClock, b.tickerHold], [['transit'], ['cubs', 'sox', 'post'], true, 8]);
});

test('an older state file: Auto becomes the chosen screen or the Cycle', () => {
  const dir = tmpDir();
  const old = (screen, autoScreens) => ({ v: 3, station: { mapid: '40100', name: 'MORSE' }, rows: [], screen, bright: 'auto', autoScreens });
  fs.writeFileSync(path.join(dir, 'board-state.json'), JSON.stringify({ boards: {
    one: old('auto', ['ticker']), both: old('auto', ['transit', 'ticker']), wx: old('weather', ['transit']),
  } }));
  const store = createStore({ dir, log: quiet });
  assert.deepEqual([store.get('one').screen, store.get('one').cycle], ['ticker', ['transit', 'weather']]);
  assert.deepEqual([store.get('both').screen, store.get('both').cycle], ['auto', ['transit', 'ticker']]);
  assert.deepEqual([store.get('wx').screen, store.get('wx').cycle], ['weather', ['transit', 'weather']]);
});

test('Cycle, lines and the transit screen: validation', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.update('home', { cycle: ['clock', 'transit', 'announce'], hideLines: ['PR', 'BR'], otherLines: false, transitScreen: 'ticker' });
  assert.deepEqual([b.cycle, b.hideLines, b.otherLines, b.transitScreen, b.screen], [['clock', 'transit', 'announce'], ['BR', 'PR'], false, 'ticker', 'transit']);
  for (const bad of [{ cycle: ['transit'] }, { cycle: ['a', 'b'] }, { cycle: ['transit', 'transit'] }, { cycle: Array(7).fill(0).map((_, i) => ['transit', 'ticker', 'weather', 'clock', 'announce', 'baseball', 'auto'][i]) },
    { hideLines: ['XX'] }, { hideLines: ['RD', 'RD'] }, { otherLines: 'no' }, { transitScreen: 'weather' }]) {
    assert.throws(() => store.update('home', bad), ValidationError, JSON.stringify(bad));
  }
});

test('settings validation: lists, choices, and ranges', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const ok = { autoScreens: ['ticker', 'transit'], autoEvery: 120, alertJump: 'all', bbTeams: [], bbPre: 120, bbFinal: 0, bbPriority: 'favorite', headerClock: false };
  const b = store.update('home', ok);
  assert.deepEqual(b.autoScreens, ['transit', 'ticker']); // stored in a fixed order
  assert.deepEqual(b.bbTeams, []);
  for (const bad of [{ autoScreens: [] }, { autoScreens: ['weather'] }, { autoScreens: ['transit', 'transit'] }, { autoEvery: 45 },
    { alertJump: 'watch' }, { bbTeams: ['mets'] }, { bbPre: 121 }, { bbFinal: -1 }, { bbPriority: 'first' }, { headerClock: 'no' }]) {
    assert.throws(() => store.update('home', bad), /must/, JSON.stringify(bad));
  }
  // Retired: the key layout and the old weather row's divider.
  for (const bad of [{ transitLayout: 'header' }, { wxDivider: true }, { timeSteps: true }]) assert.throws(() => store.update('home', bad), /unknown field/);
});

test('a saved filter with an old short name (54th, 63rd, Forest, Ashland, Cottage) loads with the new one', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'board-state.json'), JSON.stringify({ boards: { home: { v: 3, station: { mapid: '40380', name: 'CLARK/LAKE' }, rows: ['PK:54th', 'BL:Forest', 'GR:63rd', 'GR:Ashland', 'GR:Cottage'], timeSteps: true, showHeader: true, showWeather: true, screen: 'auto', bright: 'auto' } } }));
  const home = createStore({ dir, log: quiet }).get('home');
  // 63rd and Ashland were both Ashland/63rd: one row.
  assert.deepEqual(home.rows, ['PK:54/Crmk', 'BL:Forest Pk', 'GR:Ashl/63', 'GR:Cg Grove']);
  // The dim-later-times setting is gone (Dec 17, 2026).
  assert.ok(!('timeSteps' in home));
});

test('a saved filter with Cumberland (Dec 19, 2026: Cumberld) loads with the new name, from a file or a post', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'board-state.json'), JSON.stringify({ boards: { home: { v: 3, station: { mapid: '41280', name: 'JEFF PK' }, rows: ["BL:O'Hare", 'BL:Forest Pk', 'BL:Cumberland'], screen: 'transit', bright: 'auto' } } }));
  const store = createStore({ dir, log: quiet });
  assert.deepEqual(store.get('home').rows, ["BL:O'Hare", 'BL:Forest Pk', 'BL:Cumberld']);
  // An open control page still posting the old key.
  assert.deepEqual(store.update('home', { rows: ['BL:Cumberland', "BL:O'Hare"] }).rows, ['BL:Cumberld', "BL:O'Hare"]);
});

test('state survives a restart (new store on the same dir)', () => {
  const dir = tmpDir();
  createStore({ dir, log: quiet }).update('home', { showWeather: false });
  const again = createStore({ dir, log: quiet });
  assert.equal(again.get('home').showWeather, false);
  assert.equal(again.get('home').v, 2);
});

test('updates bump v and picking a station fills in its short name', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.update('home', { station: { mapid: '40850' } });
  assert.equal(b.v, 2);
  assert.deepEqual(b.station, { mapid: '40850', name: 'HW LIBRARY' });
  const c = store.update('home', { station: { mapid: '40100', name: 'home' } });
  assert.equal(c.station.name, 'HOME');
  assert.equal(c.v, 3);
});

test('invalid updates are rejected and change nothing', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const bad = [
    { station: { mapid: '99999' } },
    { station: { mapid: '40100', name: 'HAROLD WASHINGTON LIBRARY' } },
    { rows: ['XX:Howard'] },
    { rows: 'RD:Howard' },
    { screen: 'buses' },
    { bright: 101 },
    { brightMin: 0 },
    { brightMin: 101 },
    { brightMin: 'dim' },
    { brightMax: 80 },
    { showHeader: 'yes' },
    { v: 99 },
  ];
  for (const patch of bad) {
    assert.throws(() => store.update('home', patch), ValidationError, JSON.stringify(patch));
  }
  assert.equal(store.get('home').v, 1);
});

test('rows accept an ordered destination list', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.update('home', { rows: ['RD:Howard', 'RD:95th'] });
  assert.deepEqual(b.rows, ['RD:Howard', 'RD:95th']);
});

test('boot keeps brightness (Off too), the chosen screen and config', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  store.update('home', { screen: 'ticker', bright: 'off', showHeader: false });
  const b = store.boot('home');
  assert.equal(b.screen, 'ticker');
  assert.equal(b.bright, 'off');
  assert.equal(b.showHeader, false);
  assert.equal(b.v, 3);
  assert.equal(store.boot('nope'), null);
});

test('a corrupt state file is moved aside and defaults are used', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'board-state.json'), '{not json');
  const store = createStore({ dir, log: quiet });
  assert.equal(store.get('home').v, 1);
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('board-state.json.corrupt-')));
});

test('a saved radar screen loads as weather (renamed)', () => {
  const dir = tmpDir();
  createStore({ dir, log: quiet }).update('home', { screen: 'weather' });
  const file = path.join(dir, 'board-state.json');
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  saved.boards.home.screen = 'radar';
  fs.writeFileSync(file, JSON.stringify(saved));
  assert.equal(createStore({ dir, log: quiet }).get('home').screen, 'weather');
  assert.throws(() => createStore({ dir, log: quiet }).update('home', { screen: 'radar' }), /screen must be/);
});

test('retired animated-icon settings are dropped from a saved state', () => {
  const dir = tmpDir();
  createStore({ dir, log: quiet }).update('home', { screen: 'weather' });
  const file = path.join(dir, 'board-state.json');
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(saved.boards.home, { iconsNow: 'animated', icons5day: 'static', iconsHourly: 'animated', iconsRadar: 'animated', wxRain: 'both', wxRainEvery: 30, wxRainLoops: 3, transitLayout: 'key', wxDivider: true });
  fs.writeFileSync(file, JSON.stringify(saved));
  const home = createStore({ dir, log: quiet }).get('home');
  for (const key of ['iconsNow', 'icons5day', 'iconsHourly', 'iconsRadar', 'wxRain', 'wxRainEvery', 'wxRainLoops', 'transitLayout', 'wxDivider']) assert.equal(Object.hasOwn(home, key), false);
});

test('writes are atomic: no temp file left behind', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  store.update('home', { screen: 'weather' });
  assert.deepEqual(fs.readdirSync(dir), ['board-state.json']);
});

test('new boards are created on first update; bad ids are rejected', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.update('office', { station: { mapid: '40460' } });
  assert.equal(b.station.name, 'MERCH MART');
  assert.equal(b.v, 2);
  assert.throws(() => store.update('Bad Id', {}), ValidationError);
});

test('radarTime defaults to true and must be a boolean', () => {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')), log: quiet });
  assert.equal(store.get('home').radarTime, true);
  store.update('home', { radarTime: false });
  assert.equal(store.get('home').radarTime, false);
  assert.throws(() => store.update('home', { radarTime: 'no' }), /radarTime must be true or false/);
});

test('radarClock and radarCond: defaults frame time, no conditions; validated', () => {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')), log: quiet });
  assert.equal(store.get('home').radarClock, 'frame');
  assert.equal(store.get('home').radarCond, false);
  store.update('home', { radarClock: 'now', radarCond: true });
  assert.equal(store.get('home').radarClock, 'now');
  assert.equal(store.get('home').radarCond, true);
  assert.throws(() => store.update('home', { radarClock: 'live' }), /radarClock must be one of frame, now, age, none/);
  assert.throws(() => store.update('home', { radarCond: 1 }), /radarCond must be true or false/);
});

test('radarLake: default fill; outline allowed; validated', () => {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')), log: quiet });
  assert.equal(store.get('home').radarLake, 'fill');
  store.update('home', { radarLake: 'outline' });
  assert.equal(store.get('home').radarLake, 'outline');
  assert.throws(() => store.update('home', { radarLake: 'solid' }), /radarLake must be one of fill, outline/);
});

test('wxView: default conditions, 5day allowed; validated', () => {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')), log: quiet });
  assert.equal(store.get('home').wxView, 'now');
  store.update('home', { wxView: '5day' });
  assert.equal(store.get('home').wxView, '5day');
  store.update('home', { wxView: 'hourly' });
  assert.equal(store.get('home').wxView, 'hourly');
  assert.throws(() => store.update('home', { wxView: 'week' }), /wxView must be one of now, 5day, hourly/);
  assert.equal(store.get('home').wxTop, true);
  store.update('home', { wxTop: false });
  assert.equal(store.get('home').wxTop, false);
  assert.throws(() => store.update('home', { wxTop: 'no' }), /wxTop/);
  // The rain bars were cut (Nov 2026): their settings are gone.
  assert.equal(Object.hasOwn(store.get('home'), 'wxRain'), false);
  assert.throws(() => store.update('home', { wxRain: 'bars' }), /unknown field: wxRain/);
});

test('radarBright: default 100, 20-150', () => {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')), log: quiet });
  assert.equal(store.get('home').radarBright, 100);
  store.update('home', { radarBright: 60 });
  assert.equal(store.get('home').radarBright, 60);
  for (const bad of [10, 151, 60.5, '60']) assert.throws(() => store.update('home', { radarBright: bad }), /radarBright must be 20-150/);
});

test('speed settings and ticker fill: defaults, allowed values only', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.get('home');
  assert.deepEqual([b.tickerHold, b.tickerSlide, b.radarFrame, b.radarHold, b.gameEvery, b.tickerFill], [8, 1200, 500, 4, 60, 55]);
  const c = store.update('home', { tickerHold: 12, tickerSlide: 1600, radarFrame: 300, radarHold: 8, gameEvery: 30, tickerFill: 40 });
  assert.deepEqual([c.tickerHold, c.tickerSlide, c.radarFrame, c.radarHold, c.gameEvery, c.tickerFill], [12, 1600, 300, 8, 30, 40]);
  for (const patch of [{ tickerHold: 7 }, { tickerSlide: 100 }, { radarFrame: 50 }, { radarHold: 60 }, { gameEvery: 1 }, { tickerFill: 90 }, { tickerFill: 20 }, { tickerHold: '8' }]) {
    assert.throws(() => store.update('home', patch), ValidationError, JSON.stringify(patch));
  }
});

test('board ids never reach Object.prototype', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    assert.equal(store.get(id), null, id);
    assert.equal(store.boot(id), null, id);
  }
  assert.equal(store.update('constructor', { showWeather: false }).showWeather, false);
  assert.equal(store.get('constructor').v, 2);
  assert.equal(({}).bright, undefined);
  assert.equal(Object.showWeather, undefined);
});

test('tempUnit: default F, C allowed; validated', () => {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')), log: quiet });
  assert.equal(store.get('home').tempUnit, 'F');
  store.update('home', { tempUnit: 'C' });
  assert.equal(store.get('home').tempUnit, 'C');
  assert.throws(() => store.update('home', { tempUnit: 'K' }), /tempUnit must be one of F, C/);
});

test('knob: the ring opens categories; TRANSIT opens the transit screen last chosen, CYCLE the auto screen', () => {
  const { knobOf, KNOB_RING } = require('./state');
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.deepEqual(KNOB_RING, ['transit', 'weather', 'cycle']);
  assert.deepEqual(knobOf(store.get('home')), { ring: KNOB_RING, at: 0 });
  const v = store.get('home').v;
  assert.equal(store.select('home', 'weather').screen, 'weather');
  assert.equal(store.get('home').v, v + 1);
  assert.equal(knobOf(store.get('home')).at, 1);
  assert.equal(store.select('home', 'transit').screen, 'transit');
  // The ticker is a transit view: chosen on the phone, TRANSIT reopens it.
  store.update('home', { screen: 'ticker' });
  assert.equal(knobOf(store.get('home')).at, 0);
  store.select('home', 'weather');
  assert.equal(store.select('home', 'transit').screen, 'ticker');
  store.update('home', { screen: 'transit' });
  assert.equal(store.select('home', 'cycle').screen, 'auto');
  assert.equal(store.select('home', 'transit').screen, 'transit');
  // Sports is chosen on the phone only; the knob then opens on TRANSIT.
  assert.throws(() => store.select('home', 'sports'), ValidationError);
  store.update('home', { screen: 'baseball' });
  assert.equal(knobOf(store.get('home')).at, 0);
  assert.throws(() => store.select('home', 'baseball'), ValidationError);
  // The phone's Transit page sets which one TRANSIT means without switching.
  store.update('home', { screen: 'weather', transitScreen: 'ticker' });
  assert.equal(store.select('home', 'transit').screen, 'ticker');
  assert.equal(store.select('nope', 'cycle'), null);
});

test('knob: peek boards get each category\'s variants and the one it opens on; select can set the variant', () => {
  const { knobOf } = require('./state');
  const store = createStore({ dir: tmpDir(), log: quiet });
  const faces = ['skyline', 'seventies', 'analog'];
  store.update('home', { screen: 'ticker', wxView: 'hourly', clockFace: 'analog' });
  assert.deepEqual(knobOf(store.get('home'), { clock: true, announce: true, peek: true, faces }), {
    ring: ['transit', 'weather', 'clock', 'announce', 'cycle'], at: 0,
    vars: [['transit', 'ticker'], ['now', '5day', 'hourly', 'radar'], faces, [], []], sel: [1, 2, 2, 0, 0],
  });
  // A face the board can't draw opens on the first.
  store.update('home', { clockFace: 'gradient' });
  assert.equal(knobOf(store.get('home'), { clock: true, peek: true, faces }).sel[2], 0);
  // The variant comes with the category.
  assert.equal(store.select('home', 'transit', 'transit').screen, 'transit');
  assert.equal(store.get('home').transitScreen, 'transit');
  let b = store.select('home', 'weather', '5day');
  assert.deepEqual([b.screen, b.wxView], ['weather', '5day']);
  b = store.select('home', 'clock', 'daynight');
  assert.deepEqual([b.screen, b.clockFace], ['clock', 'daynight']);
  assert.throws(() => store.select('home', 'clock', 'nixie'), /v must be one of/);
  assert.throws(() => store.select('home', 'weather', 'ticker'), ValidationError);
  assert.throws(() => store.select('home', 'cycle', 'auto'), /cycle has no variants/);
});

test('boards: create copies or defaults, register copies home, remove keeps one', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  store.update('home', { station: { mapid: '40380' }, bright: 30, label: '  Kitchen ' });
  assert.equal(store.get('home').label, 'Kitchen');
  const copy = store.create('desk', { from: 'home', label: 'Desk' });
  assert.deepEqual([copy.station.mapid, copy.bright, copy.v, copy.label], ['40380', 'auto', 1, 'Desk']);
  // A copy, not a shared object.
  store.update('desk', { rows: ['BL:Forest'] });
  assert.deepEqual(store.get('home').rows, []);
  assert.equal(store.create('bare').station.mapid, '40100');
  assert.throws(() => store.create('desk'), ValidationError);
  assert.throws(() => store.create('Nope!'), ValidationError);
  assert.throws(() => store.create('z', { from: 'missing' }), ValidationError);
  // register: existing boards come back as is; new ones copy home.
  assert.equal(store.register('desk'), store.get('desk'));
  assert.equal(store.register('office').station.mapid, '40380');
  assert.equal(store.register('Bad_ID'), null);
  // register fresh (a board set up for someone else): the defaults.
  const fresh = store.register('gift', { fresh: true });
  assert.equal(fresh.station.mapid, '40100');
  assert.deepEqual(fresh.rows, []);
  store.remove('gift');
  // Limit (64 by default; BOARD_MAX changes it).
  if (!process.env.BOARD_MAX) assert.equal(MAX_BOARDS, 64);
  const small = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'board-max-')), log: quiet, maxBoards: 3 });
  small.create('b1'); small.create('b2');
  assert.equal(small.register('one-more'), null);
  assert.throws(() => small.create('one-more'), /at most 3/);
  // Remove; survives a restart.
  assert.equal(store.remove('bare'), true);
  assert.equal(store.remove('bare'), false);
  const again = createStore({ dir, log: quiet });
  assert.equal(again.get('bare'), null);
  assert.equal(again.get('desk').label, 'Desk');
  for (const id of again.ids().filter((i) => i !== 'home')) again.remove(id);
  assert.throws(() => again.remove('home'), /only board/);
});

test('width: setCols keeps 128 as cols (v stays), and copies, resets and new boards keep their own', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  const v = store.get('home').v;
  store.setCols('home', 128);
  assert.equal(store.get('home').cols, 128);
  assert.equal(store.get('home').v, v);
  assert.equal(createStore({ dir, log: quiet }).get('home').cols, 128, 'saved');
  // A new board, copied from a wide one, reports its own width.
  assert.equal('cols' in store.create('desk', { from: 'home' }), false);
  assert.equal('cols' in store.register('office'), false);
  // Copying settings onto a board keeps its panels, both ways.
  store.copy('desk', 'home');
  assert.equal('cols' in store.get('desk'), false);
  store.setCols('desk', 128);
  store.setCols('home', 64);
  store.copy('desk', 'home');
  assert.equal(store.get('desk').cols, 128);
  // A new owner: the same panels.
  store.reset('desk');
  assert.equal(store.get('desk').cols, 128);
  // Anything but 128 is one panel; unknown boards get null.
  store.setCols('desk', 96);
  assert.equal('cols' in store.get('desk'), false);
  assert.equal(store.setCols('nope', 128), null);
});

test('wideLayout: the split by default, rows allowed; validated', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.equal(store.get('home').wideLayout, 'split');
  assert.equal(store.update('home', { wideLayout: 'rows' }).wideLayout, 'rows');
  assert.throws(() => store.update('home', { wideLayout: 'columns' }), ValidationError);
});

test('an older board without a label loads with an empty one', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'board-state.json'), JSON.stringify({ boards: { home: { v: 3, station: { mapid: '40100', name: 'MORSE' }, rows: [], screen: 'auto', bright: 'auto' } } }));
  assert.equal(createStore({ dir, log: quiet }).get('home').label, '');
});

test('clock screen and its face are settings; the knob ring adds CLOCK when the board can draw it', () => {
  const { knobOf, KNOB_RING, CLOCK_FACES, WIDE_FACES, ANALOG_ACCENTS, DIGIT_COLORS, DIGIT_SHADOWS, validatePatch } = require('./state');
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.equal(store.get('home').clockFace, 'skyline');
  assert.deepEqual(CLOCK_FACES, ['skyline', 'seventies', 'analog', 'daynight', 'gradient', 'digits', 'daydate', 'words']);
  assert.deepEqual(WIDE_FACES, ['words']);
  assert.equal(validatePatch({ analogAccent: 'mint' }).analogAccent, 'mint');
  assert.throws(() => validatePatch({ analogAccent: 'teal' }), ValidationError);
  assert.equal(Object.keys(ANALOG_ACCENTS).length, 8);
  assert.equal(store.get('home').digitColor, 'white');
  assert.equal(validatePatch({ digitColor: 'cyan' }).digitColor, 'cyan');
  assert.equal(validatePatch({ digitColor: 'white' }).digitColor, 'white');
  assert.throws(() => validatePatch({ digitColor: '#ff0000' }), ValidationError);
  // The digit shadow: on by default, a boolean; every digit color has a partner that differs from it.
  assert.equal(store.get('home').digitShadow, true);
  assert.equal(validatePatch({ digitShadow: false }).digitShadow, false);
  assert.throws(() => validatePatch({ digitShadow: 'amber' }), ValidationError);
  assert.deepEqual(Object.keys(DIGIT_SHADOWS), Object.keys(DIGIT_COLORS));
  for (const k of Object.keys(DIGIT_COLORS)) { assert.match(DIGIT_SHADOWS[k], /^#[0-9a-f]{6}$/); assert.notEqual(DIGIT_SHADOWS[k], DIGIT_COLORS[k]); }
  store.update('home', { clockFace: 'seventies' });
  assert.equal(store.get('home').clockFace, 'seventies');
  store.update('home', { clockFace: 'skyline' });
  assert.equal(store.get('home').gradInvert, false);
  store.update('home', { gradInvert: true });
  assert.equal(store.get('home').gradInvert, true);
  assert.throws(() => store.update('home', { gradInvert: 'yes' }), ValidationError);
  assert.equal(store.get('home').colonBlink, true);
  store.update('home', { colonBlink: false });
  assert.equal(store.get('home').colonBlink, false);
  assert.throws(() => store.update('home', { colonBlink: 'off' }), ValidationError);
  assert.equal(store.get('home').clockRoll, true);
  store.update('home', { clockRoll: false });
  assert.equal(store.get('home').clockRoll, false);
  assert.throws(() => store.update('home', { clockRoll: 'off' }), ValidationError);
  store.update('home', { screen: 'clock' });
  assert.equal(store.get('home').screen, 'clock');
  assert.throws(() => store.update('home', { clockFace: 'nixie' }), ValidationError);
  assert.deepEqual(knobOf(store.get('home')), { ring: KNOB_RING, at: 0 }, 'without CLOCK the ring falls back to TRANSIT');
  assert.deepEqual(knobOf(store.get('home'), { clock: true }), { ring: ['transit', 'weather', 'clock', 'cycle'], at: 2 });
  store.select('home', 'weather');
  store.select('home', 'clock');
  assert.equal(store.get('home').screen, 'clock');
});

test('cloud drift setting: slow by default, off/slow/normal', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.equal(store.get('home').cloudDrift, 'slow');
  store.update('home', { cloudDrift: 'off' });
  assert.equal(store.get('home').cloudDrift, 'off');
  assert.throws(() => store.update('home', { cloudDrift: 'fast' }), ValidationError);
});

test('skyline motion and temperature settings: defaults and allowed values', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.get('home');
  assert.deepEqual([b.wheelSpeed, b.rippleSpeed, b.twinkle, b.rainSpeed, b.showTemp], ['normal', 'normal', true, 'normal', true]);
  store.update('home', { wheelSpeed: 'off', rippleSpeed: 'fast', twinkle: false, rainSpeed: 'slow', showTemp: false });
  const c = store.get('home');
  assert.deepEqual([c.wheelSpeed, c.rippleSpeed, c.twinkle, c.rainSpeed, c.showTemp], ['off', 'fast', false, 'slow', false]);
  assert.throws(() => store.update('home', { rainSpeed: 'off' }), ValidationError, 'rain always falls');
  assert.throws(() => store.update('home', { wheelSpeed: 'spin' }), ValidationError);
  assert.throws(() => store.update('home', { twinkle: 1 }), ValidationError);
  assert.throws(() => store.update('home', { showTemp: 'yes' }), ValidationError);
});

test('boats setting: on by default, a boolean', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.equal(store.get('home').boats, true);
  store.update('home', { boats: false });
  assert.equal(store.get('home').boats, false);
  assert.throws(() => store.update('home', { boats: 'no' }), ValidationError);
});

test('announce: msg is {text, style}, cleaned, fitting its style; a new one gets a new id; null clears it', () => {
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.equal(store.get('home').msg, null);
  assert.deepEqual(store.get('home').msgPresets, []);
  const b = store.update('home', { msg: { text: ' Dinner  at 7 \u{1F37D}', style: 'note' }, screen: 'announce' });
  assert.deepEqual(b.msg, { text: 'Dinner at 7', style: 'note', id: b.v });
  assert.equal(b.screen, 'announce');
  const id = b.msg.id;
  assert.ok(store.update('home', { msg: { text: 'Back by 6', style: 'type' } }).msg.id > id);
  assert.equal(store.update('home', { msg: null }).msg, null);
  for (const bad of [
    { msg: 'hi' }, { msg: { text: 'hi', style: 'marquee' } }, { msg: { text: '\u{1F382}', style: 'note' } },
    { msg: { text: 'Dinner at 7', style: 'flap' } }, { msg: { text: 'Hooray for everyone', style: 'big' } }, { msg: { text: 'x'.repeat(161), style: 'note' } }, { msg: { text: 5, style: 'note' } },
  ]) assert.throws(() => store.update('home', bad), ValidationError, JSON.stringify(bad));
});

test('announce: presets are up to 8 messages that each fit', () => {
  const { MAX_PRESETS } = require('./state');
  const store = createStore({ dir: tmpDir(), log: quiet });
  const b = store.update('home', { msgPresets: [{ text: 'Yay!', style: 'big' }, { text: 'Dinner\nat 7', style: 'type' }, { text: 'One\ntwo\nthree\nfour\nfive', style: 'roll' }] });
  assert.deepEqual(b.msgPresets.map((m) => m.style), ['big', 'type', 'roll']);
  assert.throws(() => store.update('home', { msgPresets: Array(MAX_PRESETS + 1).fill({ text: 'Hi', style: 'note' }) }), ValidationError);
  assert.throws(() => store.update('home', { msgPresets: [{ text: 'Hooray!!', style: 'big' }] }), ValidationError);
  assert.throws(() => store.update('home', { msgPresets: {} }), ValidationError);
});

test('announce: the knob ring gets ANNOUNCE for boards that draw it, and selecting it shows the screen', () => {
  const { knobOf } = require('./state');
  const store = createStore({ dir: tmpDir(), log: quiet });
  assert.deepEqual(knobOf(store.get('home'), { clock: true, announce: true }).ring, ['transit', 'weather', 'clock', 'announce', 'cycle']);
  assert.equal(store.select('home', 'announce').screen, 'announce');
  assert.deepEqual(knobOf(store.get('home'), { clock: true, announce: true }).at, 3);
  assert.deepEqual(knobOf(store.get('home')), { ring: ['transit', 'weather', 'cycle'], at: 0 }, 'not on the ring: TRANSIT');
  assert.throws(() => store.select('home', 'sports'), ValidationError);
});

test('announce: split-flap messages and presets saved before it was removed load as notes', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  const raw = JSON.parse(fs.readFileSync(store.file, 'utf8'));
  raw.boards.home.msg = { text: 'Go Cubs', style: 'flap', id: 3 };
  raw.boards.home.msgPresets = [{ text: 'Dinner\nat 7', style: 'flap' }, { text: 'Yay!', style: 'big' }];
  fs.writeFileSync(store.file, JSON.stringify(raw));
  const again = createStore({ dir, log: quiet });
  assert.deepEqual(again.get('home').msg, { text: 'Go Cubs', style: 'note', id: 3 });
  assert.deepEqual(again.get('home').msgPresets, [{ text: 'Dinner\nat 7', style: 'note' }, { text: 'Yay!', style: 'big' }]);
});

test('announce: boards saved before it get no message and no presets', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  const raw = JSON.parse(fs.readFileSync(store.file, 'utf8'));
  delete raw.boards.home.msg;
  delete raw.boards.home.msgPresets;
  fs.writeFileSync(store.file, JSON.stringify(raw));
  const again = createStore({ dir, log: quiet });
  assert.equal(again.get('home').msg, null);
  assert.deepEqual(again.get('home').msgPresets, []);
});

test('the control page\'s color swatches match DIGIT_COLORS (which includes every analog accent)', () => {
  const { DIGIT_COLORS, ANALOG_ACCENTS } = require('./state');
  const html = fs.readFileSync(path.join(__dirname, 'control.html'), 'utf8');
  const block = html.slice(html.indexOf('const SWATCH = {'), html.indexOf('};', html.indexOf('const SWATCH = {')));
  const page = Object.fromEntries([...block.matchAll(/(\w+): \['\w+', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(page, DIGIT_COLORS);
  for (const [k, v] of Object.entries(ANALOG_ACCENTS)) assert.equal(DIGIT_COLORS[k], v);
  assert.match(html, /id="analogAccent"[^>]*data-colors="amber coral pink violet blue cyan mint lime"/);
  assert.match(html, /id="digitColor"[^>]*data-colors="white amber coral pink violet blue cyan mint lime"/);
});

test('buses: the setting, the bus screen, and the knob\'s third transit variant', () => {
  const { TRANSIT_SCREENS, knobOf } = require('./state');
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'board-bus-')), log: { warn() {}, error() {} } });
  assert.deepEqual(store.get('home').buses, []);
  // The knob's order: 'L' BUS METRA TICKER (design spec §5, "On the knob").
  assert.deepEqual(TRANSIT_SCREENS, ['transit', 'bus', 'metra', 'ticker']);
  const bus = { rt: '22', dir: 'Southbound', stpid: '1836', stpnm: 'Clark & Morse' };
  let b = store.update('home', { buses: [{ ...bus, label: 'to work' }] });
  assert.deepEqual(b.buses, [{ ...bus, label: 'TO WORK' }]);
  assert.throws(() => store.update('home', { buses: [bus, bus] }), ValidationError);
  assert.throws(() => store.update('home', { buses: [{ rt: '22' }] }), ValidationError);
  // The bus screen is one of transit's, and the knob's TRANSIT opens it again.
  b = store.update('home', { screen: 'bus' });
  assert.deepEqual([b.screen, b.transitScreen], ['bus', 'bus']);
  store.update('home', { screen: 'weather' });
  assert.equal(store.select('home', 'transit').screen, 'bus');
  assert.equal(store.select('home', 'transit', 'ticker').screen, 'ticker');
  assert.equal(store.select('home', 'transit', 'bus').screen, 'bus');
  // The ring: buses only where the server says the board shows them.
  assert.deepEqual(knobOf(store.get('home'), { peek: true }).vars[0], ['transit', 'ticker']);
  const k = knobOf(store.get('home'), { peek: true, bus: true });
  assert.deepEqual([k.at, k.vars[0], k.sel[0]], [0, ['transit', 'bus', 'ticker'], 1]);
  // The last bus removed: back to the train rows.
  b = store.update('home', { buses: [] });
  assert.deepEqual([b.screen, b.transitScreen], ['transit', 'transit']);
});

test('metra: the setting, the metra screen, and its place among the transit variants', () => {
  const { knobOf } = require('./state');
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'board-metra-')), log: { warn() {}, error() {} } });
  assert.equal(store.get('home').metra, null);
  let b = store.update('home', { metra: { stop: 'ROGERPK' } });
  assert.deepEqual(b.metra, { stop: 'ROGERPK', dir: 'auto', to: null });
  b = store.update('home', { metra: { stop: 'OTC', dir: 'out', to: 'ROGERPK' } });
  assert.deepEqual(b.metra, { stop: 'OTC', dir: 'out', to: 'ROGERPK' });
  for (const bad of [{ stop: 'rogers park' }, { stop: 'X' }, { stop: 'OTC', dir: 'north' }, { stop: 'OTC', to: 'OTC' }, ['OTC'], 'OTC']) {
    assert.throws(() => store.update('home', { metra: bad }), ValidationError, JSON.stringify(bad));
  }
  b = store.update('home', { screen: 'metra' });
  assert.deepEqual([b.screen, b.transitScreen], ['metra', 'metra']);
  store.update('home', { screen: 'weather' });
  assert.equal(store.select('home', 'transit').screen, 'metra');
  // The ring: Metra only where the server says the board draws it, after
  // the buses and before the ticker.
  assert.deepEqual(knobOf(store.get('home'), { peek: true }).vars[0], ['transit', 'ticker']);
  const k = knobOf(store.get('home'), { peek: true, bus: true, metra: true });
  assert.deepEqual([k.vars[0], k.sel[0]], [['transit', 'bus', 'metra', 'ticker'], 2]);
  // Metra removed: back to the train rows.
  b = store.update('home', { metra: null });
  assert.deepEqual([b.metra, b.screen, b.transitScreen], [null, 'transit', 'transit']);
});

test('a control page left open across the rename still posts old row keys: they are saved under the new names', () => {
  const dir = tmpDir();
  const store = createStore({ dir, log: quiet });
  store.update('home', { rows: ['RD:Howard', 'GR:Ashland', 'GR:63rd', 'GR:Cottage'] });
  assert.deepEqual(store.get('home').rows, ['RD:Howard', 'GR:Ashl/63', 'GR:Cg Grove']);
});
