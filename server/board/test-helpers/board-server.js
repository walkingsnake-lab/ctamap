'use strict';
// The HTTP harness and fakes shared by the index*.test.js files (the board
// router, server/board/index.js): serve() routes /board/* the way server.js
// does. Not a test file itself.

const { after } = require('node:test');
const http = require('http');
const url = require('url');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { createBoard } = require('../index');
const { createStore } = require('../state');
const { createFirmware } = require('../firmware');

const quiet = { warn() {}, error() {} };

const fakeLogos = (have = {}) => ({
  get: (ab) => (have[ab] ? { id: `${ab}-1`, band: have[ab] } : null),
  bytes: (id) => (Object.keys(have).some((ab) => id === `${ab}-1`) ? Buffer.alloc(864, 7) : null),
  status: () => ({ teams: Object.keys(have).sort(), updated: null }),
  uploadSheet: () => { throw new Error('not a PNG'); },
  uploadOne: (ab) => { throw new Error(`unknown team: ${ab}`); },
});

const fakeMlb = (games = [], forcedGames = games) => ({ get: (mode) => (mode === 'forced' ? forcedGames : games), raw: () => null });

// The whole /board/update payload (the simulator's copy). The board's own
// endpoint sends only the shown screen's sections; see the sections test.
const FULL = '/board/secret123/api/update?b=home';

// Servers still open when a test fails never reach their close() call, and
// the open socket keeps `node --test` from exiting. Close them all at the end.
const openServers = new Set();

after(() => { for (const srv of openServers) { srv.closeAllConnections(); srv.close(); } });

// Spin up a server that routes /board/* the same way server.js does.
async function serve(opts = {}) {
  const store = createStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'board-http-')), log: quiet });
  const radar = opts.radar || fakeRadar();
  const board = createBoard({ store, token: 'tok', controlPath: 'secret123', log: quiet, weather: fakeWeather(null), nws: fakeWeather(null), nwsForecast: fakeWeather(null), mlb: fakeMlb(), logos: fakeLogos(), ...opts, radar });
  const server = http.createServer((req, res) => {
    const parsed = url.parse(req.url, true);
    if (parsed.pathname.startsWith('/board/')) return board.handle(req, res, parsed);
    res.writeHead(404); res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  openServers.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, init = {}) => {
    const r = await fetch(base + p, init);
    return { status: r.status, body: await r.json(), headers: r.headers };
  };
  return { req, store, radar, port: server.address().port, close: () => new Promise((r) => { openServers.delete(server); server.closeAllConnections(); server.close(r); }) };
}

const morseJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'tt-arrivals', 'morse-2026-10-03-2316.json'), 'utf8'));

function fakeRadar(state = { on: false, frames: [], ft: [], timeBox: [40, 0, 24, 32], split: true }, frames = {}) {
  const wants = [];
  return { wants, want: (mapid, lat, lon, opts = {}) => { wants.push(!!opts.wide); return opts.wide ? { ...state, wide: 1 } : state; }, frame: (mapid, id) => frames[`${mapid}/${id}`] || null };
}

function fakeWeather(data) {
  const asked = [];
  return { asked, get: async (lat, lon) => { asked.push([lat, lon]); return data; } };
}

function fakeTracker(data) {
  const asked = [], peeked = [];
  return { asked, peeked, get: async (mapid) => { asked.push(mapid); return data; }, peek: (mapid) => { peeked.push(mapid); return data; } };
}

const FW_KEY = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });

const fwSig = (buf) => crypto.sign('sha256', buf, FW_KEY.privateKey).toString('hex');

// A board server with a firmware store that trusts the test key.
const serveFw = (opts = {}) => serve({ firmware: createFirmware({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'board-fw-')), log: quiet, publicKey: FW_KEY.publicKey, stableWindow: () => true }), ...opts });

const signed = (buf) => ({ method: 'POST', body: buf, headers: { 'X-Firmware-Signature': fwSig(buf) } });

function fakeBuild(v, kind = 'generic') {
  const b = Buffer.alloc(4096, 0x11);
  b[0] = 0xe9;
  b.writeUInt16LE(9, 12); // ESP32-S3
  b.write(`CTABOARD-BUILD:${v}:${kind};`, 1000, 'latin1');
  return b;
}

async function fetchRaw(s, p, init = {}) {
  const r = await fetch(`http://127.0.0.1:${s.port}${p}`, init);
  return { status: r.status, headers: r.headers, bytes: new Uint8Array(await r.arrayBuffer()) };
}

const BUSES = [{ rt: '22', dir: 'Southbound', stpid: '1836', stpnm: 'Clark & Morse' }, { rt: '96', dir: 'Westbound', stpid: '14880', stpnm: 'Morse Red Line Station' }];

// A Bus Tracker with a 22 at Clark & Morse in 5 and 14 minutes, and nothing on the 96.
function fakeBus(now, { enabled = true, fetchedAt = now } = {}) {
  const asked = [];
  return {
    enabled, asked,
    get: async (stpids) => { asked.push(stpids); return { preds: [300, 840].map((d, i) => ({ ln: 'BUS', stpid: '1836', rt: '22', dir: 'Southbound', des: 'Harrison', rn: `${i}@1836`, t: now + d })), fetchedAt, gone: [] }; },
    routes: async () => [{ rt: '22', name: 'Clark' }],
    directions: async (rt) => (rt === '22' ? ['Northbound', 'Southbound'] : []),
    stops: async (rt, dir) => { if (dir === 'Sideways') throw new Error('No data found for parameter'); return [{ stpid: '1836', name: 'Clark & Morse' }]; },
  };
}

const trainsAt = (now) => fakeTracker({ arrivals: [{ ln: 'RD', dest: 'Howard', known: true, dir: 1, t: now + 240, s: 0, rn: '801' }, { ln: 'RD', dest: '95th', known: true, dir: 5, t: now + 400, s: 0, rn: '802' }], fetchedAt: now });

const post = (s, patch, id = 'home') => s.req(`/board/secret123/api/state?b=${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });

function fakeMetra({ model = 'made-up' } = {}) {
  const { readZip } = require('../zip');
  const S = require('../metra-schedule');
  const { scheduleZip } = require('../fixtures/metra/make-zip');
  // The made-up schedule, its calendar stretched so the test runs on any date.
  const m = model === 'made-up' ? S.parseSchedule(readZip(scheduleZip({ through: '20991231' }), { only: S.FILES }), { published: 'test' }) : model;
  return { started: 0, start() { this.started++; return this; }, get: () => m };
}

module.exports = {
  quiet,
  fakeLogos,
  fakeMlb,
  FULL,
  serve,
  morseJson,
  fakeRadar,
  fakeWeather,
  fakeTracker,
  FW_KEY,
  fwSig,
  serveFw,
  signed,
  fakeBuild,
  fetchRaw,
  BUSES,
  fakeBus,
  trainsAt,
  post,
  fakeMetra,
};
