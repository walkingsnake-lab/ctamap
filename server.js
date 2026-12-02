const crypto = require('crypto');
const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');

const PORT    = process.env.PORT || 3000;
const CTA_KEY = process.env.CTA_KEY;
if (!CTA_KEY) {
  console.error('[startup] CTA_KEY environment variable is required');
  process.exit(1);
}
const CTA_BASE   = 'http://lapi.transitchicago.com/api/1.0/ttpositions.aspx';
const CTA_FOLLOW = 'http://lapi.transitchicago.com/api/1.0/ttfollow.aspx';
const ROUTES = ['red', 'blue', 'brn', 'G', 'org', 'P', 'pink', 'Y'];

// How often the server re-fetches CTA data and broadcasts to SSE clients (ms),
// while someone is watching the map (see "Background polling loop").
// CTA updates every ~60-120s; 30s stays responsive without burning the
// 100K daily transaction limit, which the LED boards share.
const POLL_INTERVAL = 30000;
// How long the poll keeps going after the last sign of a viewer (ms), so a
// reload or a quick return finds the trains' state still warm.
const IDLE_MS = 120000;
// A CTA request that hasn't answered by now is dropped (ms): polls never
// overlap, so one that hung would stall the loop.
const CTA_TIMEOUT_MS = 15000;
// SSE comment line sent this often (ms) so proxies and load balancers keep
// an idle stream open.
const SSE_HEARTBEAT_MS = 15000;

// The map and every board share this process: a stray rejected promise is
// logged, not allowed to exit it (Node's default since v15).
process.on('unhandledRejection', (err) => console.error('[server] unhandled rejection:', err));

// ---- Server-side train processing ----
const geoState   = require('./server/geo-state');
const { processTrains, getDebugState, resetTrains } = require('./server/train-state');
const { createWatchPoller } = require('./server/watch-poll');
const metrics    = require('./server/metrics');

// Initialize geometry synchronously at startup — GeoJSON is 116 KB, fast read.
geoState.init();

// ---- CTA alerts: one background poller shared by /api/alerts and the board ----
const { createAlertsPoller, mapAlerts } = require('./server/board/cta-alerts');
const ctaAlerts = createAlertsPoller().start();

// ---- LED board (all board code lives in server/board/) ----
// A failure to start the board must not take down the map: fall back to a
// handler that answers every /board/ request with 503.
let board;
try {
  board = require('./server/board').createBoard({ alerts: ctaAlerts });
} catch (e) {
  console.error('[board] failed to start:', e && e.stack ? e.stack : e);
  board = {
    handle: async (req, res) => {
      res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end('{"err":"board_unavailable"}');
    },
  };
}

// Cache GeoJSON bytes for the /api/geojson endpoint (same file, already parsed above).
let geojsonCache = null;
fs.readFile(path.join(__dirname, 'data', 'cta-lines.geojson'), (err, buf) => {
  if (err) console.error('Failed to pre-load GeoJSON bytes:', err.message);
  else geojsonCache = buf;
});

// ---- SSE client registry ----
// Each entry: { res }
const sseClients = new Set();

// ---- Processed train payload (latest) ----
// null until the first poll, and again whenever the poll is idle.
let processedPayload = null; // { trains, serverTime }

// ---- CTA API fetch helpers ----

function fetchJSON(fetchUrl) {
  return new Promise((resolve, reject) => {
    const req = http.get(fetchUrl, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        try { resolve(JSON.parse(chunks.join(''))); }
        catch (e) { reject(new Error('Invalid JSON from CTA API')); }
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(CTA_TIMEOUT_MS, () => req.destroy(new Error('CTA API timed out')));
  });
}

async function fetchAllTrains() {
  const results = await Promise.allSettled(
    ROUTES.map(async (route) => {
      const fetchUrl = `${CTA_BASE}?key=${CTA_KEY}&rt=${route}&outputType=JSON`;
      const data = await fetchJSON(fetchUrl);
      return { route, data };
    })
  );

  const trains = [];
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    const { route, data } = result.value;
    const ctatt = data.ctatt;
    if (!ctatt || (ctatt.errCd !== '0' && ctatt.errCd !== 0)) continue;
    let routeData = ctatt.route;
    if (!routeData) continue;
    if (!Array.isArray(routeData)) routeData = [routeData];
    for (const r of routeData) {
      let trainList = r.train;
      if (!trainList) continue;
      if (!Array.isArray(trainList)) trainList = [trainList];
      trains.push(...trainList.map((t) => ({ ...t, rt: route })));
    }
  }
  return trains;
}

// ---- Background polling loop ----
//
// Runs only while someone is watching the map: it starts when a viewer opens
// the stream (or asks for /api/trains), and stops IDLE_MS after the last one
// has gone. Around the clock it cost 23,040 CTA calls a day with nobody
// looking, out of the 100,000 the boards share. The cost is a rougher first
// minute or two after opening the map: the per-train state (direction,
// holds) is rebuilt from scratch.

async function pollAndBroadcast() {
  const t0 = Date.now();
  let errorCount = 0;
  try {
    const rawTrains = await fetchAllTrains();
    const { trains, stats } = processTrains(rawTrains, geoState);
    processedPayload = { trains, serverTime: Date.now() };
    broadcast(processedPayload);
    metrics.recordPoll(trains, Date.now() - t0, errorCount);

    // Structured poll summary
    const heldTotal = Object.values(stats.held).reduce((a, b) => a + b, 0);
    const heldParts = Object.entries(stats.held).map(([r, n]) => `${n} ${r}`).join(' ');
    const dirParts  = ['probe', 'walk', 'segment', 'heading', 'prev']
      .filter(k => stats.dirMethod[k])
      .map(k => `${stats.dirMethod[k]} ${k}`)
      .join(' ');
    const heldStr = heldTotal > 0 ? ` | held: ${heldTotal} (${heldParts})` : '';
    console.log(`[poll] ${stats.total} trains | dir: ${dirParts}${heldStr} | ${sseClients.size} SSE | ${Date.now() - t0}ms`);
  } catch (e) {
    errorCount++;
    metrics.recordPoll([], Date.now() - t0, errorCount);
    console.error('[poll] Error:', e.message);
  }
}

const trainPoll = createWatchPoller({
  poll: pollAndBroadcast,
  viewers: () => sseClients.size,
  interval: POLL_INTERVAL,
  idleMs: IDLE_MS,
  // Nobody is watching: drop what would be stale by the time they are back
  // (old positions, holds counted in polls, trains retiring at a terminal).
  onIdle() {
    processedPayload = null;
    resetTrains();
    metrics.recordPoll([], 0, 0);
    console.log(`[poll] no viewers for ${IDLE_MS / 1000}s: polling stopped`);
  },
});

// A viewer is here: starts the poll if it was idle. The promise resolves once
// there is a poll's worth of trains (at once if the poll was already running).
function watchTrains() {
  if (!trainPoll.active()) console.log('[poll] viewer arrived: polling started');
  return trainPoll.watch();
}

// ---- SSE helpers ----

function broadcast(payload) {
  if (sseClients.size === 0) return;
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try { client.res.write(data); }
    catch (_) { sseClients.delete(client); }
  }
}

// ---- Alerts ----
// Real alerts come from the shared poller (server/board/cta-alerts.js).
// /api/alerts?mock=1 answers with this one instead (the map's ?mock=1).
const MOCK_ALERTS = JSON.stringify([{
  id: '99999',
  headline: 'Red Line — Major Delays',
  short: 'Trains are experiencing significant delays due to a signal malfunction at Fullerton.',
  severity: 'major',
  impact: 'Delays',
  service: 'red',
  start: '2026-04-01T08:00:00',
}]);

// ---- Follow (ETA) cache ----

// /api/train/<rn> spends the CTA key the boards share, so it follows only
// trains the map is showing (onMap), shares one fetch among concurrent asks,
// and drops expired entries instead of keeping every run number ever asked.
const FOLLOW_CACHE_TTL = 5000;
const followCache = new Map();   // rn -> { body, time }
const followInflight = new Map(); // rn -> Promise<body>

const onMap = (rn) => !!processedPayload && processedPayload.trains.some((t) => String(t.rn) === rn);

async function fetchFollow(rn) {
  const followUrl = `${CTA_FOLLOW}?key=${CTA_KEY}&runnumber=${rn}&outputType=JSON`;
  const data = await fetchJSON(followUrl);
  const ctatt = data.ctatt;
  let body;
  if (!ctatt || (ctatt.errCd !== '0' && ctatt.errCd !== 0)) {
    body = JSON.stringify({ eta: null });
  } else {
    let etas = ctatt.eta || [];
    if (!Array.isArray(etas)) etas = [etas];
    body = JSON.stringify({ eta: etas, position: ctatt.position || null });
  }
  const now = Date.now();
  for (const [k, v] of followCache) if (now - v.time >= FOLLOW_CACHE_TTL) followCache.delete(k);
  followCache.set(rn, { body, time: now });
  return body;
}

function getCachedFollow(rn) {
  const cached = followCache.get(rn);
  if (cached && Date.now() - cached.time < FOLLOW_CACHE_TTL) return Promise.resolve(cached.body);
  if (!followInflight.has(rn)) {
    followInflight.set(rn, fetchFollow(rn).finally(() => followInflight.delete(rn)));
  }
  return followInflight.get(rn);
}

// ---- Static file serving ----

const MIME_TYPES = {
  '.html': 'text/html',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
};

// ---- HTTP server ----

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);

  // ---- LED board: every /board/* request goes to server/board/ ----
  if (parsed.pathname.startsWith('/board/')) {
    await board.handle(req, res, parsed);
    return;
  }

  // ---- SSE endpoint — train state stream ----
  if (parsed.pathname === '/api/trains/stream') {
    res.writeHead(200, {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection':    'keep-alive',
      'X-Accel-Buffering': 'no', // nginx: disable buffering for SSE
    });

    // Send current payload immediately so new clients don't wait up to POLL_INTERVAL
    if (processedPayload) {
      res.write(`data: ${JSON.stringify(processedPayload)}\n\n`);
    }

    const client = { res };
    sseClients.add(client);
    metrics.updateSseClients(1);
    watchTrains(); // if the poll was idle, its first result goes out by broadcast

    const heartbeat = setInterval(() => {
      try { res.write(': heartbeat\n\n'); }
      catch (_) { clearInterval(heartbeat); sseClients.delete(client); metrics.updateSseClients(-1); }
    }, SSE_HEARTBEAT_MS);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(client);
      metrics.updateSseClients(-1);
      trainPoll.seen(); // the idle wait counts from here
    });

    return;
  }

  // ---- Health check ----
  // Fly routes traffic by this, the boards' included, so it answers for the
  // process and not for the map's poll (idle when nobody is watching, and a
  // CTA outage must not take the boards' server out of service).
  if (parsed.pathname === '/health') {
    const body = JSON.stringify({
      ok: true,
      polling: trainPoll.active(),
      trains: processedPayload ? processedPayload.trains.length : 0,
      clients: sseClients.size,
      uptime: Math.floor(process.uptime()),
    });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(body);
    return;
  }

  // ---- Prometheus metrics ----
  if (parsed.pathname === '/metrics') {
    res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4', 'Cache-Control': 'no-cache' });
    res.end(metrics.renderMetrics());
    return;
  }

  // ---- GeoJSON ----
  if (parsed.pathname === '/api/geojson') {
    if (!geojsonCache) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'GeoJSON not ready yet' }));
      return;
    }
    res.writeHead(200, {
      'Content-Type':  'application/json',
      'Cache-Control': 'public, max-age=86400',
    });
    res.end(geojsonCache);
    return;
  }

  // ---- Processed train positions, one-shot (the map uses the stream) ----
  if (parsed.pathname === '/api/trains') {
    await watchTrains(); // counts as a viewer, and waits for an idle poll's first result
    if (!processedPayload) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Train data not ready yet' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(processedPayload));
    return;
  }

  // ---- Follow a specific train ----
  if (parsed.pathname.startsWith('/api/train/')) {
    const rn = parsed.pathname.split('/').pop();
    if (!rn || !/^\d{1,4}$/.test(rn)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid run number' }));
      return;
    }
    if (!onMap(rn)) {
      res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ error: 'Train not on the map' }));
      return;
    }
    try {
      const body = await getCachedFollow(rn);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(body);
    } catch (e) {
      console.error('CTA Follow API error:', e.message);
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to fetch train details' }));
    }
    return;
  }

  // ---- CTA Alerts ----
  if (parsed.pathname === '/api/alerts') {
    if (parsed.query.mock === '1') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(MOCK_ALERTS);
      return;
    }
    try {
      const data = await ctaAlerts.ready();
      if (!data) throw new Error('no alerts data yet');
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(mapAlerts(data.alerts)));
    } catch (e) {
      console.error('CTA Alerts API error:', e.message);
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to fetch alerts' }));
    }
    return;
  }

  // ---- Debug: full per-train server state ----
  if (parsed.pathname === '/api/debug/trains') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(getDebugState(), null, 2));
    return;
  }

  // ---- Static files ----
  let filePath = parsed.pathname === '/' ? '/index.html' : parsed.pathname;
  filePath = path.join(__dirname, filePath);

  // Inside the app directory: a sibling such as /app-old shares the prefix.
  const rel = path.relative(__dirname, filePath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  // No dotfiles or dot-directories (.env, .git, ...): a local .env holds the
  // keys, and `npm run dev` keeps it in the app directory.
  if (rel.split(path.sep).some((seg) => seg.startsWith('.'))) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      // A directory (EISDIR) is a missing page, not a server error.
      const missing = err.code === 'ENOENT' || err.code === 'EISDIR' || err.code === 'ENOTDIR';
      res.writeHead(missing ? 404 : 500);
      res.end(missing ? 'Not found' : 'Server error');
      return;
    }
    // The bundles keep their names across deploys (dist/bundle.min.js), so
    // they're revalidated by ETag rather than cached for good: a returning
    // browser picks up a new bundle on its next load.
    const bundle = ext === '.js' && rel.split(path.sep)[0] === 'dist';
    const headers = { 'Content-Type': contentType, 'Cache-Control': bundle || ext === '.html' ? 'no-cache' : 'public, max-age=3600' };
    if (bundle) {
      const etag = `"${crypto.createHash('sha1').update(content).digest('base64url')}"`;
      headers.ETag = etag;
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
    }
    res.writeHead(200, headers);
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`CTA Map server running at http://localhost:${PORT}`);
});
