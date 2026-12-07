'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { toSkyline, weatherKind, clearSky, mixSky, sample, KEYS } = require('./skyline');

const PLACE = { lat: 41.8917, lon: -87.590 };
const at = (iso) => Date.parse(iso) / 1000;
// Oct 31, 2026 (CDT, UTC-5): sunset about 5:44 PM.
const AFTERNOON = at('2026-10-31T19:15:00Z');   // 2:15 PM, sun ~29°
const SUNSET = at('2026-10-31T22:40:00Z');      // 5:40 PM, sun ~0.2°
const DUSK = at('2026-10-31T23:00:00Z');        // 6:00 PM, sun ~-3.4°
const NIGHT = at('2026-11-01T01:00:00Z');       // 8:00 PM, sun ~-23°
const MORNING = at('2026-10-31T12:30:00Z');     // 7:30 AM, sun ~2° in the east
const sky = (w, now, extra = {}) => toSkyline({ temp: 52, clouds: 0, code: 0, ...w }, { ...PLACE, now, temp: 52, ...extra });

test('weather codes and cloud cover pick the kind', () => {
  assert.deepEqual(weatherKind(0, 10), { kind: 'clear', lvl: 0 });
  assert.deepEqual(weatherKind(1, 35), { kind: 'partly', lvl: 0 });
  assert.deepEqual(weatherKind(2, 70), { kind: 'mostly', lvl: 0 });
  assert.deepEqual(weatherKind(3, 95), { kind: 'overcast', lvl: 0 });
  assert.equal(weatherKind(0, 86).kind, 'overcast', 'cloud cover wins over codes 0-3');
  assert.equal(weatherKind(3, null).kind, 'overcast', 'no cloud cover: code 3 is overcast');
  assert.equal(weatherKind(2, undefined).kind, 'partly');
  assert.deepEqual(weatherKind(63, 100), { kind: 'rain', lvl: 2 });
  assert.deepEqual(weatherKind(82, 100), { kind: 'rain', lvl: 3 });
  assert.deepEqual(weatherKind(56, 100), { kind: 'rain', lvl: 1 }, 'freezing drizzle draws as rain');
  assert.deepEqual(weatherKind(75, 100), { kind: 'snow', lvl: 3 });
  assert.deepEqual(weatherKind(48, 100), { kind: 'fog', lvl: 0 });
  assert.equal(weatherKind(95, 100).kind, 'storm');
  assert.equal(weatherKind(99, 100).kind, 'storm');
});

test('sky keyframes: exact at each keyframe, held beyond the ends', () => {
  for (const k of KEYS) assert.deepEqual(clearSky(k.el).sky, k.sky);
  assert.deepEqual(clearSky(40).sky, KEYS[0].sky);
  assert.deepEqual(clearSky(-30).sky, KEYS[KEYS.length - 1].sky);
});

test('mixing skies is exact on the union of their stop rows', () => {
  const a = [[0, '#000000'], [25, '#646464']], b = [[0, '#c8c8c8'], [10, '#000000'], [25, '#c8c8c8']];
  const m = mixSky(a, b, 0.5);
  assert.deepEqual(m.map(([y]) => y), [0, 10, 25]);
  assert.equal(sample(m, 0), '#646464');
  assert.equal(sample(m, 10), '#141414');      // a: 40 at row 10, b: 0 -> 20
  assert.equal(sample(m, 25), '#969696');
});

test('the sky blends continuously through dusk (no jumps between minutes)', () => {
  let prev = null;
  for (let t = at('2026-10-31T21:30:00Z'); t <= at('2026-10-31T23:50:00Z'); t += 60) {
    const s = sky({}, t);
    if (prev) {
      for (const y of [0, 12, 25]) {
        const a = sample(prev.sky, y), b = sample(s.sky, y);
        const d = [1, 3, 5].reduce((m, i) => Math.max(m, Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))), 0);
        assert.ok(d <= 12, `row ${y} jumped ${d} at ${new Date(t * 1000).toISOString()}`);
      }
      assert.ok(s.win >= prev.win, 'windows only brighten as it darkens');
    }
    prev = s;
  }
});

test('afternoon: sun at the day spot, no glitter path, white wheel, lights off, boats out', () => {
  const s = sky({}, AFTERNOON);
  assert.equal(s.st, 'clear');
  assert.deepEqual([s.sun.x, s.sun.y], [41, 5]);
  assert.equal(s.gl, null);
  assert.equal(s.whl, 0);
  assert.equal(s.lit, 0);
  assert.equal(s.win, 0);
  assert.equal(s.stars, 0);
  assert.equal(s.moon, null);
  assert.equal(s.boats, 1);
  assert.equal(s.temp, 52);
});

test('sunset: the sun sits low at its bearing on the sun scale; the glitter path only while it shows', () => {
  const s = sky({}, SUNSET);
  // Bearing ~250° -> x = 32 + (250 - 270) * 0.8 = 16; elevation ~0.2° -> row ~21.
  assert.ok(s.sun.x >= 14 && s.sun.x <= 18, `x ${s.sun.x}`);
  assert.ok(s.sun.y >= 20 && s.sun.y <= 21, `y ${s.sun.y}`);
  assert.equal(s.gl, null, 'behind St. Regis: no reflection of a hidden sun');
  assert.equal(s.lit, 1, 'the wheel lights at dusk');
  // May 1, 7:35 PM: the sun sets over the gap right of the wheel, in view.
  const may = sky({}, at('2026-05-02T00:35:00Z'));
  assert.deepEqual([may.sun.x, may.sun.y], [47, 17]);
  assert.equal(may.gl.x, may.sun.x);
  assert.ok(may.gl.p > 50, `glitter ${may.gl.p}`);
});

test('dusk: windows fading up, a few stars not yet, sun gone', () => {
  const s = sky({}, DUSK);
  assert.equal(s.sun, null);
  assert.ok(s.win > 30 && s.win < 100, `win ${s.win}`);
  assert.equal(s.stars, 0);
  assert.equal(s.boats, 0, 'no boats after sunset');
});

test('night: every window, all stars, the moon at its phase', () => {
  const s = sky({}, NIGHT);
  assert.equal(s.win, 100);
  assert.equal(s.stars, 14);
  assert.ok(s.moon && s.moon.fr >= 3);
  assert.equal(s.gl, null, 'no glints under the moon');
  assert.equal(s.lit, 1);
});

test('morning: no sun at sunrise (it rises behind the viewer)', () => {
  const s = sky({}, MORNING);
  assert.equal(s.sun, null);
  assert.equal(s.gl, null);
});

test('overcast, rain and snow hide the sun, moon and stars; precipitation by intensity', () => {
  for (const code of [3, 63, 73, 95]) {
    for (const t of [AFTERNOON, NIGHT]) {
      const s = sky({ code, clouds: 100 }, t);
      assert.equal(s.sun, null); assert.equal(s.moon, null); assert.equal(s.stars, 0);
    }
  }
  assert.deepEqual(sky({ code: 61, clouds: 100 }, AFTERNOON).pcp, { k: 'r', n: 8, sl: 0 });
  assert.deepEqual(sky({ code: 65, clouds: 100 }, AFTERNOON).pcp, { k: 'r', n: 26, sl: 0 });
  assert.deepEqual(sky({ code: 73, clouds: 100 }, AFTERNOON).pcp, { k: 's', n: 12 });
  assert.equal(sky({ code: 3, clouds: 100 }, AFTERNOON).pcp, null);
  const storm = sky({ code: 95, clouds: 100 }, NIGHT);
  assert.equal(storm.storm, 1);
  assert.deepEqual(storm.pcp, { k: 'r', n: 16, sl: -1 }, 'storms slant left without wind data');
});

test('snow puts snow on the roofs (grey at night); fog sends its color and a dark wheel', () => {
  assert.equal(sky({ code: 73, clouds: 100 }, AFTERNOON).roof, '#c8ced8');
  assert.equal(sky({ code: 73, clouds: 100 }, NIGHT).roof, '#7a7280');
  assert.equal(sky({ code: 0 }, AFTERNOON).roof, null);
  const fog = sky({ code: 45, clouds: 100 }, AFTERNOON);
  assert.equal(fog.fog, '#747a82');
  assert.equal(fog.whl, 2);
  assert.equal(sky({ code: 0 }, AFTERNOON).fog, null);
});

test('boats: daytime, dry, not foggy, 40°F or warmer', () => {
  assert.equal(sky({ code: 3, clouds: 100 }, AFTERNOON).boats, 1, 'overcast is fine');
  assert.equal(sky({ code: 61, clouds: 100 }, AFTERNOON).boats, 0, 'rain');
  assert.equal(sky({ code: 45, clouds: 100 }, AFTERNOON).boats, 0, 'fog');
  assert.equal(sky({ code: 71, clouds: 100 }, AFTERNOON).boats, 0, 'snow');
  assert.equal(sky({ temp: 39 }, AFTERNOON).boats, 0, 'cold');
  assert.equal(sky({ temp: 40 }, AFTERNOON).boats, 1);
  assert.equal(sky({}, NIGHT).boats, 0, 'night');
});

test('temperature is passed through rounded, in the board unit', () => {
  assert.equal(sky({}, AFTERNOON, { temp: 11.6 }).temp, 12);
  assert.equal(sky({}, AFTERNOON, { temp: null }).temp, null);
});

test('clouds: a strip and its colors per kind; none when clear, foggy or snowing', () => {
  assert.equal(sky({ code: 0, clouds: 5 }, AFTERNOON).cl, null);
  assert.equal(sky({ code: 45, clouds: 100 }, AFTERNOON).cl, null);
  assert.equal(sky({ code: 73, clouds: 100 }, AFTERNOON).cl, null);
  const p = sky({ code: 2, clouds: 35 }, AFTERNOON).cl;
  assert.deepEqual(p, { id: 'p1', pal: ['', '#eef2f8', '#eef2f8'], a: [0, 35, 70], step: 16000 });
  assert.equal(sky({ code: 3, clouds: 70 }, AFTERNOON).cl.id, 'm1');
  // Wisps take the light: warm at sunset, the city's glow at night (same strip).
  const ps = sky({ code: 2, clouds: 35 }, SUNSET).cl, pn = sky({ code: 2, clouds: 35 }, NIGHT).cl;
  assert.equal(ps.id, 'p1'); assert.equal(pn.id, 'p1');
  assert.notEqual(ps.pal[1], p.pal[1]);
  assert.equal(pn.pal[1], '#4a4048');
  const o = sky({ code: 3, clouds: 95 }, AFTERNOON).cl;
  assert.equal(o.id, 'o1');
  assert.equal(o.pal.length, 16);
  assert.equal(o.pal[1], '#78808c'); assert.equal(o.pal[15], '#3e4652');
  assert.ok(o.a.slice(1).every((v) => v === 100));
  assert.equal(sky({ code: 63, clouds: 100 }, AFTERNOON).cl.id, 'r1');
  assert.equal(sky({ code: 95, clouds: 100 }, NIGHT).cl.id, 's1');
});

test('the wheel color accounts for the clouds behind its rim', () => {
  // Overcast day: a mid-grey deck behind the rim -> the lighter variant.
  assert.equal(sky({ code: 3, clouds: 95 }, AFTERNOON).whl, 1);
  assert.equal(sky({ code: 0, clouds: 5 }, AFTERNOON).whl, 0);
});

test('cloud drift: 16 s a pixel by default, 4 s normal, still when off', () => {
  const at = (drift) => toSkyline({ temp: 60, code: 2, clouds: 35 }, { ...PLACE, now: AFTERNOON, temp: 60, ...(drift ? { drift } : {}) }).cl.step;
  assert.equal(at(), 16000);
  assert.equal(at('slow'), 16000);
  assert.equal(at('normal'), 4000);
  assert.equal(at('off'), 0);
});

test('boats can be turned off per board', () => {
  assert.equal(toSkyline({ temp: 60, code: 0, clouds: 0 }, { ...PLACE, now: AFTERNOON, temp: 60, boats: false }).boats, 0);
  assert.equal(toSkyline({ temp: 60, code: 0, clouds: 0 }, { ...PLACE, now: AFTERNOON, temp: 60 }).boats, 1);
});

test('rain slants 45° with a cross wind of 8 mph or more (north is right), else falls straight', () => {
  const sl = (windSpeed, windDir, code = 63) => sky({ code, clouds: 100, windSpeed, windDir }, AFTERNOON).pcp.sl;
  assert.equal(sl(15, 180), 1, 'south wind blows north: right');
  assert.equal(sl(15, 0), -1, 'north wind: left');
  assert.equal(sl(25, 270), 0, 'west wind blows at the viewer: straight');
  assert.equal(sl(6, 0), 0, 'light wind: straight');
  assert.equal(sl(10, 45), 0, 'NE at 10 mph: 7.1 across, straight');
  assert.equal(sl(12, 135), 1, 'SE at 12 mph: 8.5 across, right');
  assert.equal(sl(3, 180, 95), 0, 'a calm storm falls straight');
});

test('water: one solid color in every look; the same navy every night', () => {
  const kinds = [{ code: 0, clouds: 5 }, { code: 2, clouds: 35 }, { code: 3, clouds: 95 }, { code: 63, clouds: 100 }, { code: 73, clouds: 100 }, { code: 45, clouds: 100 }, { code: 95, clouds: 100 }];
  const night = Date.parse('2026-11-01T04:00:00Z') / 1000;
  for (const w of kinds) {
    for (let h = 0; h < 24; h++) {
      const s = toSkyline({ temp: 50, ...w }, { ...PLACE, now: night + h * 3600, temp: 50 });
      assert.equal(s.wat.length, 3);
      assert.equal(s.wat[0], s.wat[1], `${JSON.stringify(w)} +${h} h: solid`);
    }
    assert.deepEqual(toSkyline({ temp: 50, ...w }, { ...PLACE, now: night, temp: 50 }).wat, ['#06123c', '#06123c', '#141664'], `${JSON.stringify(w)} at night`);
  }
});

test('motion settings map to ms per pixel or turn; defaults when unset', () => {
  const opts = (o) => toSkyline({ temp: 60, code: 0, clouds: 0 }, { ...PLACE, now: NIGHT, temp: 60, ...o });
  const d = opts({});
  assert.deepEqual([d.wheel, d.rip, d.twk, d.fall], [30000, 500, 1, 200]);
  assert.deepEqual([opts({ wheel: 'off' }).wheel, opts({ wheel: 'slow' }).wheel, opts({ wheel: 'fast' }).wheel], [0, 60000, 15000]);
  assert.deepEqual([opts({ ripple: 'off' }).rip, opts({ ripple: 'slow' }).rip, opts({ ripple: 'fast' }).rip], [0, 1000, 250]);
  assert.equal(opts({ twinkle: false }).twk, 0);
  assert.deepEqual([opts({ fall: 'slow' }).fall, opts({ fall: 'fast' }).fall], [400, 100]);
  assert.equal(opts({ wheel: 'bogus' }).wheel, 30000);
});

// The wide board draws the sun on its right panel (64 px in), behind other
// towers: whether it shows there decides the glitter path.
const discShows = (K, cx, cy) => {
  let n = 0;
  for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx + K.SX - 3; x <= cx + K.SX + 3; x++) {
    if ((x - cx - K.SX) ** 2 + (y - cy) ** 2 > 3.5 * 3.5 || y < 0 || y > K.SHORE || x < 0 || x >= K.W || K.isB(x, y)) continue;
    if (!K.ants.some(([ax, t, roof]) => ax === x && y >= t && y < roof)) n++;
  }
  return n >= 4;
};
// Whether the sun's 7 px disc, centred on column X of the wide board, lies across a diffuser seam (63|64 or 83|84).
const onSeam = (X) => [63, 64, 83, 84].some((c) => c >= X - 3 && c <= X + 3);
// [now, 64 gl, wide gl] for every minute of the last two hours before four sunsets where a glitter path is due.
function sunsetMinutes() {
  const out = [];
  for (const end of ['2026-10-31T22:45:00Z', '2026-12-21T22:25:00Z', '2027-03-21T00:05:00Z', '2026-06-22T01:30:00Z']) {
    for (let m = 0; m < 120; m++) {
      const now = at(end) - m * 60, a = sky({}, now), b = sky({}, now, { wide: true });
      if (a.sun && (a.gl || b.gl || discShows(require('./render').SKY, a.sun.x, a.sun.y))) out.push([now, a, b]);
    }
  }
  return out;
}

test('wide: the glitter path is decided against the wide outline', () => {
  const { SKY, SKYW } = require('./render');
  const rows = sunsetMinutes();
  let differ = 0;
  for (const [now, a, b] of rows) {
    assert.deepEqual({ ...b.sun, x: 0 }, { ...a.sun, x: 0 }, 'the same sun');
    if (!onSeam(a.sun.x + 64)) assert.equal(b.sun.x, a.sun.x, 'in the 64 scene\'s coordinates (the board moves it), unless that would put it on a seam');
    if (a.gl) assert.ok(discShows(SKY, a.sun.x, a.sun.y), `64 path with the sun hidden at ${now}`);
    if (b.gl) { assert.ok(discShows(SKYW, b.sun.x, b.sun.y), `wide path with the sun hidden at ${now}`); assert.equal(b.gl.x, b.sun.x); }
    if (a.gl && !discShows(SKYW, b.sun.x, b.sun.y)) assert.equal(b.gl, null, `wide path behind a tower at ${now}`);
    if (!!a.gl !== !!b.gl) differ++;
  }
  assert.ok(rows.length > 20, 'sunsets found');
  assert.ok(differ > 0, 'the two outlines disagree on some evenings');
});

test('night sailboats (nb): evenings up to midnight, with the boats setting, dry and 40°F or warmer; boats stays daytime', () => {
  assert.deepEqual([sky({}, AFTERNOON).boats, sky({}, AFTERNOON).nb], [1, 0], 'day');
  assert.deepEqual([sky({}, NIGHT).boats, sky({}, NIGHT).nb], [0, 1], '8 PM');
  assert.deepEqual([sky({}, DUSK).boats, sky({}, DUSK).nb], [0, 1], 'from sunset on');
  assert.equal(sky({}, at('2026-11-01T04:59:00Z')).nb, 1, '11:59 PM');
  assert.equal(sky({}, at('2026-11-01T05:00:00Z')).nb, 0, 'midnight');
  assert.equal(sky({}, at('2026-11-01T10:00:00Z')).nb, 0, '5 AM: not before sunrise');
  assert.equal(sky({ code: 61, clouds: 100 }, NIGHT).nb, 0, 'rain');
  assert.equal(sky({ code: 45, clouds: 100 }, NIGHT).nb, 0, 'fog');
  assert.equal(sky({ temp: 39 }, NIGHT).nb, 0, 'cold');
  assert.equal(sky({ code: 3, clouds: 100 }, NIGHT).nb, 1, 'overcast is fine');
  assert.equal(sky({}, NIGHT, { boats: false }).nb, 0, 'the board\'s boats setting');
});

test('windy (15 mph or more): the water highlights run a step faster and lighter; off stays off; calm is unchanged', () => {
  const lum = (h) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
  for (const now of [AFTERNOON, NIGHT]) {
    const calm = sky({}, now), windy = sky({ windSpeed: 20 }, now);
    assert.equal(calm.rip, 500);
    assert.equal(windy.rip, 250, 'one step faster');
    assert.deepEqual(windy.wat.slice(0, 2), calm.wat.slice(0, 2), 'the water itself keeps its color');
    assert.ok(lum(windy.wat[2]) > lum(calm.wat[2]), 'lighter highlights');
    assert.deepEqual({ ...windy, rip: 0, wat: 0 }, { ...calm, rip: 0, wat: 0 }, 'nothing else changes');
    assert.deepEqual(sky({ windSpeed: 14 }, now), calm, 'a breeze is calm');
    assert.deepEqual(sky({ windSpeed: 15 }, now).rip, 250);
  }
  assert.equal(sky({ windSpeed: 20 }, AFTERNOON, { ripple: 'slow' }).rip, 500);
  assert.equal(sky({ windSpeed: 20 }, AFTERNOON, { ripple: 'fast' }).rip, 180);
  assert.deepEqual(sky({ windSpeed: 40 }, AFTERNOON, { ripple: 'off' }), sky({}, AFTERNOON, { ripple: 'off' }), 'still water stays still');
});

test('wide: the sun\'s disc never rests on a diffuser seam; the 64 board\'s sun is untouched', () => {
  // Found in review: on winter afternoons the low sun sat across 63|64 for half an hour, and in February and October across 83|84.
  let moved = 0, seen = 0;
  for (const day of ['2026-12-06', '2026-12-21', '2026-10-20', '2026-02-20', '2026-03-20', '2026-06-21']) {
    for (let now = at(day + 'T17:00:00Z'); now < at(day + 'T17:00:00Z') + 9 * 3600; now += 60) {
      const a = sky({}, now), b = sky({}, now, { wide: true });
      if (!a.sun) { assert.equal(b.sun, null); continue; }
      seen++;
      assert.ok(!onSeam(b.sun.x + 64), `${day} ${now}: the wide sun at column ${b.sun.x + 64}`);
      assert.ok(Math.abs(b.sun.x - a.sun.x) <= 5, 'moved the least it can');
      if (b.gl) assert.equal(b.gl.x, b.sun.x, 'the path stays under the sun');
      if (b.sun.x !== a.sun.x) moved++;
    }
  }
  assert.ok(seen > 1000 && moved > 50, 'the cases above do occur');
});
