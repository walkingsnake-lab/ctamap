'use strict';
// The skyline clock face as draw.js renders it (design spec §14).
const test = require('node:test');
const assert = require('node:assert/strict');
const { render, SKY, boatAt, strikeLevel, clockText } = require('./render');
const { toSkyline } = require('./skyline');
const { measure } = require('./fonts');

const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const PLACE = { lat: 41.8917, lon: -87.590 };
const at = (iso) => Date.parse(iso) / 1000;
const DAY = at('2026-10-31T19:05:00Z');     // 2:05 PM: no boat (the 2:00 sailboat is past)
const NIGHT = at('2026-11-01T02:42:00Z');   // 9:42 PM
function draw(w, now, { ms, warn = null, temp = 52, blink = false, sky } = {}) {
  const skyline = sky !== undefined ? sky : toSkyline({ temp, code: 0, clouds: 5, ...w }, { ...PLACE, now, temp });
  return render({ now, screen: 'clock', bright: 100, warn, skyline }, { screen: 'clock', now, ms: ms != null ? ms : now * 1000, blink });
}
const px = (f, x, y) => hex(f.get(x, y));
const HULLS = ['#c02828', '#2aa05a', '#e8b020', '#e8701c'];   // sailboat decks: red, green, yellow, orange

test('buildings stay black by day and night, apart from windows, roof snow and fog', () => {
  for (const f of [draw({}, DAY), draw({}, NIGHT)]) {
    for (let y = 0; y <= SKY.SHORE; y++) for (let x = 0; x < 64; x++) {
      if (!SKY.role[y * 64 + x]) continue;
      const c = px(f, x, y);
      const win = SKY.wins.some(([wx, wy]) => wx === x && wy === y);
      const wheel = SKY.legs.some(([a, b]) => a === x && b === y) || SKY.rim.some(([a, b]) => a === x && b === y)
        || (y === SKY.bar[1] && x >= SKY.bar[0] && x < SKY.bar[0] + SKY.bar[2]) || (x >= 31 && x <= 32 && y >= 16 && y <= 17) || (y === SKY.SHORE && x >= 24 && x <= 39);
      const beacon = (x === 51 || x === 54) && y === 4;
      if (!win && !wheel && !beacon) assert.equal(c, '#000000', `building pixel ${x},${y} lit ${c}`);
    }
  }
});

test('the sky row colors follow the payload stops', () => {
  const sky = { ...toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: DAY, temp: 52 }), sun: null, gl: null, sky: [[0, '#000000'], [25, '#646464']] };
  const f = draw({}, DAY, { sky });
  assert.equal(px(f, 40, 0), '#000000');
  assert.equal(px(f, 40, 5), '#141414');   // 100 * 5/25 = 20
  assert.equal(px(f, 40, 10), '#282828');
});

test('text: temperature bottom left, clock flush right, row 26 left as water', () => {
  const f = draw({}, DAY);
  const cw = measure('small', clockText(DAY));
  let lit = 0;
  for (let y = 27; y <= 31; y++) for (let x = 0; x < measure('small', '52°'); x++) if (px(f, x, y) === '#d8d8d8') lit++;
  assert.ok(lit > 10, 'temperature drawn');
  lit = 0;
  for (let y = 27; y <= 31; y++) for (let x = 64 - cw; x < 64; x++) if (px(f, x, y) === '#d8d8d8') lit++;
  assert.ok(lit > 10, 'clock drawn');
  for (let x = 0; x < 64; x++) assert.notEqual(px(f, x, 26), '#d8d8d8', `no text on row 26 (x ${x})`);
});

test('a watch or warning replaces the temperature; a tornado warning blinks', () => {
  const tor = { kind: 'tor', lvl: 'warning' };
  const on = draw({ code: 95, clouds: 100 }, NIGHT, { warn: tor });
  const off = draw({ code: 95, clouds: 100 }, NIGHT, { warn: tor, blink: true });
  const reds = (f) => { let n = 0; for (let y = 27; y <= 31; y++) for (let x = 0; x < 40; x++) if (px(f, x, y) === '#ff2020') n++; return n; };
  assert.ok(reds(on) > 20);
  assert.equal(reds(off), 0);
  const watch = draw({}, DAY, { warn: { kind: 'svr', lvl: 'watch' } });
  let yellow = 0, white = 0;
  for (let y = 27; y <= 31; y++) for (let x = 0; x < 36; x++) { const c = px(watch, x, y); if (c === '#ffd800') yellow++; if (c === '#d8d8d8') white++; }
  assert.ok(yellow > 20);
  assert.equal(white, 0, 'no temperature under the watch label');
});

test('fog: the antennas fade with height like the roofs under them', () => {
  const f = draw({ code: 45, clouds: 100 }, DAY);
  for (const [x, t, roof] of SKY.ants) {
    const roofTop = f.get(x, roof)[0], ant = f.get(x, roof - 1)[0], tip = f.get(x, t)[0];
    assert.ok(ant > 0, `antenna at ${x} faded, not black`);
    assert.ok(Math.abs(ant - roofTop) <= 12, `antenna at ${x} close to the roof under it (${ant} vs ${roofTop})`);
    assert.ok(tip >= ant, `antenna at ${x} lighter toward its tip`);
  }
  const clear = draw({}, DAY);
  for (const [x, t] of SKY.ants) assert.equal(px(clear, x, t), '#000000', 'clear: antennas stay black');
});

test('highlights and the glitter path stay off the text and its 1 px margin', () => {
  for (const now of [DAY, at('2026-09-20T23:20:00Z')]) {          // midday; a sunset with the path
    const sky = toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now, temp: 52 });
    const water = hex(sky.wat[0].match(/\w\w/g).map((v) => parseInt(v, 16)));
    for (let ms = now * 1000; ms < now * 1000 + 8000; ms += 200) {
      const f = draw({}, now, { ms, sky: { ...sky, boats: 0 } });
      const lw = measure('small', '52°'), rx = 63 - measure('small', clockText(now));
      // x == lw and x == rx are the margin columns: only the plain water there.
      for (let y = 27; y <= 31; y++) for (const x of [lw, rx]) assert.equal(px(f, x, y), water, `highlight in the margin at ${x},${y}`);
    }
  }
});

test('water: one solid color, highlights only ever between it and the highlight color', () => {
  const sky = { ...toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: NIGHT, temp: 52 }), boats: 0 };
  const [base, hi] = [sky.wat[0], sky.wat[2]].map((c) => c.match(/\w\w/g).map((v) => parseInt(v, 16)));
  let lit = 0;
  for (let ms = NIGHT * 1000; ms < NIGHT * 1000 + 6000; ms += 300) {
    const f = draw({}, NIGHT, { ms, sky: { ...sky, temp: null } });
    for (let y = 26; y < 32; y++) for (let x = 0; x < 64; x++) {
      if (y === 26 && x >= 24 && x < 40) continue;                       // the pier's face
      if (x > 63 - measure('small', clockText(NIGHT)) - 1 && y >= 27) continue;   // the clock and its margin
      const c = f.get(x, y), k = (c[2] - base[2]) / (hi[2] - base[2]);
      assert.ok(k >= 0 && k <= 1, `${x},${y} ${hex(c)} outside the water's range`);
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(c[i] - (base[i] + (hi[i] - base[i]) * k)) <= 1, `${x},${y} ${hex(c)} off the water's hue`);
      if (k > 0) lit++;
    }
  }
  assert.ok(lit > 100, `highlights show (${lit})`);
});

test('highlights fade in place: brightness changes far faster than they drift', () => {
  const sky = { ...toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: NIGHT, temp: 52 }), boats: 0, temp: null };
  // Over 400 ms the cells drift at most 400 / 2500 = 0.16 px, yet highlights brighten and dim.
  const rows = (ms) => { const f = draw({}, NIGHT, { ms, sky }); const o = []; for (let y = 27; y < 32; y++) for (let x = 0; x < 40; x++) o.push(f.get(x, y)[2]); return o; };
  const t = NIGHT * 1000 + 1234, a = rows(t), b = rows(t + 400);
  let up = 0, down = 0;
  for (let i = 0; i < a.length; i++) { if (b[i] > a[i] + 2) up++; if (b[i] < a[i] - 2) down++; }
  assert.ok(up + down >= 3, `some highlights change (${up} up, ${down} down)`);
});

test('night: windows lit to the payload level, beacons pulse but never go dark, the wheel turns smoothly', () => {
  const f = draw({}, NIGHT);
  const lit = SKY.wins.filter(([x, y]) => px(f, x, y) !== '#000000').length;
  assert.ok(lit > SKY.wins.length * 0.3 && lit < SKY.wins.length * 0.6, `${lit} of ${SKY.wins.length} windows`);
  const beacon = (ms) => draw({}, NIGHT, { ms }).get(51, 4);
  for (let ms = 0; ms < 4000; ms += 250) assert.ok(beacon(NIGHT * 1000 + ms)[0] >= 0x40, 'beacon stays at least dark red');
  const rim = SKY.rim.map(([x, y]) => px(f, x, y));
  assert.ok(new Set(rim).size > 8, 'rainbow around the rim');
  // Smooth: one turn every 30 s is 12 degrees of hue a second, which moves a
  // channel at most 255 * 0.9 * 0.7 / 60 * 12 (about 32) levels; a jump past
  // that would mean the rim stepped rather than turned.
  const g = draw({}, NIGHT, { ms: NIGHT * 1000 + 1000 });
  let moved = 0;
  for (const [x, y] of SKY.rim) {
    const d = Math.max(...f.get(x, y).map((v, i) => Math.abs(v - g.get(x, y)[i])));
    assert.ok(d <= 33, `rim ${x},${y} jumped ${d} in a second`);
    if (d > 0) moved++;
  }
  assert.ok(moved > SKY.rim.length / 2, 'noticeably turning: most of the rim changes within a second');
});

test('windows: the same set shows at every level, fading up together as `win` rises', () => {
  const sky = toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: NIGHT, temp: 52 });
  const full = draw({}, NIGHT, { sky: { ...sky, win: 100 } });
  const lit = SKY.wins.filter(([x, y]) => px(full, x, y) !== '#000000');
  assert.ok(lit.length > 0 && new Set(lit.map(([x, y]) => px(full, x, y))).size === 2, 'win 100: full dim and bright amber');
  let prev = null;
  for (const win of [30, 50, 70, 100]) {
    const f = draw({}, NIGHT, { sky: { ...sky, win } });
    const on = SKY.wins.filter(([x, y]) => px(f, x, y) !== '#000000');
    assert.equal(on.length, lit.length, `win ${win}: every window of the set shows, none switch on later`);
    const sum = on.reduce((a, [x, y]) => a + f.get(x, y).reduce((p, v) => p + v, 0), 0);
    if (prev != null) assert.ok(sum > prev, `win ${win}: brighter than before`);
    prev = sum;
  }
  const dark = draw({}, NIGHT, { sky: { ...sky, win: 0 } });
  assert.equal(SKY.wins.filter(([x, y]) => px(dark, x, y) !== '#000000').length, 0, 'win 0: every window dark');
});

test('boats: the sailboat on :00 and :30, the speedboat out and back on :15 and :45', () => {
  const q = at('2026-10-31T19:00:00Z') * 1000;
  const h0 = Math.floor(Math.floor(q / 900000) / 2) % 4;     // this crossing's hull color
  assert.deepEqual(boatAt(q), { kind: 'sail', x0: 64, dir: -1, hull: h0 });
  assert.deepEqual(boatAt(q + 8000), { kind: 'sail', x0: 54, dir: -1, hull: h0 });
  assert.equal(boatAt(q + 57000), null, 'across and gone in under a minute');
  assert.deepEqual(boatAt(q + 30 * 60000 + 800), { kind: 'sail', x0: -5, dir: 1, hull: (h0 + 1) % 4 });
  const s = q + 15 * 60000;
  assert.deepEqual(boatAt(s + 1500), { kind: 'speed', x0: 54, dir: -1 });
  assert.equal(boatAt(s + 15000), null, 'turning around off the panel');
  assert.deepEqual(boatAt(s + 13050 + 4000 + 1500), { kind: 'speed', x0: -4, dir: 1 });
  assert.equal(boatAt(s + 40000), null);
  assert.equal(boatAt(q + 5 * 60000), null);
  // Drawn only when the payload allows boats.
  const sky = toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: q / 1000, temp: 52 });
  const hull = (f) => { let n = 0; for (let x = 0; x < 64; x++) if (px(f, x, 25) === HULLS[h0]) n++; return n; };
  assert.equal(hull(draw({}, q / 1000, { ms: q + 20000, sky })), 6);
  assert.equal(hull(draw({}, q / 1000, { ms: q + 20000, sky: { ...sky, boats: 0 } })), 0);
});

test('lightning: about every 20-40 s, rising over 0.15 s and fading by 1.35 s', () => {
  const t0 = NIGHT * 1000;
  const starts = [];
  let prev = 0;
  for (let ms = t0; ms < t0 + 5 * 60000; ms += 100) {
    const lv = strikeLevel(ms);
    assert.ok(lv >= 0 && lv <= 1);
    if (lv > 0 && prev === 0) starts.push(ms);
    prev = lv;
  }
  for (let i = 1; i < starts.length; i++) {
    const gap = (starts[i] - starts[i - 1]) / 1000;
    assert.ok(gap >= 20 && gap <= 40, `gap ${gap} s`);
  }
  // Drawn only in a storm.
  const peak = starts[0] + 150;
  assert.equal(strikeLevel(starts[0] + 1400), 0, 'over within 1.4 s');
  const sum = (f) => { let n = 0; for (let y = 0; y < 10; y++) for (let x = 12; x < 32; x++) if (!SKY.role[y * 64 + x]) n += f.get(x, y).reduce((a, b) => a + b, 0); return n; };
  const storm = toSkyline({ temp: 52, code: 95, clouds: 100 }, { ...PLACE, now: NIGHT, temp: 52 });
  assert.ok(sum(draw({}, NIGHT, { ms: peak, sky: storm })) > sum(draw({}, NIGHT, { ms: starts[0] - 1000, sky: storm })) * 1.2);
  const calm = { ...storm, storm: 0, pcp: null };
  assert.equal(sum(draw({}, NIGHT, { ms: peak, sky: calm })), sum(draw({}, NIGHT, { ms: starts[0] - 1000, sky: calm })));
});

test('rain falls 1 px every 200 ms, past the shore into the water, never over the text', () => {
  const sky = toSkyline({ temp: 52, code: 65, clouds: 100 }, { ...PLACE, now: DAY, temp: 52 });
  const a = draw({}, DAY, { ms: DAY * 1000, sky }), b = draw({}, DAY, { ms: DAY * 1000 + 200, sky });
  let diff = 0;
  for (let y = 0; y <= 25; y++) for (let x = 0; x < 64; x++) if (px(a, x, y) !== px(b, x, y)) diff++;
  assert.ok(diff > 0, 'streaks moved');
  // Against the same moment without rain: some streaks in the water rows, none in the text boxes.
  const lw = measure('small', '52°'), cw = measure('small', clockText(DAY));
  let water = 0;
  for (let t = 0; t < 6000; t += 250) {
    const ms = DAY * 1000 + t, wet = draw({}, DAY, { ms, sky }), dry = draw({}, DAY, { ms, sky: { ...sky, pcp: null } });
    for (let y = 26; y < 32; y++) for (let x = 0; x < 64; x++) {
      if (px(wet, x, y) === px(dry, x, y)) continue;
      water++;
      assert.ok(!(y >= 27 && (x <= lw || x >= 63 - cw)), `rain over the text at ${x},${y}`);
    }
  }
  assert.ok(water > 20, `rain reaches the water (${water} px)`);
});

test('rain glides along its own line: straight down or 45° with the wind, sub-pixel between steps', () => {
  const base = toSkyline({ temp: 52, code: 63, clouds: 100 }, { ...PLACE, now: DAY, temp: 52 });
  const t0 = DAY * 1000;                                   // a multiple of 200 ms
  for (const sl of [0, 1, -1]) {
    for (let i = 0; i < 6; i++) {
      // One drop at a time (n: 1 draws drop 0; seed the clock so drops differ).
      const sky = { ...base, sun: null, gl: null, boats: 0, pcp: { k: 'r', n: 1, sl } };
      const drop = (ms) => {
        const a = draw({}, DAY, { ms, sky }), b = draw({}, DAY, { ms, sky: { ...sky, pcp: null } });
        const out = [];
        for (let y = 0; y <= 25; y++) for (let x = 0; x < 64; x++) if (px(a, x, y) !== px(b, x, y)) out.push([x, y]);
        return out;
      };
      const t = t0 + i * 5000;
      const f0 = drop(t), half = drop(t + 100), f1 = drop(t + 200);
      for (const pxs of [f0, half, f1]) {
        const key = ([x, y]) => (sl === 0 ? x : ((x - sl * y) % 64 + 64) % 64);
        assert.equal(new Set(pxs.map(key)).size <= 1, true, `sl ${sl}: pixels off the line ${JSON.stringify(pxs)}`);
      }
      assert.notDeepEqual(JSON.stringify(half), JSON.stringify(f0) + 'x');
      // A full step later the head has moved one pixel along the line.
      if (f0.length >= 2 && f1.length >= 2) {
        const head = (pxs) => pxs.reduce((m, p) => (p[1] > m[1] ? p : m));
        const [h0, h1] = [head(f0), head(f1)];
        if (h1[1] > h0[1]) assert.deepEqual([((h1[0] - h0[0]) % 64 + 64) % 64, h1[1] - h0[1]], [(sl + 64) % 64, 1]);
      }
    }
  }
  // Sub-pixel: halfway between steps the streak differs from both ends.
  const sky = { ...base, sun: null, gl: null, boats: 0 };
  const a = draw({}, DAY, { ms: t0, sky }), h = draw({}, DAY, { ms: t0 + 100, sky }), b = draw({}, DAY, { ms: t0 + 200, sky });
  assert.notDeepEqual([...h.px], [...a.px]); assert.notDeepEqual([...h.px], [...b.px]);
});

test('motion settings: a still wheel, still ripples, steady stars; rain speed', () => {
  const night = toSkyline({ temp: 52, code: 0, clouds: 0 }, { ...PLACE, now: NIGHT, temp: 52 });
  const rim = (sky, ms) => SKY.rim.map(([x, y]) => px(draw({}, NIGHT, { ms, sky }), x, y)).join();
  const t = NIGHT * 1000;
  assert.equal(rim({ ...night, wheel: 0 }, t), rim({ ...night, wheel: 0 }, t + 7000), 'wheel off: still');
  assert.notEqual(rim({ ...night, wheel: 15000 }, t), rim({ ...night, wheel: 15000 }, t + 1000));
  const water = (sky, ms) => { const f = draw({}, NIGHT, { ms, sky }); const o = []; for (let y = 27; y < 32; y++) for (let x = 20; x < 40; x++) o.push(px(f, x, y)); return o.join(); };
  assert.equal(water({ ...night, rip: 0, gl: null }, t), water({ ...night, rip: 0, gl: null }, t + 3000), 'ripples off: still');
  assert.notEqual(water({ ...night, rip: 250, gl: null }, t), water({ ...night, rip: 250, gl: null }, t + 125));
  const stars = (sky, ms) => { const f = draw({}, NIGHT, { ms, sky }); return SKY.stars.map(([x, y]) => px(f, x, y)).join(); };
  assert.equal(stars({ ...night, twk: 0 }, t), stars({ ...night, twk: 0 }, t + 1700), 'twinkle off: steady');
  assert.notEqual(stars(night, t), stars(night, t + 1700));
  // Rain at 400 ms a pixel is halfway at 200 ms where the default is a full step on.
  const rain = toSkyline({ temp: 52, code: 63, clouds: 100 }, { ...PLACE, now: DAY, temp: 52 });
  const r = (fall, ms) => {
    const sky = { ...rain, sun: null, gl: null, boats: 0, fall }, a = draw({}, DAY, { ms, sky }), b = draw({}, DAY, { ms, sky: { ...sky, pcp: null } });
    const out = [];
    for (let y = 0; y <= 25; y++) for (let x = 0; x < 64; x++) if (px(a, x, y) !== px(b, x, y)) out.push(`${x},${y}`);
    return out.join(' ');
  };
  assert.equal(r(400, 200), r(200, 100), "both step 0, halfway");
  assert.notEqual(r(100, 100), r(200, 100));
});

test('no weather yet: a plain night with the clock', () => {
  const f = draw({}, NIGHT, { sky: null });
  assert.equal(px(f, 40, 0), '#000006');
  let lit = 0;
  for (let y = 27; y <= 31; y++) for (let x = 40; x < 64; x++) if (px(f, x, y) === '#d8d8d8') lit++;
  assert.ok(lit > 10);
});

test('clouds: drawn from the strip once it is on hand, gliding 1 px every 4 s, behind the buildings', () => {
  const { stripBytes } = require('./clouds');
  const sky = toSkyline({ temp: 52, code: 3, clouds: 95 }, { ...PLACE, now: DAY, temp: 52 });
  const clouds = { [sky.cl.id]: stripBytes(sky.cl.id) };
  const without = draw({}, DAY, { sky });
  const a = draw({}, DAY, { sky, ms: DAY * 1000 }), b = render({ now: DAY, screen: 'clock', bright: 100, skyline: sky }, { screen: 'clock', now: DAY, ms: DAY * 1000, clouds });
  assert.deepEqual([...a.px], [...without.px], 'no strip yet: plain sky');
  let changed = 0;
  for (let y = 0; y <= 25; y++) for (let x = 0; x < 64; x++) if (px(a, x, y) !== px(b, x, y)) { changed++; assert.equal(SKY.role[y * 64 + x], 0, 'clouds stay behind the buildings'); }
  assert.ok(changed > 300, `deck drawn (${changed} px)`);
  const sky4 = { ...sky, cl: { ...sky.cl, step: 4000 } };
  const later = (ms) => render({ now: DAY, screen: 'clock', bright: 100, skyline: sky4 }, { screen: 'clock', now: DAY, ms, clouds });
  const t0 = Math.floor(DAY / 4) * 4000;
  // After 4 s, column x shows what column x+1 showed (on an open sky row);
  // halfway, each channel sits between the two (sub-pixel glide).
  const c0 = later(t0), c1 = later(t0 + 4000), half = later(t0 + 2000);
  let between = 0;
  for (let x = 0; x < 20; x++) {
    const mast = (X) => SKY.ants.some(([ax, t, roof]) => ax === X && 2 >= t && 2 < roof);
    if (SKY.role[2 * 64 + x] || SKY.role[2 * 64 + x + 1] || mast(x) || mast(x + 1)) continue;
    assert.equal(px(c1, x, 2), px(c0, x + 1, 2));
    const [a, b, h] = [c0.get(x, 2), c0.get(x + 1, 2), half.get(x, 2)];
    for (let k = 0; k < 3; k++) assert.ok(h[k] >= Math.min(a[k], b[k]) && h[k] <= Math.max(a[k], b[k]), `x ${x}: ${h} between ${a} and ${b}`);
    if (px(c0, x, 2) !== px(c0, x + 1, 2) && px(half, x, 2) !== px(c0, x, 2) && px(half, x, 2) !== px(c0, x + 1, 2)) between++;
  }
  assert.ok(between > 0, 'in-between shades halfway');
});

test('cloud drift: still when off, gliding 1 px per step otherwise', () => {
  const { stripBytes } = require('./clouds');
  const base = toSkyline({ temp: 52, code: 2, clouds: 40 }, { ...PLACE, now: DAY, temp: 52 });
  const clouds = { [base.cl.id]: stripBytes(base.cl.id) };
  const at = (step, ms) => render({ now: DAY, screen: 'clock', bright: 100, skyline: { ...base, sun: null, gl: null, boats: 0, cl: { ...base.cl, step } } }, { screen: 'clock', now: DAY, ms, clouds });
  const t0 = Math.floor(DAY / 64) * 64000;
  const sky = (f) => { const out = []; for (let y = 0; y <= 16; y++) for (let x = 0; x < 64; x++) if (!SKY.role[y * 64 + x]) out.push(px(f, x, y)); return out.join(); };
  assert.equal(sky(at(0, t0)), sky(at(0, t0 + 10 * 60000)), 'off: the clouds never move');
  assert.notEqual(sky(at(16000, t0)), sky(at(16000, t0 + 2000)), 'slow: moving between whole pixels');
  assert.notEqual(sky(at(16000, t0)), sky(at(16000, t0 + 16000)), 'slow: a pixel every 16 s');
  assert.notEqual(sky(at(4000, t0)), sky(at(4000, t0 + 4000)), 'normal: a pixel every 4 s');
});

test('skyline crossfade: k 0 draws the old scene, 1 the new, between mixes the two', () => {
  const a = toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: DAY, temp: 52 });
  const b = toSkyline({ temp: 52, code: 63, clouds: 100 }, { ...PLACE, now: DAY, temp: 52 });
  const p = { now: DAY, screen: 'clock', bright: 100, skyline: b };
  const r = (o) => render(p, { screen: 'clock', now: DAY, ms: DAY * 1000, ...o });
  const old = r({ sky: a }), nu = r({});
  assert.deepEqual([...r({ skyFrom: a, skyK: 0 }).px], [...old.px]);
  assert.deepEqual([...r({ skyFrom: a, skyK: 1 }).px], [...nu.px]);
  const mid = r({ skyFrom: a, skyK: 0.5 });
  for (const [x, y] of [[40, 0], [10, 2], [60, 20], [30, 29]]) {
    const [o, n, m] = [old.get(x, y), nu.get(x, y), mid.get(x, y)];
    for (let i = 0; i < 3; i++) assert.equal(m[i], Math.round(o[i] + (n[i] - o[i]) * 0.5), `${x},${y}`);
  }
  // opts.sky draws that skyline in place of the payload's.
  assert.deepEqual([...r({ sky: a }).px], [...render({ ...p, skyline: a }, { screen: 'clock', now: DAY, ms: DAY * 1000 }).px]);
});

test('skyline fader: waits for the strip and for a running fade, fades over 4 s, takes changes at once off screen', () => {
  const { createSkylineFader, SKY_FADE_MS } = require('./render');
  assert.equal(SKY_FADE_MS, 4000);
  const strips = new Set();
  const has = (id) => strips.has(id);
  const A = { st: 'clear', cl: null }, B = { st: 'partly', cl: { id: 'p1' } }, C = { st: 'overcast', cl: { id: 'o1' } };
  const f = createSkylineFader();
  f.set(A, 0, has, true);
  f.tick(0, has);
  assert.deepEqual(f.view(0), { sky: A, skyFrom: null, skyBare: false, skyK: 1 });
  // B's strip isn't here yet: A stays up, and the strip is wanted.
  f.set(B, 1000, has, true);
  f.tick(1000, has);
  assert.equal(f.view(1000).sky, A);
  assert.deepEqual(f.wanted(), ['p1']);
  strips.add('p1');
  f.tick(2000, has);
  let v = f.view(2000);
  assert.equal(v.sky, B); assert.equal(v.skyFrom, A); assert.equal(v.skyK, 0);
  assert.equal(f.view(4000).skyK, 0.5, 'eased: halfway at half time');
  assert.ok(f.view(2500).skyK < 0.125, 'eased in');
  // C arrives mid-fade with its strip on hand: it waits for the fade to end.
  strips.add('o1');
  f.set(C, 3000, has, true);
  f.tick(3000, has);
  assert.equal(f.view(3000).sky, B);
  assert.deepEqual(f.wanted().sort(), ['o1', 'p1']);
  f.tick(2000 + SKY_FADE_MS, has);
  v = f.view(2000 + SKY_FADE_MS);
  assert.equal(v.sky, C); assert.equal(v.skyFrom, B); assert.equal(v.skyK, 0);
  f.tick(20000, has);
  assert.deepEqual(f.view(20000), { sky: C, skyFrom: null, skyBare: false, skyK: 1 });
  // The same skyline again: nothing to do.
  f.set({ ...C }, 21000, has, true);
  f.tick(21000, has);
  assert.equal(f.view(21000).skyFrom, null);
  // Off the clock screen a new skyline is taken at once.
  f.set(B, 22000, has, false);
  f.tick(22000, has);
  assert.deepEqual(f.view(22000), { sky: B, skyFrom: null, skyBare: false, skyK: 1 });
  // A skyline whose strip isn't here: when it arrives, its clouds fade in.
  const D = { st: 'mostly', cl: { id: 'm1' } };
  f.set(D, 23000, has, false);
  f.tick(23000, has);
  assert.equal(f.view(23000).skyFrom, null);
  strips.add('m1');
  f.tick(24000, has);
  v = f.view(26000);
  assert.equal(v.sky, D); assert.equal(v.skyFrom, D); assert.equal(v.skyBare, true); assert.equal(v.skyK, 0.5);
});

// ---- the wide board: the scene on the left panel (wide-spec §6) ----
const { SKYW } = require('./render');
const SEAMS = [43, 44, 63, 64, 83, 84];   // the columns either side of each diffuser seam (P2.5/P3 pairs: 63|64; P4/P5: 43|44 and 83|84)
function drawWide(w, now, { ms, warn = null, temp = 52, sky, bright = 100 } = {}) {
  const skyline = sky !== undefined ? sky : toSkyline({ temp, code: 0, clouds: 5, ...w }, { ...PLACE, now, temp });
  return render({ now, screen: 'clock', bright, warn, skyline, cols: 128 }, { screen: 'clock', now, ms: ms != null ? ms : now * 1000 });
}

test('wide: the 64 scene sits on the left panel and the wheel clears every seam', () => {
  assert.equal(SKYW.O, 0);
  assert.equal(SKYW.CX, 32);
  const wheel = [...SKYW.rim.map(([x]) => x), ...SKYW.legs.map(([x]) => x), SKYW.bar[0], SKYW.bar[0] + SKYW.bar[2] - 1, 24, 39];   // rim, legs, crossbar ends, pier deck ends
  for (const x of wheel) assert.ok(!SEAMS.includes(x), `wheel or pier pixel on seam column ${x}`);
  assert.ok(Math.max(...wheel) < 43, 'the wheel and pier stay left of the 43|44 seam');
});

test('wide: a tower at least 16 rows tall stands across 63|64 and across 83|84', () => {
  for (const x of [63, 64, 83, 84]) assert.ok(SKYW.isB(x, 10), `column ${x} is building at row 10 (16 rows up from the shore)`);
});

test('wide: the sun and moon sit 64 columns right of their 64 spots', () => {
  const lit = (f, want) => { const out = []; for (let y = 0; y <= 25; y++) for (let x = 0; x < 128; x++) if (px(f, x, y) === want) out.push([x, y]); return out; };
  const day = drawWide({}, DAY), sun = lit(day, toSkyline({ temp: 52, code: 0, clouds: 5 }, { ...PLACE, now: DAY, temp: 52 }).sun.c);
  assert.ok(sun.length >= 20, 'the sun is drawn');
  for (const [x, y] of sun) assert.ok(x >= 102 && x <= 108 && y >= 2 && y <= 8, `sun pixel at ${x},${y}`);
  const night = drawWide({}, NIGHT, { sky: { ...toSkyline({ temp: 52, code: 0, clouds: 0 }, { ...PLACE, now: NIGHT, temp: 52 }), moon: { ph: 50, fr: 100 }, stars: 0 } });
  const moon = lit(night, '#a89c70');
  assert.ok(moon.length >= 20, 'the full moon is drawn');
  for (const [x, y] of moon) assert.ok(x >= 102 && x <= 108 && y >= 2 && y <= 8, `moon pixel at ${x},${y}`);
});

test('wide: no star in the moon\'s spot', () => {
  for (const [x, y] of SKYW.stars) assert.ok(!(x > 99 && x < 113 && y < 11), `star at ${x},${y}`);
});

test('64: the scene geometry is unchanged', () => {
  const h = require('node:crypto').createHash('sha1');
  h.update(Buffer.from(SKY.role)); h.update(JSON.stringify([SKY.wins, SKY.stars, SKY.rim, SKY.legs, SKY.bar, SKY.ants]));
  assert.equal(h.digest('hex'), '5f6cfcdd3183f498ee0cfc21df5cba7a015a9aa5');
});

// ---- the wide board's lighthouse (wide-spec §6) ----
const still = (now, extra = {}) => ({ ...toSkyline({ temp: 52, code: 0, clouds: 0 }, { ...PLACE, now, temp: 52 }), rip: 0, twk: 0, wheel: 0, cl: null, ...extra });   // nothing moving

test('wide: the lighthouse stands on columns 92-100, rows 19-27, on a 15 px breakwater on row 28', () => {
  const f = drawWide({}, DAY, { sky: still(DAY) }), water = px(f, 60, 28);
  assert.equal(px(f, 96, 22), '#a4a8b0', 'tower');
  assert.equal(px(f, 96, 19), '#b03028', 'cap');
  assert.equal(px(f, 92, 25), '#b03028', 'a wing\'s roof');
  assert.equal(px(f, 96, 20), '#f2f4f8', 'the lamp row, white by day');
  assert.equal(px(f, 92, 27), '#a4a8b0', 'the base is 9 wide');
  for (let x = 89; x <= 103; x++) assert.equal(px(f, x, 28), '#6a6460', `breakwater at ${x}`);
  assert.equal(px(f, 88, 28), water);
  assert.equal(px(f, 104, 28), water);
  assert.equal(px(f, 96, 29), water, 'nothing under the breakwater');
});

test('wide: at night the tower and roofs go dim and no window is lit behind the lighthouse', () => {
  const f = drawWide({}, NIGHT, { sky: still(NIGHT, { win: 100, lit: 1 }) });
  assert.equal(px(f, 96, 22), '#30323c');
  assert.equal(px(f, 92, 25), '#3a1410');
  for (const [x, y] of SKYW.wins) assert.ok(!(Math.abs(x - 96) <= 7 && y >= 16), `window at ${x},${y}`);
});

test('wide: the sailboat passes behind the lighthouse', () => {
  const q = at('2026-10-31T19:00:00Z');                       // the sailboat sets off from the right; 27.2 s on, its mast is at column 96
  const f = drawWide({}, q, { ms: q * 1000 + 27200, sky: still(q, { boats: 1 }) });
  assert.equal(px(f, 96, 22), '#a4a8b0', 'the tower hides the sail');
  assert.equal(px(f, 98, 23), '#e8ecf0', 'the sail shows beside the tower');
  assert.equal(px(f, 94, 25), '#b03028', 'the wing hides the hull');
});

test('wide: fog fades the lighthouse and snow lies on its roofs', () => {
  const plain = drawWide({}, DAY, { sky: still(DAY) });
  const snow = drawWide({}, DAY, { sky: still(DAY, { roof: '#e0e4ea' }) });
  assert.equal(px(snow, 96, 19), '#e0e4ea', 'snow on the cap');
  assert.equal(px(snow, 92, 25), '#e0e4ea', 'snow on a wing\'s roof');
  assert.equal(px(snow, 96, 22), '#a4a8b0', 'the tower is not snow');
  for (let x = 89; x <= 103; x++) if (x < 92 || x > 100) assert.equal(px(snow, x, 28), '#e0e4ea', 'snow on the breakwater, as on the pier');
  const fog = drawWide({}, DAY, { sky: still(DAY, { fog: '#808890' }) });
  assert.notEqual(px(fog, 96, 19), px(plain, 96, 19), 'the cap (row 19) takes some fog');
  assert.notEqual(px(fog, 96, 19), '#808890', 'but is not lost in it');
  assert.equal(px(fog, 96, 23), px(plain, 96, 23), 'no fog from row 21 down, as on the buildings');
});

test('wide: the lighthouse and breakwater stay clear of the text at its widest', () => {
  const clockW = measure('small', '12:59'), warnW = 8 + 3 + measure('small', 'WARNING');   // the widest clock; a warning tag: icon (8 px at most), gap, word
  assert.ok(103 + 1 < 128 - 1 - clockW, 'right of the breakwater');
  assert.ok(89 - 1 > warnW, 'left of the breakwater');
});

test('64: no lighthouse', () => {
  assert.equal(SKY.light, null);
  const f = draw({}, DAY, { sky: still(DAY) });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) assert.notEqual(px(f, x, y), '#a4a8b0');
});

// ---- the lighthouse's lamp: a beam turning once every 6 s (wide-spec §6) ----
const { beamAt } = require('./render');
const TURN = Math.ceil(NIGHT * 1000 / 6000) * 6000;    // a moment the beam points away
const steps = (a, b) => { const out = []; for (let t = a; t <= b; t += 50) out.push(t); return out; };
const lastLit = (ts, o) => Math.max(...ts.filter((t) => beamAt(TURN + t).side[o] > 0));

test('beam: the lamp rests at 0.2 and flares to 1 on all three pixels as it faces the viewer', () => {
  assert.deepEqual(beamAt(TURN).lamp, [0.2, 0.2, 0.2]);
  assert.deepEqual(beamAt(TURN + 3000).lamp, [1, 1, 1]);
  assert.deepEqual(beamAt(1796584461000 - (1796584461000 % 6000) + 3000).lamp, [1, 1, 1], 'the same at any epoch');
});

test('beam: the left trail is attached to the lamp and goes dark from the far end inward', () => {
  const ts = steps(900, 2400);
  for (const t of ts) {
    const { side } = beamAt(TURN + t);
    assert.ok(side[-2] >= side[-3] && side[-3] >= side[-4], `brightest beside the lamp at ${t} ms`);
    assert.deepEqual([side[2], side[3], side[4]], [0, 0, 0], `nothing on the right at ${t} ms`);
  }
  assert.ok(beamAt(TURN + 1300).side[-4] > 0, 'it reaches 3 px out');
  assert.ok(lastLit(ts, -4) < lastLit(ts, -3) && lastLit(ts, -3) < lastLit(ts, -2), 'the far pixel goes first, the one beside the lamp last');
});

test('beam: the right trail does the same after the flare', () => {
  const ts = steps(3450, 4900);
  for (const t of ts) {
    const { side } = beamAt(TURN + t);
    assert.ok(side[2] >= side[3] && side[3] >= side[4], `brightest beside the lamp at ${t} ms`);
    assert.deepEqual([side[-2], side[-3], side[-4]], [0, 0, 0], `nothing on the left at ${t} ms`);
  }
  assert.ok(beamAt(TURN + 3500).side[4] > 0, 'it reaches 3 px out');
  assert.ok(lastLit(ts, 4) < lastLit(ts, 3) && lastLit(ts, 3) < lastLit(ts, 2), 'the far pixel goes first, the one beside the lamp last');
  assert.equal(beamAt(TURN + 5000).side[2], 0, 'then dark until the next turn');
});

test('beam: the trails stay weaker than the flare on the same pixel', () => {
  const flare = beamAt(TURN + 3000).side;
  assert.deepEqual([flare[2], flare[3], flare[4]], [0.6, 0.35, 0.15]);
  assert.deepEqual([flare[-2], flare[-3], flare[-4]], [0.6, 0.35, 0.15]);
  for (const o of [2, 3, 4]) {
    const trailL = Math.max(...steps(0, 2500).map((t) => beamAt(TURN + t).side[-o]));
    const trailR = Math.max(...steps(3450, 5950).map((t) => beamAt(TURN + t).side[o]));
    assert.ok(trailL > 0 && trailL < flare[-o] && trailR > 0 && trailR < flare[o], `offset ${o}`);
  }
});

test('beam: drawn on the lamp, its row and a reflection 1 px tall and 3 px wide', () => {
  const sky = still(NIGHT, { win: 100, lit: 1 });
  const rest = drawWide({}, NIGHT, { ms: TURN, sky }), face = drawWide({}, NIGHT, { ms: TURN + 3000, sky });
  for (const x of [95, 96, 97]) { assert.equal(px(face, x, 20), '#eef3ff', 'the lamp at full'); assert.notEqual(px(rest, x, 20), '#eef3ff'); }
  for (const x of [93, 94, 98, 99]) assert.notEqual(px(face, x, 20), px(rest, x, 20), `glow beside the lamp at ${x}`);
  for (const x of [95, 96, 97]) assert.notEqual(px(face, x, 29), px(rest, x, 29), `reflection at ${x}`);
  for (const [x, y] of [[94, 29], [98, 29], [95, 30], [96, 30], [97, 30], [96, 28]]) assert.equal(px(face, x, y), px(rest, x, y), `nothing at ${x},${y}`);
});

test('beam: dark by day', () => {
  const sky = still(DAY);
  const a = drawWide({}, DAY, { ms: TURN, sky }), b = drawWide({}, DAY, { ms: TURN + 3000, sky });
  for (let y = 18; y <= 30; y++) for (let x = 88; x <= 104; x++) assert.equal(px(b, x, y), px(a, x, y), `${x},${y}`);
});

test('wide: the sun setting behind the lighthouse stays behind it, and so does its path on the water', () => {
  const sky = still(DAY, { sun: { x: 32, y: 21, c: '#ffd040' }, gl: { x: 32, c: '#ffd080', p: 100 }, rip: 500 });   // the equinox: the sun at column 96
  const f = drawWide({}, DAY, { sky, ms: DAY * 1000 + 3300 });
  assert.equal(px(f, 96, 22), '#a4a8b0', 'the tower, not the sun');
  assert.equal(px(f, 96, 19), '#b03028', 'the cap, not the sun');
  for (let x = 89; x <= 103; x++) assert.equal(px(f, x, 28), '#6a6460', `the breakwater at ${x}, not the path`);
  for (const x of [95, 97]) assert.equal(px(f, x, 19), '#ffd040', 'the sun shows either side of the cap');
});

// ---- sailboats: hull colors by crossing, and under lights at night ----
test('sailboats: the hull color changes with the crossing; red, green, yellow, orange', () => {
  const q = at('2026-10-31T19:00:00Z') * 1000, h0 = boatAt(q).hull;
  const seen = [];
  for (let k = 0; k < 4; k++) {
    const t = q + k * 30 * 60000, b = boatAt(t + 16000);
    assert.equal(b.kind, 'sail');
    assert.equal(b.hull, (h0 + k) % 4, 'the next color each crossing');
    const sky = { ...still(DAY), boats: 1 }, f = draw({}, t / 1000, { ms: t + 16000, sky });
    const deck = b.dir < 0 ? b.x0 + 2 : b.x0 + 3;
    assert.equal(px(f, deck, 25), HULLS[b.hull], `crossing ${k}`);
    seen.push(b.hull);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3]);
  assert.equal(boatAt(q + 15 * 60000 + 1500).hull, undefined, 'the speedboat has none');
});

test('night sailboat: a masthead light, a red bow light heading left and a green one heading right', () => {
  const q = at('2026-11-01T02:00:00Z') * 1000;               // 9:00 PM: heading left
  const sky = still(NIGHT, { win: 100, lit: 1, boats: 0, nb: 1 });
  const left = draw({}, q / 1000, { ms: q + 8000, sky }), b = boatAt(q + 8000);
  assert.deepEqual([b.x0, b.dir], [54, -1]);
  assert.equal(px(left, 56, 21), '#f0f0e0', 'masthead light');
  assert.equal(px(left, 54, 25), '#ff3030', 'port light on the bow');
  assert.equal(px(left, 57, 22), '#2c2e3a', 'the sail is a dim grey');
  assert.notEqual(px(left, 56, 25), HULLS[b.hull], 'the hull is dimmed');
  assert.notEqual(px(left, 56, 25), '#000000');
  const t = q + 30 * 60000 + 16000, right = draw({}, t / 1000, { ms: t, sky }), b2 = boatAt(t);
  assert.deepEqual([b2.x0, b2.dir], [14, 1]);
  assert.equal(px(right, 17, 21), '#f0f0e0', 'masthead light');
  assert.equal(px(right, 19, 25), '#30d060', 'starboard light on the bow');
  // By day: no lights, the white sail.
  const day = draw({}, q / 1000, { ms: q + 8000, sky: still(DAY, { boats: 1 }) });
  assert.equal(px(day, 56, 21), '#e8ecf0');
  assert.equal(px(day, 54, 25), HULLS[b.hull]);
});

test('night: sailboats only, and only when the payload says so', () => {
  const q = at('2026-11-01T02:00:00Z') * 1000, s = q + 15 * 60000 + 1500;      // 9:15 PM: the speedboat's quarter
  const on = still(NIGHT, { win: 100, lit: 1, boats: 0, nb: 1 }), off = still(NIGHT, { win: 100, lit: 1, boats: 0, nb: 0 });
  assert.equal(boatAt(s).kind, 'speed');
  const a = draw({}, s / 1000, { ms: s, sky: on }), c = draw({}, s / 1000, { ms: s, sky: off });
  for (let y = 20; y <= 26; y++) for (let x = 0; x < 64; x++) assert.equal(px(a, x, y), px(c, x, y), `no speedboat at night (${x},${y})`);
  const none = draw({}, q / 1000, { ms: q + 8000, sky: off });
  assert.notEqual(px(none, 56, 21), '#f0f0e0', 'no sailboat without nb');
});

test('beam: the left trail comes up gently, with no flash before it draws in', () => {
  // The owner saw a flash of full glow on the left before the trail went soft: it faded in over a quarter second.
  const ts = steps(0, 2500);
  for (const o of [-2, -3, -4]) {
    let prev = beamAt(TURN).side[o], rise = 0;
    for (const t of ts) { const g = beamAt(TURN + t).side[o]; rise = Math.max(rise, g - prev); prev = g; }
    assert.ok(rise <= 0.03, `offset ${o} brightens by at most 0.03 per 50 ms (was ${rise.toFixed(3)})`);
  }
  assert.ok(beamAt(TURN + 1650).side[-4] > 0.1, 'and still reaches its full strength 3 px out');
});

test('wide: no roof snow inside the lighthouse\'s outline, so nothing lights up beside the lamp', () => {
  // A low roof behind it reaches the lamp's row: its snow showed as two bright pixels right of the lamp (review, Dec 6).
  const roof = '#e0e4ea', plain = drawWide({}, DAY, { sky: still(DAY) }), snow = drawWide({}, DAY, { sky: still(DAY, { roof }) });
  let snowy = 0;
  for (let y = 19; y <= 27; y++) for (let x = 92; x <= 100; x++) {
    if (px(snow, x, y) === roof && px(plain, x, y) === '#000000') snowy++;       // snow on a building pixel, not on the sprite's own roofs
  }
  assert.equal(snowy, 0);
  assert.equal(px(snow, 98, 20), px(plain, 98, 20), 'beside the lamp');
  assert.equal(px(snow, 96, 19), roof, 'the cap keeps its snow');
  assert.ok([...Array(128).keys()].some((x) => px(snow, x, 17) === roof || px(snow, x, 16) === roof), 'roofs elsewhere keep theirs');
});

test('beam: the lamp starts to brighten soon after the left trail shows', () => {
  // The owner wanted the white dot sooner after the leftward glow: it came 1.7 s after.
  const ts = steps(0, 3000);
  const glow = ts.find((t) => beamAt(TURN + t).side[-2] > 0.05), dot = ts.find((t) => beamAt(TURN + t).lamp[0] > 0.2);
  assert.ok(dot - glow >= 800 && dot - glow <= 1250, `the lamp follows the glow by about a second (was ${dot - glow} ms)`);
  const gone = ts.find((t) => t > glow && beamAt(TURN + t).side[-2] === 0);
  assert.ok(gone >= dot, 'and the trail is still there when it does');
});

test('wide: as the lamp comes on at dusk it rests at its day white, and darkens with the night', () => {
  // The unlit lamp row is white by day; a lamp resting dark the moment it came on would cut a dark band across a light tower.
  const dusk = drawWide({}, DAY, { ms: TURN, sky: still(DAY, { lit: 1, win: 0 }) });
  for (const x of [95, 96, 97]) assert.equal(px(dusk, x, 20), '#f2f4f8', `column ${x}`);
  const night = drawWide({}, NIGHT, { ms: TURN, sky: still(NIGHT, { lit: 1, win: 100 }) });
  assert.equal(px(night, 96, 20), '#404249', 'at full night, a fifth of the way from dark to the lamp');
  const face = drawWide({}, DAY, { ms: TURN + 3000, sky: still(DAY, { lit: 1, win: 0 }) });
  assert.equal(px(face, 96, 20), '#eef3ff', 'facing the viewer it is the lamp\'s white at any hour');
});
