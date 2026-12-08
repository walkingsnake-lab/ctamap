# Wide Skyline Lighthouse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the 128 board, move the skyline scene onto the left panel, add a lighthouse with a turning lamp on the right panel, move the sun and moon there, and give the boats and water more life on both widths.

**Architecture:** `server/board/draw.js` is the reference renderer; every drawing change lands there first with a unit test, then is mirrored in `firmware-s3/ctaboard/src/draw.cpp`, which `firmware-s3/tests/parity.test.js` compares pixel for pixel on every scenario in `firmware/tests/scenarios.js`. `server/board/skyline.js` turns weather and the sun into the payload's `skyline` object; it gains a board-width flag, a night-boat field and a wind rule.

**Tech Stack:** Node (built-in `node:test`), C++17 (native test build with g++ or clang++), no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-wide-skyline-lighthouse-design.md`

## Global Constraints

- Change `draw.js` first, then mirror it in `draw.cpp`; the two must stay pixel-identical. No `Math.sin`, `cos`, `atan2` or random in skyline drawing: plain arithmetic, `wave`, `sstep01` and the integer hash `ih` only.
- The 64 board's scene geometry (`SKY`) does not change. Only hull colours, night sailboats and windy water reach it.
- Server changes are additive: no existing payload field is renamed, removed or changes meaning. `skyline.boats` keeps meaning daytime boats.
- Every skyline scenario is tagged `s3only`; nothing is ported to `firmware/boardlib/draw.py`.
- Run tests under a hard timeout: `timeout -k 5 300 npm test`. A single file: `timeout -k 5 120 node --test <file>`.
- API changes update `docs/board/contract.md` in the same commit.
- Nothing runs on hardware from a session. The PR says what is unseen on a panel.
- Branch `claude/wide-skyline-lighthouse-01G1n`; the owner merges.

## Review Focus

1. **Beam phase at the wrap and with epoch-sized `ms`.** `ms % 6000` near 0, 5999 and at `ms` around 1.8e12 must give the same pixels in JS and C++ (Task 3, parity scenario `wide skyline beam` includes those times).
2. **The sun setting behind the lighthouse** (equinox, x about 96): the lighthouse must stay drawn over the disc and the glitter path, never the reverse (Task 4 test).
3. **A dimmed or crossfading wide skyline** (`bright: 40`, `skyFrom` / `skyK`): the lighthouse, breakwater and lamp must dim and fade with the rest, not sit at full brightness (Task 2 adds `wide skyline lighthouse dimmed`; `wide skyline crossfade clear to rain` already exists and picks the lighthouse up).
4. **The widest warning text beside the breakwater** (`skyline widest text`): no breakwater, reflection or lighthouse pixel inside the text boxes or their 1 px margin (Task 2 test).
5. **Firmware in the field with the new payload**: `boats` must stay 0 at night and the new field must be ignorable, so an old board draws no bright daytime boat after dark (Task 5 server test).

---

### Task 1: Wide scene on the left panel, filler on the right, sun and moon offset

**Files:**
- Modify: `server/board/draw.js` (`buildSky`, `SKYW`, `renderSkyline`)
- Modify: `firmware-s3/ctaboard/src/draw.cpp` (`sky::Geometry`, `sky::WIDE_EXTRA`, `sky::build`, `render_skyline`)
- Test: `server/board/skyline-draw.test.js`

**Interfaces:**
- Produces: `buildSky(cfg)` takes `cfg.SX` (default `cfg.O`) and returns it as `K.SX`: the x offset for the sun, the moon, the glitter path (`s.gl.x`) and the moon's star keep-out. `SKYW = buildSky({ W: 128, O: 0, SX: 64, stars: 28, ants: [], extra: WIDE_EXTRA })`. In C++: `Geometry::SX`.
- Produces: the right-panel outline `[x, width, rows, role]` (role 1 mass, 2 tower), replacing today's list:
  - mass: `[66,5,9] [71,4,7] [75,5,10] [80,3,8] [86,5,7] [91,4,9] [95,5,6] [100,4,8] [104,5,10] [109,4,7] [113,5,9] [118,4,8] [122,6,10]`
  - towers: `[62,5,16] [69,3,12] [76,3,13] [82,4,16] [88,3,11] [102,3,12] [107,4,14] [115,3,13] [120,3,11] [125,3,12]`

- [ ] **Step 1: Write the failing tests** in `skyline-draw.test.js`, rendering with `cols: 128`:

```js
test('wide: the 64 scene sits on the left panel and the wheel clears every seam', () => {
  // SKYW.O === 0, SKYW.CX === 32; no rim, leg or pier-deck pixel on columns 43, 44, 63, 64, 83, 84
});
test('wide: a tower at least 16 rows tall stands across 63|64 and across 83|84', () => {
  // SKYW.isB(x, 10) for x of 63, 64, 83, 84
});
test('wide: the sun and moon sit 64 columns right of their 64 spots', () => {
  // clear day: the sun disc's lit pixels all within x 102-108, rows 2-8; clear night: the moon's likewise; none on the left panel
});
test('wide: no star in the moon\'s spot', () => { /* no SKYW star with 99 < x < 113 and y < 11 */ });
test('64: the scene geometry is unchanged', () => { /* SKY.role, SKY.wins.length, SKY.stars.length, SKY.rim equal a recorded snapshot taken before this change */ });
```

- [ ] **Step 2: Run to verify they fail.** `timeout -k 5 120 node --test server/board/skyline-draw.test.js`. Expected: the four wide tests fail (wheel on 63|64, sun on the left); the 64 snapshot test passes.

- [ ] **Step 3: Implement in `draw.js`.** `buildSky`: `SX`; the moon keep-out `x > 35 + SX && x < 49 + SX`. `renderSkyline`: the sun at `s.sun.x + K.SX`, the moon at `41 + K.SX`, the glitter path test with `K.SX` in place of `O`. Lightning keeps `O`. Replace `SKYW`'s `extra` with the lists above. Update the comments that describe the panorama.

- [ ] **Step 4: Run the draw tests.** Expected: all pass.

- [ ] **Step 5: Mirror in `draw.cpp`** (`Geometry::SX`, `WIDE_EXTRA`, `build`, the three uses in `render_skyline`).

- [ ] **Step 6: Run parity.** `timeout -k 5 300 node --test firmware-s3/tests/parity.test.js`. Expected: PASS, including every `wide skyline ...` scenario.

- [ ] **Step 7: Commit.** `git commit -m "Wide skyline: the scene on the left panel, sun and moon on the right"`

### Task 2: Lighthouse and breakwater

**Files:**
- Modify: `server/board/draw.js`, `firmware-s3/ctaboard/src/draw.cpp`, `firmware/tests/scenarios.js`
- Test: `server/board/skyline-draw.test.js`

**Interfaces:**
- Consumes: `K.SX`, `SKYW` from Task 1.
- Produces: in `draw.js`, `const LIGHT = { x: 96, base: 28, rows: [...] }` (the spec's nine rows) passed as `cfg.light` to `SKYW` and returned as `K.light` (absent on `SKY`); `drawLighthouse(f, K, s, ms, night, fogc)` called from `renderSkyline` right after the boat and before rain or snow. Task 3 adds the lamp inside it. C++: `sky::LIGHT_X`, `sky::LIGHT_BASE`, `sky::LIGHT_ROWS`, `static void draw_lighthouse(...)`.
- Produces: the window keep-out in `buildSky`: no window slot where `cfg.light` is set, `|x - 96| <= 7` and `y >= 16`.

Colours, positions and the snow and fog rules are in the spec's "Lighthouse and breakwater". Fog uses the buildings' factor for the pixel's row (`max(0, min(1, (21 - y) / 18)) * 0.85`). Snow: when `s.roof` is set, every `R` pixel takes it. By day (`s.lit` false) the lamp pixels are `#8a8e96`; at night, until Task 3, `#14161c`.

- [ ] **Step 1: Write the failing tests:**

```js
test('wide: the lighthouse stands on columns 92-100, rows 19-27, on a 15 px breakwater on row 28', () => {
  // day: (96, 22) is #c8ccd4, (92, 25) is #b03028, (96, 19) is #b03028; row 28 columns 89-103 the pier deck's day colour; (88, 28) and (104, 28) are water
});
test('wide: at night the tower and roofs go dim and no window is lit behind the lighthouse', () => {
  // win 100: (96, 22) is #30323c; no SKYW window with |x - 96| <= 7 and y >= 16
});
test('wide: the sailboat passes behind the lighthouse', () => {
  // at the time the sail's column is 96, (96, 22) is still the tower colour
});
test('wide: fog fades the lighthouse and snow lies on its roofs', () => {});
test('wide: nothing of the lighthouse or breakwater is inside the text boxes at their widest', () => {
  // the 'skyline widest text' payload at cols 128: every breakwater and sprite pixel has quiet(x, y) false
});
test('64: no lighthouse', () => { /* SKY.light is undefined; a 64 frame has no #c8ccd4 pixel by day */ });
```

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement in `draw.js`.**
- [ ] **Step 4: Run the draw tests.** Expected: PASS.
- [ ] **Step 5: Add scenarios** in `scenarios.js`, all `s3only`, built with `cols: 128` directly (not through the `wide()` list): `wide skyline lighthouse day`, `... night`, `... fog day`, `... snow night`, `... sailboat behind` (three times across the pass), `... dimmed` (`bright: 40`).
- [ ] **Step 6: Mirror in `draw.cpp`; run parity.** Expected: PASS.
- [ ] **Step 7: Commit.** `git commit -m "Wide skyline: a lighthouse on a short breakwater"`

### Task 3: The lamp's turning beam and its reflection

**Files:**
- Modify: `server/board/draw.js`, `firmware-s3/ctaboard/src/draw.cpp`, `firmware/tests/scenarios.js`
- Test: `server/board/skyline-draw.test.js`

**Interfaces:**
- Consumes: `drawLighthouse` from Task 2.
- Produces: `const BEAM_MS = 6000`; `beamAt(ms)` returning `{ lamp: [l, c, r], side: { '-4': g, ..., '4': g } }` with levels 0-1, exported from `create()` for the tests. C++: `sky::BEAM_MS`, `static void beam_at(double ms, double lamp[3], double side[9])`.

The formulas are the spec's "Lamp at night", copied exactly: phase `s = -8 + 16 * ((ms % 6000) / 6000)`, `face`, the lamp level, the flare `0.6 / 0.35 / 0.15`, the trails `0.32 / 0.22 / 0.12` with their fade-in and length terms, the reflection `0.45 * (level - 0.2) / 0.8` on row 29. `smoothstep(v)` is `sstep01(0, 1, v)`. The lamp runs only while `s.lit`.

- [ ] **Step 1: Write the failing tests:**

```js
test('beam: the lamp rests at 0.2, flares to 1 on all three pixels as it faces the viewer', () => {
  // beamAt(0).lamp deep-equals [0.2, 0.2, 0.2]; beamAt(3000).lamp deep-equals [1, 1, 1]
});
test('beam: the left trail is attached to the lamp and goes dark from the far end inward', () => {
  // over ms 900-2400 in 50 ms steps: side[-2] >= side[-3] >= side[-4] at every step; the last step with side[-4] > 0 comes before the last with side[-3] > 0, which comes before the last with side[-2] > 0; side[2..4] are 0 throughout
});
test('beam: the right trail does the same after the flare', () => { /* ms 3300-4900, mirrored */ });
test('beam: the trails stay weaker than the flare on the same pixel', () => {
  // max over a turn of each trail level (0.32, 0.22, 0.12) < the flare's peak there (0.6, 0.35, 0.15)
});
test('beam: a reflection 1 px tall and 3 px wide on row 29 follows the lamp', () => {
  // at ms 3000 the pixels (95..97, 29) differ from the same frame's at ms 0; (94, 29), (98, 29) and row 30 do not
});
test('beam: dark by day', () => { /* s.lit 0: the frame at ms 0 equals the frame at ms 3000 on rows 19-29, columns 88-104, apart from water highlights (freeze them with rip 0) */ });
```

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement `beamAt` and draw it in `drawLighthouse`.** Side and reflection pixels mix toward `#eef3ff` over whatever is already drawn there.
- [ ] **Step 4: Run the draw tests.** Expected: PASS.
- [ ] **Step 5: Add the scenario** `wide skyline beam`: a clear night at `ms` offsets `0, 1, 900, 1500, 2100, 2600, 3000, 3350, 3900, 4500, 5999` from a base that is a multiple of 6000 near `NIGHT * 1000`, plus the same payload at `ms = 1796584461000` and `1796584461000 + 2999`.
- [ ] **Step 6: Mirror in `draw.cpp`** (use `fmod` on the double `ms`, as the wheel's turn does); **run parity.** Expected: PASS.
- [ ] **Step 7: Commit.** `git commit -m "Wide skyline: the lighthouse's turning lamp"`

### Task 4: The sunset on the right panel

**Files:**
- Modify: `server/board/skyline.js` (`sunShows`, `toSkyline`), `server/board/index.js` (`skylineOf`), `scripts/preview-skyline.js`, `firmware/tests/scenarios.js`, `docs/board/contract.md`
- Test: `server/board/skyline.test.js`, `server/board/index-clock.test.js`, `server/board/skyline-draw.test.js`

**Interfaces:**
- Produces: `toSkyline(w, { ..., wide = false })`. With `wide`, `sunShows(cx, cy, true)` tests the disc against `SKYW` at `cx + 64` (columns 0-127). `sun.x` and `gl.x` stay in 64-scene coordinates; the board adds `SX`.
- Consumes: `SKYW`, `K.SX` (Task 1); the lighthouse's draw order (Task 2).

- [ ] **Step 1: Write the failing tests:**

```js
// skyline.test.js
test('wide: the glitter path is decided against the wide outline', () => {
  // find a time (scan Oct 31 2026 sunset minute by minute) where sunShows differs between widths; assert toSkyline(..., { wide: true }).gl and the 64's differ there, and each matches its own outline
});
// index-clock.test.js
test('a 128 board\'s skyline is built for the wide outline; a 64 board\'s is not', () => {});
// skyline-draw.test.js
test('wide: the sun setting behind the lighthouse stays behind it', () => {
  // a payload with sun { x: 32, y: 21 } and gl { x: 32 }: (96, 22) is the tower colour and row 28 columns 89-103 the breakwater's
});
```

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement** `wide` in `skyline.js`; pass `wide: board.cols === 128` from `skylineOf` (it serves both the payload and the peek's `pv`).
- [ ] **Step 4: Add a wide sheet to `scripts/preview-skyline.js`**: `skyline-wide-states.png` (every kind, day and night) and `skyline-wide-sunsets.png` (Dec 21, Mar 20 and Jun 21, 2026, from sun elevation 10 down to 0 in 2 degree steps). Run it and look at both.
- [ ] **Step 5: Check the outline against the sunsets sheet.** If on any of the three dates the sun shows fewer than 4 pixels at every step from 8 degrees down, lower the tower that hides it to 10 rows (never the 63|64 or 83|84 towers), update Task 1's list in `draw.js` and `draw.cpp`, and regenerate. Record what changed in the commit message.
- [ ] **Step 6: Add scenarios** `wide skyline sunset december`, `... march`, `... june` (one frame each at sun elevation 4), built with `toSkyline(..., { wide: true })`.
- [ ] **Step 7: Run** `skyline.test.js`, `index-clock.test.js`, `skyline-draw.test.js` and parity. Expected: PASS.
- [ ] **Step 8: `contract.md`**: `gl` is decided for the board's width.
- [ ] **Step 9: Commit.** `git commit -m "Wide skyline: the sunset checked against the wide outline"`

### Task 5: Hull colours and night sailboats (both widths)

**Files:**
- Modify: `server/board/draw.js` (`boatAt`, `drawBoat`, `renderSkyline`), `firmware-s3/ctaboard/src/draw.cpp` (`Boat`, `boat_at`, `draw_boat`), `server/board/skyline.js`, `firmware/tests/scenarios.js`, `docs/board/contract.md`
- Test: `server/board/skyline-draw.test.js`, `server/board/skyline.test.js`

**Interfaces:**
- Produces: `boatAt(ms, W)` returns `hull` on sailboats: `Math.floor(q / 2) % 4`, indexing `SK.hulls = [['#c02828', '#7a1818'], ['#2aa05a', '#1a6038'], ['#e8b020', '#8a6814'], ['#e8701c', '#8a4010']]` (deck row, keel row).
- Produces: payload field `skyline.nb`: `1` while night sailboats run. Server rule: `boats` setting on, sun at or below 0 degrees, local time (`tzOffset` from `./time`) from noon up to midnight, the same weather kinds as `boats`, 40 F or warmer.
- Produces: the board draws a boat when `s.boats`, or when `s.nb` and the boat is a sailboat. `drawBoat(f, b, wat, W, night, lit)`: sail `#e8ecf0` mixed to `#2c2e3a` by `night`; hull colours mixed toward 35% of themselves by `night`; when `lit`, the top sail pixel becomes `#f0f0e0` and the bow deck pixel `#ff3030` heading left, `#30d060` heading right.

- [ ] **Step 1: Write the failing tests:**

```js
// skyline-draw.test.js
test('sailboats: the hull colour changes with the crossing; never blue, white or grey', () => {
  // boatAt at four successive sail quarters gives hull 0, 1, 2, 3; the deck pixels drawn are SK.hulls[i][0]
});
test('night sailboat: a masthead light, a red bow light heading left and a green one heading right', () => {});
test('night: no speedboat', () => { /* nb 1, boats 0, at :15: no boat pixel */ });
// skyline.test.js
test('nb: evening only, with the boats setting, dry and 40 F or warmer; boats stays 0 after sunset', () => {
  // 9 PM clear 52 F: { boats: 0, nb: 1 }; 1 AM: nb 0; 9 PM rain: nb 0; 9 PM 35 F: nb 0; boats: false setting: nb 0; 2 PM: { boats: 1, nb: 0 }
});
```

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement** in `draw.js` and `skyline.js`.
- [ ] **Step 4: Run both test files.** Expected: PASS.
- [ ] **Step 5: Add scenarios** `skyline sailboat hulls` (64, four successive sail quarters, one frame each), `skyline night sailboat left`, `skyline night sailboat right`, and `wide skyline night sailboat behind the lighthouse`.
- [ ] **Step 6: Mirror in `draw.cpp`; run parity.** Expected: PASS.
- [ ] **Step 7: `contract.md`**: the `nb` row in the skyline table, and `boats` reworded to say daytime.
- [ ] **Step 8: Commit.** `git commit -m "Skyline: sailboat hull colours and night sailboats"`

### Task 6: Choppier water in wind (server only)

**Files:**
- Modify: `server/board/skyline.js`, `docs/board/contract.md`
- Test: `server/board/skyline.test.js`

**Interfaces:**
- Produces: in `toSkyline`, when `w.windSpeed` is a number of 15 or more and the board's ripple is not off: `rip` one step faster (`1000 -> 500`, `500 -> 250`, `250 -> 180`) and `wat[2]` mixed 35% toward `#ffffff`. Nothing else changes.

- [ ] **Step 1: Write the failing test:**

```js
test('windy: the highlights run a step faster and lighter; off stays off; calm is unchanged', () => {
  // windSpeed 20, ripple normal: rip 250, wat[2] lighter than calm's; ripple off: rip 0 and wat equal to calm's; windSpeed 14: equal to no wind; windSpeed undefined: equal to no wind
});
```

- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `skyline.test.js`. Expected: PASS.
- [ ] **Step 5: `contract.md`**: the `rip` and `wat` rows mention wind.
- [ ] **Step 6: Commit.** `git commit -m "Skyline: choppier water in wind"`

### Task 7: Specs, previews, the whole suite, the PR

**Files:**
- Modify: `docs/board/wide-spec.md` (section 6 *Skyline*, and the Skyline line under section 11), `docs/board/design-spec.md` (section 14: *Boats*, *Water*, a pointer to the wide spec's lighthouse), `docs/board/contract.md` (the wide board's Skyline paragraph near "the panorama"), `docs/board/previews/` (regenerated), `docs/superpowers/specs/2026-12-06-wide-skyline-lighthouse-design.md` (status line)

- [ ] **Step 1: Rewrite the spec sections** from the design doc: what is decided, what was tried and dropped (the side-on pier, pier buildings, brick, the long breakwater, the tall ship, tour boat and dinner cruise, a red lamp), and what is unseen on a panel.
- [ ] **Step 2: Regenerate previews**: `node scripts/preview-skyline.js`. Look at every sheet it writes.
- [ ] **Step 3: Run everything**: `timeout -k 5 300 npm test`. Expected: PASS, no skips that matter (parity needs g++ or clang++).
- [ ] **Step 4: Commit, push, open the PR** with `gh api repos/walkingsnake-lab/ctamap/pulls`. The body lists what changed per width, the new payload field, and the owner's panel checks from the design doc. Check the firmware CI run on the PR.
- [ ] **Step 5: Update the project doc** "128 Board Mockup Decisions" (*Open*: the skyline line) with the decision and the PR number.
