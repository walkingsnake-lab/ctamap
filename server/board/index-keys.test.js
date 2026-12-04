'use strict';
// The board router: per-board keys and control links, transfers, and what a keyed board can reach (contract "Board keys").
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createKeys } = require('./keys');
const {
  quiet, fakeLogos, fakeMlb, serve, fakeRadar, fakeTracker, fetchRaw,
} = require('./test-helpers/board-server');

test('a control link\'s simulator gets its radar frames and cloud strips; logos only on boards with baseball', async () => {
  const frame = new Uint8Array(2048).fill(3);
  const s = await serve({ radar: fakeRadar(undefined, { '40100/40100-202610041600': frame }), logos: fakeLogos({ CHC: '#142d5a' }) });
  const J = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await s.req('/board/secret123/api/boards', J({ id: 'gift' }));
  const key = (await s.req('/board/secret123/api/boards/key?b=gift', { method: 'POST' })).body;
  const link = `/board/c/${key.link}/`;
  assert.equal((await fetchRaw(s, `${link}api/radar/40100-202610041600`)).status, 200);
  assert.equal((await fetchRaw(s, `${link}api/sky/p1`)).status, 200);
  assert.equal((await fetchRaw(s, `${link}api/logo/CHC-1`)).status, 404, 'a buyer\'s board has no baseball');
  assert.equal((await fetchRaw(s, '/board/secret123/api/logo/CHC-1')).status, 200);
  const mine = (await s.req('/board/secret123/api/boards/key?b=gift&mine=1', { method: 'POST' })).body;
  assert.equal((await fetchRaw(s, `/board/c/${mine.link}/api/logo/CHC-1`)).status, 200, 'one of the maker\'s own');
  await s.close();
});

test('a board set up for someone else starts from the defaults, not a copy of the maker\'s board', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-keys-'));
  const keys = createKeys({ dir, log: quiet });
  const s = await serve({ keys });
  const J = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await s.req('/board/secret123/api/state?b=home', J({ station: { mapid: '40380' }, label: 'Kitchen' }));
  // The phone's Set up a board: from '' is the defaults.
  await s.req('/board/secret123/api/boards', J({ id: 'gift', from: '' }));
  assert.equal(s.store.get('gift').station.mapid, '40100');
  // A keyed board the server lost registers itself fresh on its first update.
  const { token } = keys.issue('lost', { now: 1 });
  assert.equal((await s.req('/board/update?b=lost', { headers: { 'X-Board-Token': token } })).status, 200);
  assert.equal(s.store.get('lost').station.mapid, '40100');
  assert.equal(s.store.get('lost').label, '');
  // One of the maker's own still copies home.
  const own = keys.issue('den', { now: 2, mine: true });
  await s.req('/board/update?b=den', { headers: { 'X-Board-Token': own.token } });
  assert.equal(s.store.get('den').station.mapid, '40380');
  await s.close();
});

test('board keys: a keyed board must use its own token; others keep the shared one', async () => {
  const s = await serve();
  s.store.create('kitchen', { from: 'home' });
  const shared = { headers: { 'X-Board-Token': 'tok' } };
  assert.equal((await s.req('/board/version?b=kitchen', shared)).status, 200);
  const k = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  assert.equal(k.status, 200);
  assert.match(k.body.token, /^[A-Za-z0-9_-]{32}$/);
  assert.match(k.body.link, /^[A-Za-z0-9_-]{22}$/);
  const own = { headers: { 'X-Board-Token': k.body.token } };
  for (const p of ['version', 'update']) {
    assert.equal((await s.req(`/board/${p}?b=kitchen`, shared)).status, 401, p);
    assert.equal((await s.req(`/board/${p}?b=kitchen`, own)).status, 200, p);
  }
  // Its token opens nothing else, and the owner's boards still take the shared token.
  assert.equal((await s.req('/board/version?b=home', own)).status, 401);
  assert.equal((await s.req('/board/version?b=home', shared)).status, 200);
  // A new key replaces the old token.
  const k2 = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  assert.equal((await s.req('/board/version?b=kitchen', own)).status, 401);
  assert.equal((await s.req('/board/version?b=kitchen', { headers: { 'X-Board-Token': k2.body.token } })).status, 200);
  // Removing the key goes back to the shared token; the link stops working.
  await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'DELETE' });
  assert.equal((await s.req('/board/version?b=kitchen', shared)).status, 200);
  assert.equal((await s.req(`/board/c/${k2.body.link}/api/state`)).status, 404);
  await s.close();
});

test('transfer: a keyed board gets a new link, default settings, and a WiFi wipe stamp', async () => {
  const s = await serve();
  s.store.create('kitchen', { from: 'home', label: 'Kitchen' });
  s.store.update('kitchen', { screen: 'ticker', station: { mapid: '40380' }, fw: 'off' });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  // Only for a keyed board.
  let r = await s.req('/board/secret123/api/boards/transfer?b=kitchen', { method: 'POST' });
  assert.equal(r.status, 400);
  const { body: key } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  const own = { headers: { 'X-Board-Token': key.token } };
  assert.ok(!('wipe' in (await s.req('/board/version?b=kitchen', own)).body), 'no wipe before a transfer');
  const v0 = s.store.get('kitchen').v;
  r = await s.req('/board/secret123/api/boards/transfer?b=kitchen', { method: 'POST' });
  assert.equal(r.status, 200);
  assert.match(r.body.link, /^[A-Za-z0-9_-]{22}$/);
  assert.notEqual(r.body.link, key.link);
  assert.ok(Math.abs(r.body.wipe - Date.now() / 1000) < 5);
  // The old link is dead, the new one works; the token is unchanged.
  assert.equal((await s.req(`/board/c/${key.link}/api/state`)).status, 404);
  assert.equal((await s.req(`/board/c/${r.body.link}/api/state`)).status, 200);
  // Settings back to the defaults; its name and firmware setting stay.
  const b = s.store.get('kitchen');
  assert.equal(b.screen, 'transit');
  assert.notEqual(b.station.mapid, '40380');
  assert.equal(b.label, 'Kitchen');
  assert.equal(b.fw, 'off');
  assert.ok(b.v > v0);
  // The board hears the stamp on every version check until it reports applying it.
  assert.equal((await s.req('/board/version?b=kitchen&hu=5', own)).body.wipe, r.body.wipe);
  await s.req('/board/version?b=kitchen&hu=6&hz=' + r.body.wipe, own);
  assert.equal((await s.req('/board/secret123/api/health')).body.kitchen.wiped, r.body.wipe);
  assert.ok(!('wipe' in (await s.req('/board/version?b=kitchen&hu=7', own)).body), 'applied: dropped, so a reflash is never wiped again');
  // A second transfer gets a newer stamp, even within the same second; a new token (a reflash) drops it.
  const r2 = await s.req('/board/secret123/api/boards/transfer?b=kitchen', { method: 'POST' });
  assert.ok(r2.body.wipe > r.body.wipe);
  const { body: key2 } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  assert.ok(!('wipe' in (await s.req('/board/version?b=kitchen', { headers: { 'X-Board-Token': key2.token } })).body));
  // The board's own link can make itself a new link (revoking a leaked one) ...
  const nl = await s.req(`/board/c/${key2.link}/api/boards/link?b=home`, { method: 'POST' });
  assert.equal(nl.status, 200);
  assert.equal(nl.body.id, 'kitchen');
  assert.equal((await s.req(`/board/c/${key2.link}/`)).status, 404);
  // ... and hand the board on: a new link and default settings, but no WiFi wipe from a link.
  const r3 = await s.req(`/board/c/${nl.body.link}/api/boards/transfer?b=home`, { method: 'POST' });
  assert.equal(r3.status, 200);
  assert.equal(r3.body.id, 'kitchen', 'a link reaches its own board only');
  assert.equal(r3.body.wipe, undefined);
  assert.ok(!('wipe' in (await s.req('/board/version?b=kitchen', { headers: { 'X-Board-Token': key2.token } })).body));
  assert.equal((await s.req(`/board/c/${nl.body.link}/`)).status, 404);
  // Key endpoints stay the maker's.
  assert.equal((await s.req(`/board/c/${r3.body.link}/api/boards/key`, { method: 'POST' })).status, 404);
  // The maker's boards never get a wipe.
  assert.ok(!('wipe' in (await s.req('/board/version?b=home', h)).body));
  // The board list carries each board's firmware setting (the fleet table).
  assert.deepEqual((await s.req('/board/secret123/api/boards')).body.map((x) => [x.id, x.fw]), [['home', 'stable'], ['kitchen', 'off']]);
  await s.close();
});

test('baseball is the maker\'s only: a keyed board gets no games, screen, logos, or baseball settings', async () => {
  const now = Math.floor(Date.now() / 1000);
  const game = { id: 7, st: 'live', start: now - 3600, away: { ab: 'CHC', c: '#2a5bd8', r: 1 }, home: { ab: 'STL', c: '#d62a2a', r: 0 }, inn: 3, half: 'T', b: 0, s: 0, o: 0, on: [0, 0, 0] };
  const s = await serve({ tracker: fakeTracker({ arrivals: [], fetchedAt: now }), mlb: fakeMlb([game]), logos: fakeLogos({ CHC: '#0e3386' }) });
  s.store.update('home', { screen: 'baseball', baseballLayout: 'logos' });
  s.store.create('kitchen', { from: 'home' }); // a copy keeps the baseball screen
  const shared = { headers: { 'X-Board-Token': 'tok' } };
  // Before it has a key, it's one of the maker's boards.
  assert.equal((await s.req('/board/update?b=kitchen', shared)).body.screen, 'baseball');
  const { body: key } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  const own = { headers: { 'X-Board-Token': key.token } };
  // Keyed: the baseball screen falls back to transit, and no takeover on auto.
  let b = (await s.req('/board/update?b=kitchen', own)).body;
  assert.equal(b.screen, 'transit');
  assert.equal(b.mlb, undefined);
  s.store.update('kitchen', { screen: 'auto' });
  b = (await s.req(`/board/secret123/api/update?b=kitchen`)).body;
  assert.equal(b.screen, 'transit');
  assert.equal(b.mlb, undefined, 'the simulator copy has no games either');
  // A test game doesn't bring it back.
  await s.req('/board/secret123/api/test?b=kitchen', { method: 'POST', body: JSON.stringify({ game: 'live' }) });
  assert.equal((await s.req('/board/update?b=kitchen', own)).body.mlb, undefined);
  // The maker's board is unchanged.
  b = (await s.req('/board/update?b=home', shared)).body;
  assert.equal(b.screen, 'baseball');
  assert.equal(b.mlb.games.length, 1);
  // Baseball settings are refused, from its link and from the maker's page.
  const c = `/board/c/${key.link}`;
  for (const patch of [{ screen: 'baseball' }, { bbTeams: ['cubs'] }, { baseballLayout: 'bands' }, { logoBright: 50 }, { gameEvery: 30 }]) {
    for (const p of [`${c}/api/state`, '/board/secret123/api/state?b=kitchen']) {
      const r = await s.req(p, { method: 'POST', body: JSON.stringify(patch) });
      assert.equal(r.status, 400, `${p} ${JSON.stringify(patch)}`);
      assert.match(r.body.detail, /baseball/);
    }
  }
  assert.equal((await s.req(`${c}/api/state`, { method: 'POST', body: JSON.stringify({ screen: 'ticker' }) })).status, 200);
  assert.equal((await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify({ bbTeams: ['cubs'] }) })).status, 200);
  // Logos are the maker's boards' only.
  const logo = async (id, h) => (await fetch(`http://127.0.0.1:${s.port}/board/logo/CHC-1?b=${id}`, h)).status;
  assert.equal(await logo('kitchen', own), 404);
  assert.equal(await logo('home', shared), 200);
  // The board list says which boards have baseball (the page hides it on the others).
  const list = (await s.req('/board/secret123/api/boards')).body;
  assert.deepEqual(list.map((x) => [x.id, x.sports]), [['home', true], ['kitchen', false]]);
  assert.equal((await s.req(`${c}/api/boards`)).body[0].sports, false);
  // sim.png asked for the baseball screen draws the board's own screen instead.
  assert.equal((await fetch(`http://127.0.0.1:${s.port}${c}/sim.png?screen=baseball&scale=1`)).status, 200);
  // Without the key it's the maker's again.
  await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'DELETE' });
  assert.equal((await s.req('/board/secret123/api/state?b=kitchen', { method: 'POST', body: JSON.stringify({ screen: 'baseball' }) })).status, 200);
  await s.close();
});

test('BOARD_PUBLIC_URL: the control page gives a board that address, not its own', async () => {
  // Unset: the page is served as it is, and uses its own address.
  let s = await serve();
  assert.doesNotMatch(await (await fetch(`http://127.0.0.1:${s.port}/board/secret123/`)).text(), /window\.BOARD_URL =/);
  await s.close();
  // Set: the maker's page and a per-board link's page both learn it, as an origin.
  s = await serve({ boardUrl: 'https://api.example.test/' });
  s.store.create('kitchen', { from: 'home', label: 'Kitchen' });
  const { body: key } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  assert.match(await (await fetch(`http://127.0.0.1:${s.port}/board/secret123/`)).text(), /<script>window\.BOARD_URL = "https:\/\/api\.example\.test";<\/script>/);
  const scoped = await (await fetch(`http://127.0.0.1:${s.port}/board/c/${key.link}/`)).text();
  assert.match(scoped, /window\.BOARD_SCOPE = "kitchen"; window\.BOARD_URL = "https:\/\/api\.example\.test";/);
  await s.close();
  // Not a URL, or not http(s): ignored (it would end up in boards' flash).
  for (const bad of ['api.example.test', 'javascript:alert(1)//</script>']) {
    s = await serve({ boardUrl: bad });
    assert.doesNotMatch(await (await fetch(`http://127.0.0.1:${s.port}/board/secret123/`)).text(), /window\.BOARD_URL =/);
    await s.close();
  }
});

test('per-board link: the control page for that board only, without the owner\'s controls', async () => {
  const s = await serve();
  s.store.create('kitchen', { from: 'home', label: 'Kitchen' });
  const { body: key } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  const c = `/board/c/${key.link}`;
  // The page knows its board.
  const page = await fetch(`http://127.0.0.1:${s.port}${c}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /window\.BOARD_SCOPE = "kitchen"/);
  // Reads and writes go to its board whatever `b` says.
  assert.deepEqual(Object.keys((await s.req(`${c}/api/state`)).body.boards), ['kitchen']);
  let r = await s.req(`${c}/api/state?b=home`, { method: 'POST', body: JSON.stringify({ screen: 'ticker' }) });
  assert.equal(r.status, 200);
  assert.equal(s.store.get('kitchen').screen, 'ticker');
  assert.equal(s.store.get('home').screen, 'transit');
  assert.deepEqual((await s.req(`${c}/api/boards`)).body.map((b) => b.id), ['kitchen']);
  assert.equal((await s.req(`${c}/api/boards`)).body[0].link, undefined);
  // Updates: stable or off only.
  assert.equal((await s.req(`${c}/api/state`, { method: 'POST', body: JSON.stringify({ fw: 'off' }) })).status, 200);
  assert.equal((await s.req(`${c}/api/state`, { method: 'POST', body: JSON.stringify({ fw: 'beta' }) })).status, 400);
  // Owner-only endpoints aren't there.
  for (const [p, m] of [['api/boards', 'POST'], ['api/boards?b=home', 'DELETE'], ['api/boards/copy?from=home', 'POST'], ['api/boards/key', 'POST'],
    ['api/firmware', 'GET'], ['api/logos', 'GET'], ['api/raw/mlb', 'GET'], ['api/raw/weather?mapid=40100', 'GET']]) {
    assert.equal((await s.req(`${c}/${p}`, { method: m })).status, 404, `${m} ${p}`);
  }
  // The owner sees the link; a new link retires the old one.
  assert.equal((await s.req('/board/secret123/api/boards')).body.find((b) => b.id === 'kitchen').link, key.link);
  const { body: nl } = await s.req('/board/secret123/api/boards/link?b=kitchen', { method: 'POST' });
  assert.equal((await s.req(`${c}/api/state`)).status, 404);
  assert.equal((await s.req(`/board/c/${nl.link}/api/state`)).status, 200);
  // Deleting the board revokes its link and key.
  await s.req('/board/secret123/api/boards?b=kitchen', { method: 'DELETE' });
  assert.equal((await s.req(`/board/c/${nl.link}/api/state`)).status, 404);
  assert.equal((await s.req('/board/c/not-a-real-link-at-all00/api/state')).status, 404);
  await s.close();
});

test('your own boards with their own token (Set up a board): baseball stays; a transfer makes them someone else\'s', async () => {
  const s = await serve();
  s.store.create('den', { from: 'home' });
  const k = await s.req('/board/secret123/api/boards/key?b=den&mine=1', { method: 'POST' });
  assert.equal(k.status, 200);
  const own = { headers: { 'X-Board-Token': k.body.token } };
  assert.equal((await s.req('/board/version?b=den', own)).status, 200);
  assert.equal((await s.req('/board/version?b=den', { headers: { 'X-Board-Token': 'tok' } })).status, 401, 'its own token only');
  let me = (await s.req('/board/secret123/api/boards')).body.find((b) => b.id === 'den');
  assert.deepEqual([me.mine, me.sports], [true, true]);
  assert.equal((await s.req('/board/secret123/api/state?b=den', { method: 'POST', body: JSON.stringify({ screen: 'baseball' }) })).status, 200);
  // Given away: someone else's now.
  await s.req('/board/secret123/api/boards/transfer?b=den', { method: 'POST' });
  me = (await s.req('/board/secret123/api/boards')).body.find((b) => b.id === 'den');
  assert.deepEqual([me.mine, me.sports], [undefined, false]);
  await s.close();
});

test('production without BOARD_TOKEN refuses boards that have no key of their own', async () => {
  const s = await serve({ token: '', production: true });
  assert.equal((await s.req('/board/version?b=home')).status, 401);
  assert.equal((await s.req('/board/version?b=stranger')).status, 401);
  assert.equal(s.store.get('stranger'), null, 'and an unknown board does not register itself');
  await s.close();
  const dev = await serve({ token: '' }); // locally it stays open
  assert.equal((await dev.req('/board/version?b=home')).status, 200);
  await dev.close();
});
