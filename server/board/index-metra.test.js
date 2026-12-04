'use strict';
// The board router: Metra (design spec §5 "Metra", contract "Metra").
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  serve, BUSES, fakeBus, trainsAt, post, fakeMetra,
} = require('./test-helpers/board-server');

test('metra: the metra screen is the transit screen with the metra object, for firmware that draws it', async () => {
  const now = Math.floor(Date.now() / 1000);
  const metraSchedule = fakeMetra();
  const s = await serve({ tracker: trainsAt(now), metraSchedule });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const post = (body) => s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify(body) });
  assert.equal((await post({ metra: { stop: 'MAIN' }, screen: 'metra' })).status, 200);
  // Firmware without the `metra` capability: the trains, as before, and
  // the schedule isn't fetched for it.
  let b = (await s.req('/board/update?b=home', h)).body;
  assert.deepEqual(['tv' in b, 'metra' in b, b.rows.map((r) => r.lbl), metraSchedule.started], [false, false, ['HOWARD', '95TH'], 0]);
  // With it: Metra, one direction on a 64.
  b = (await s.req('/board/update?b=home&hk=metra', h)).body;
  assert.deepEqual([b.screen, b.tv, b.stn, b.metra.mode, b.metra.rt, b.stale, b.age, b.rows], ['transit', 'metra', 'metra', 'one', 'nokey', 0, null, []]);
  assert.ok(['INBOUND', 'OUTBOUND'].includes(b.metra.label));
  assert.ok(b.metra.rows.length > 0 && b.metra.rows.every((r) => r.s === 1 && r.ln === 'NL'));
  assert.deepEqual(b.metra.stn, { name: 'MAIN ST', lines: [{ n: 'NL', c: '#008000' }] });
  // Fixed to inbound.
  await post({ metra: { stop: 'MAIN', dir: 'in' } });
  assert.equal((await s.req('/board/update?b=home&hk=metra', h)).body.metra.label, 'INBOUND');
  // Two panels: inbound | outbound.
  b = (await s.req('/board/update?b=home&hk=metra&w=128', h)).body;
  assert.deepEqual([b.metra.mode, b.metra.halves], ['station', ['INBOUND', 'OUTBOUND']]);
  // Sent with the transit sections only.
  assert.equal('metra' in (await s.req('/board/update?b=home&hk=metra&s=weather', h)).body, false);
  await s.close();
});

test('metra: the knob\'s variant, and the peek chooser\'s other views', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: trainsAt(now), busTracker: fakeBus(now), metraSchedule: fakeMetra() });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const post = (body) => s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify(body) });
  await post({ buses: BUSES, metra: { stop: 'MAIN' } });
  // On the trains: Metra is a variant, its object in pv.mt, the buses in pv.tr.
  let b = (await s.req('/board/update?b=home&hk=peek:bus:metra', h)).body;
  assert.deepEqual([b.knob.vars[0], b.knob.sel[0], 'tv' in b, b.pv.tr.tv, b.pv.mt.mode], [['transit', 'bus', 'metra', 'ticker'], 0, false, 'bus', 'one']);
  // Chosen from the knob: Metra on screen, the trains in pv.tr and the buses in pv.trb.
  b = (await s.req('/board/select?b=home&s=transit&v=metra&hk=peek:bus:metra', { method: 'POST', ...h })).body;
  assert.deepEqual([b.tv, b.knob.sel[0], b.pv.tr.tv, b.pv.tr.header, b.pv.trb.tv, 'mt' in b.pv], ['metra', 2, null, 'MORSE', 'bus', false]);
  // Without the capability there's no Metra variant, and its screen shows the trains.
  b = (await s.req('/board/update?b=home&hk=peek:bus', h)).body;
  assert.deepEqual([b.knob.vars[0], 'tv' in b, 'mt' in b.pv], [['transit', 'bus', 'ticker'], false, false]);
  // Metra removed: back to the trains.
  await post({ metra: null });
  assert.equal(s.store.get('home').screen, 'transit');
  await s.close();
});

test('metra: no schedule yet, or one that has run out, says NO DATA; the picker lists the lines', async () => {
  const now = Math.floor(Date.now() / 1000);
  const h = { headers: { 'X-Board-Token': 'tok' } };
  let s = await serve({ tracker: trainsAt(now), metraSchedule: fakeMetra({ model: null }) });
  await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify({ metra: { stop: 'MAIN' }, screen: 'metra' }) });
  let b = (await s.req('/board/update?b=home&hk=metra', h)).body;
  assert.deepEqual([b.tv, b.metra.exp, b.metra.rows], ['metra', 1, []]);
  assert.deepEqual([(await s.req('/board/secret123/api/metra/stops')).status], [503]);
  await s.close();
  s = await serve({ tracker: trainsAt(now), metraSchedule: fakeMetra() });
  b = (await s.req('/board/secret123/api/metra/stops')).body;
  assert.deepEqual(b.lines.map((l) => [l.rt, l.stops.map((x) => x.id)]), [['BL', ['LS', 'BA', 'BB', 'BC']], ['NL', ['DT', 'MAIN', 'OAK', 'FAR']], ['WL', ['DT', 'WKA', 'WKB']]]);
  assert.deepEqual([b.lines[1].color, b.through, b.published], ['#008000', '20991231', 'test']);
  // Termini (both ends) are marked: a home stop applies only there.
  assert.deepEqual(b.lines[1].stops.filter((x) => x.t).map((x) => x.id), ['DT', 'FAR']);
  await s.close();
});

test('metra: the simulator previews it with hk before any firmware reports the capability', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: trainsAt(now), metraSchedule: fakeMetra() });
  await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify({ metra: { stop: 'MAIN' }, screen: 'metra' }) });
  assert.equal('tv' in (await s.req('/board/secret123/api/update?b=home')).body, false);
  assert.equal((await s.req('/board/secret123/api/update?b=home&hk=metra')).body.tv, 'metra');
  await s.close();
});

test('metra: sim.png draws the Metra screen on request, whatever the firmware', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: trainsAt(now), metraSchedule: fakeMetra() });
  await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify({ metra: { stop: 'MAIN' } }) });
  const png = async (q) => Buffer.from(await (await fetch(`http://127.0.0.1:${s.port}/board/secret123/sim.png?b=home&scale=1${q}`)).arrayBuffer());
  const [trains, metra] = [await png('&screen=transit'), await png('&screen=metra')];
  assert.equal(trains.subarray(0, 4).toString('latin1'), '\x89PNG');
  assert.notDeepEqual(trains, metra);
  await s.close();
});

test('metra: the board list says which boards draw Metra, or will after an update', async () => {
  const now = Math.floor(Date.now() / 1000);
  const s = await serve({ tracker: trainsAt(now), metraSchedule: fakeMetra() });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const me = async () => (await s.req('/board/secret123/api/boards')).body.find((b) => b.id === 'home');
  assert.equal('metra' in (await me()), false);
  await s.req('/board/secret123/api/state?b=home', { method: 'POST', body: JSON.stringify({ metra: { stop: 'MAIN' } }) });
  assert.equal((await me()).metra, 'fw');
  await s.req('/board/version?b=home&hu=100&hk=peek:metra', h);
  assert.equal((await me()).metra, 'on');
  await s.close();
});
