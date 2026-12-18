# Square Frame Firmware Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Standalone C++ firmware that plays the simulator's five visualizers, analog clock and time overlay on a 64x64 panel driven by a Matrix Portal S3.

**Architecture:** A plain C++17 core (`engine`, `viz`, `clock`, `show`) ported function for function from `hardware/square-frame/simulator/index.html`, with one Arduino file (`device.cpp`) for the panel, WiFi, NTP and buttons. Host tests compile the core with g++ and compare its frames with the simulator's own script run in Node.

**Tech Stack:** Arduino ESP32 core 3.3.12, "ESP32 HUB75 LED MATRIX PANEL DMA Display" 3.1.0, C++17, `node:test`, arduino-cli in CI.

**Spec:** `docs/superpowers/specs/2026-12-12-square-frame-firmware-design.md`

## Global Constraints

- Branch `claude/frame-firmware-0612`, cut from PR #621's head. Do not touch `firmware-s3/`, `firmware/`, `server/board/`.
- Only `device.cpp` and `squareframe.ino` include Arduino headers. Everything else is C++17, `float` math, no heap allocation per frame, namespace `frame`.
- Host test flags as Trackside's: `-std=c++17 -O1 -Wall -Wextra -Werror`.
- The simulator is the reference. A visual change goes there first.
- FQBN `esp32:esp32:adafruit_matrixportal_esp32s3:CDCOnBoot=cdc,PartitionScheme=tinyuf2`.
- Panel pins (from `firmware-s3/ctaboard/src/device.cpp`): R1 42, G1 41, B1 40, R2 38, G2 39, B2 37, A 45, B 36, C 48, D 35, E 21, LAT 47, OE 14, CLK 2. Buttons: UP 6, DOWN 7.
- Brightness cap: 1.6 A. Current model as the simulator's: amps = 4 x mean duty.
- No Spotify, no Cover visualizer, no cover palette, no OTA, no signing, no control page (later plan: the board serves its own page; this plan only keeps its settings in one struct).
- Tests run under `timeout -k 5 300`. No secrets committed; `secrets.h` is gitignored and dockerignored.
- Cloud sessions cannot build ESP32 code: the CI run on the PR is the compile check for `device.cpp` and the `.ino`.

## Review Focus

1. **Days of uptime.** A `float` clock loses resolution (8 ms steps after one day) and the animation judders. Expect: as smooth after a month as at boot. Animation time is a `double`; phases are reduced in `double` before the cast to `float`. Test in Task 2.
2. **Time never set** (no WiFi, wrong password, NTP blocked). Expect: visualizers run, clock face skipped, overlay hidden, nothing frozen. Test in Task 5.
3. **A stalled frame** (WiFi join, NTP call) gives a large `dt`. Expect: no jump or burst of particles; `dt` is clamped to 0.05 s as in the simulator. Test in Task 5.
4. **Clock edges:** 12:00 and 00:00 both read "12", minutes keep their leading zero, hands at 11:59:59 do not wrap backwards. Test in Task 3.
5. **Full white** (bring-up pattern, or duty above 1 from additive splats). Expect: output never above the cap from the first frame, not only after the running average catches up. Test in Task 4.

## File Structure

```
firmware-frame/
  README.md
  squareframe/
    squareframe.ino          setup()/loop(), build mark on serial
    secrets.example.h
    settings.h               constants only
    src/engine.{h,cpp}       buffer, noise, rnd, palettes, present()
    src/viz.{h,cpp}          five visualizers
    src/clock.{h,cpp}        analog face, time overlay
    src/font.h               generated: Jersey 20 digits
    src/show.{h,cpp}         rotation, blackout, bring-up, buttons
    src/device.{h,cpp}       Arduino only
  tests/
    cxx.js                   compile helper (pattern of firmware-s3/tests/cxx.js, SRC = ../squareframe/src)
    sim.js                   loads the simulator script in node:vm
    dump.cpp                 CLI: renders a named scene, writes raw floats or bytes to stdout
    engine.test.js  viz.test.js  clock.test.js  present.test.js
    show_test.cpp  show.test.js
scripts/build-frame-font.js  simulator PIXFONTS -> src/font.h
scripts/test.js              add 'firmware-frame/tests/*.test.js' to SUITES
.github/workflows/firmware-frame.yml
.github/workflows/tests.yml  add firmware-frame/** to its path filter if it has one
hardware/square-frame/simulator/index.html   `window.__viz` gains: setPal, setDrift, timeOverlay, setNow, toBytes
```

---

### Task 1: Engine core and the simulator harness

**Files:**
- Create: `firmware-frame/squareframe/src/engine.h`, `engine.cpp`, `firmware-frame/tests/cxx.js`, `sim.js`, `dump.cpp`, `engine.test.js`
- Modify: `scripts/test.js`, `hardware/square-frame/simulator/index.html`

**Interfaces — Produces:**

```cpp
namespace frame {
constexpr int W = 64, H = 64, N = W * H;
extern float fb[N * 3];                       // linear light, 0..1 = LED duty
float hash3(int32_t i, int32_t j, int32_t k); // uint32 wraparound, as Math.imul
float noise(float x, float y, float z);
float fbm(float x, float y, float z, int oct);
void  rnd_reset();                            // seed 1234567
float rnd();
void  clear_fb();  void fade(float k);
void  put(int x, int y, float r, float g, float b);
void  splat(float x, float y, float r, float g, float b);
struct Rgb { float r, g, b; };
enum Pal { kPalNebula, kPalEmber, kPalAurora, kPalOcean, kPalDusk, kPalSpectrum, kPalCount };
void  set_pal(Pal p);  void set_drift(float d);
Rgb   col(float t);
}
```

- `sim.js` exports `loadSim({ now })` → the simulator's `__viz`. It reads the `<script>` body from `index.html`, runs it in `node:vm` with a Proxy-based stand-in for `document`/canvas/`localStorage`, `matchMedia` reporting reduced motion, and a `Date` fixed at `now`.
- Simulator additions on `window.__viz` (no visual change): `setPal(id)`, `setDrift(v)`, `setNow(ms)`, `timeOverlay`, `toBytes(capAmps, blackout)` (the cap/LUT maths of `present` with no canvas, returning a `Uint8Array(N*3)`).
- `dump.cpp`: `dump <scene> [args]` writes `fb` as little-endian float32 (`--bytes`: the presented bytes). Scenes added per task.

- [ ] **Step 1: Write the failing tests** in `engine.test.js`:

```js
test('hash3, noise, fbm match the simulator', ...)   // 200 fixed points incl. negative and >2^16 coords; |diff| <= 1e-5
test('rnd matches the simulator for 1000 draws', ...) // exact after Math.fround
test('col matches for every palette', ...)            // t in [-3, 3] step 0.01, drift 0 and 0.37; |diff| <= 1e-5
test('put ignores out-of-range pixels; splat spreads weight 1', ...)
```

- [ ] **Step 2:** Run `timeout -k 5 300 node --test firmware-frame/tests/engine.test.js`. Expected: FAIL, `engine.h` missing.
- [ ] **Step 3:** Implement `engine.{h,cpp}`, `cxx.js`, `sim.js`, `dump.cpp`, the simulator exports. Palette stops copied from the simulator's `PALS` (not `cover`), converted with `pow(v/255, 2.2)` at startup. `hash3` uses `uint32_t` multiplies and `>>` on unsigned, so it matches `Math.imul` / `>>>`.
- [ ] **Step 4:** Add `'firmware-frame/tests/*.test.js'` to `SUITES` in `scripts/test.js`. Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `Square frame firmware: engine core and simulator harness`.

### Task 2: The five visualizers

**Files:** Create `src/viz.h`, `viz.cpp`, `tests/viz.test.js`. Modify `tests/dump.cpp`.

**Interfaces:**
- Consumes: everything in Task 1.
- Produces:

```cpp
enum Viz { kVizNebula, kVizGalaxy, kVizFlow, kVizWarp, kVizRipples, kVizCount };
void viz_init();                          // rnd_reset(), then stars and each visualizer's state, in the simulator's order
void viz_draw(Viz v, double t, float dt); // writes fb
```

- [ ] **Step 1: Write the failing tests:**

```js
for (const v of ['nebula', 'galaxy', 'flow', 'warp', 'ripples'])
  test(`${v} matches the simulator`, ...)  // 90 frames of dt 0.033 from init, palette nebula, drift 0;
                                           // compare frames 1, 30, 90 after toBytes(99, 0):
                                           // every channel within 3, except at most 0.5% of pixels within 12
test('smooth after a month of uptime', ...) // nebula, warp, ripples at t = 2.6e6 and t + 1/30:
                                            // frames differ, mean abs byte diff < 4 and within 2x of the same pair at t = 10
```

- [ ] **Step 2:** Run. Expected: FAIL, `viz.h` missing.
- [ ] **Step 3:** Port each `VIZ.push({...})` block (`nebula`, `galaxy`, `flow`, `warp`, `ripples`) and `drawStars`. State in fixed arrays sized from the simulator's counts (46 stars, 760 galaxy points, and the counts in the other blocks). `rnd()` is consumed in the simulator's order; the harness shows that order. Where the simulator multiplies `t` into a phase (`t * 0.05`, `sin(p + t * k)`), do the multiply and any wrap in `double`, then cast.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Square frame firmware: visualizers`.

### Task 3: Clock face, time overlay, font

**Files:** Create `scripts/build-frame-font.js`, `src/font.h` (generated), `src/clock.h`, `clock.cpp`, `tests/clock.test.js`. Modify `tests/dump.cpp`.

**Interfaces — Produces:**

```cpp
struct Hms { int h, m; float s; };        // local time, h 0..23
void draw_analog(const Hms& now);         // clears and draws fb; hands 1.8 / 1.1 px, red seconds, colour white (#e6e6e6)
void draw_overlay(const Hms& now);        // Jersey 20 digits over the current fb, 1 px shadow, no border
```

- [ ] **Step 1: Write the failing tests:**

```js
test('font.h is in step with the simulator', ...)   // regenerate to a temp file, compare with the committed one
for (const [h, m, s] of [[10, 8, 37], [0, 0, 0], [12, 0, 0], [23, 59, 59], [3, 30, 15.5]])
  test(`analog ${h}:${m}:${s} matches`, ...)        // every channel within 2
for (const [h, m] of [[0, 5], [12, 0], [9, 41], [23, 59]])
  test(`overlay ${h}:${m} matches`, ...)            // over a nebula frame; within 2. 0:05 and 12:00 both read "12"
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** `build-frame-font.js` reads `PIXFONTS.jersey20` out of the simulator and writes rows as bitmasks. Port `disc`, `capsule`, `blend`, `lineBits`, `digitMask`, the `analog` block and `timeOverlay`. The mask is rebuilt only when the minute changes (static buffer, no cache map).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Square frame firmware: clock and time overlay`.

### Task 4: present(): brightness cap and gamma

**Files:** Modify `src/engine.h`, `engine.cpp`, `tests/dump.cpp`. Create `tests/present.test.js`.

**Interfaces — Produces:**

```cpp
struct Presenter {
  float lit_avg = 0;
  // Writes N*3 bytes (R,G,B). Returns the scale it applied (1 = uncapped).
  float present(float dt_real, float blackout, float cap_amps, uint8_t* out);
};
```

- [ ] **Step 1: Write the failing tests:**

```js
test('matches the simulator once the average has settled', ...) // nebula frame, cap 1.6 and 99, blackout 0 and 0.2; exact bytes +-1
test('full white is capped on the first frame', ...)            // fb all 1.0, fresh Presenter, cap 1.6: 4 * mean(linear out) <= 1.6
test('duty above 1 counts as 1', ...)                           // fb all 5.0 gives the same bytes as all 1.0
test('black stays black', ...)
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Port `present`: 1025-entry LUT `round(pow(i/1024, 1/2.2) * 255)`, running average `lit_avg += (mean - lit_avg) * min(1, dt*3)`, blackout factor `1 - blackout/0.35`. One difference from the simulator, for Review Focus 5: the scale uses `max(4 * mean, 4 * lit_avg)`, so a sudden bright frame is capped at once.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Square frame firmware: brightness cap and gamma`.

### Task 5: show: what plays when

**Files:** Create `squareframe/settings.h`, `src/show.h`, `show.cpp`, `tests/show_test.cpp`, `tests/show.test.js`.

**Interfaces:**
- Consumes: `viz_init`, `viz_draw`, `draw_analog`, `draw_overlay`, `set_pal`, `set_drift`, `Presenter`.
- Produces:

```cpp
// settings.h
struct Settings {                       // what the later control page will change; show reads it every frame
  float cap_amps = 1.6f;
  float view_seconds = 600, pal_seconds = 120;
  bool  overlay = false;
  bool  rotate = true;                  // false: stay on the current view
};
constexpr float kBlackout = 0.35f, kDriftRate = 0.012f, kMaxDt = 0.05f;
constexpr bool  kClkPhase = false;  constexpr int kColorOrder = 0;   // panel tuning, set at bring-up

// show.h
struct Input { bool up = false, down = false; bool time_ok = false; Hms now{}; };
enum Mode { kModeRun, kModeBringUp };
struct Show {
  Show(Mode m, Settings* s);                                // s outlives Show; changes apply on the next frame
  void step(float dt_real, const Input& in, uint8_t* out);  // one frame into out[N*3]
  int  view() const;                                        // 0..4 visualizers, 5 = clock
  bool overlay() const;
  int  pattern() const;                                     // bring-up: 0 red 1 green 2 blue 3 white 4 border 5 sweep
};
```

- [ ] **Step 1: Write the failing tests** (`show_test.cpp`, run by `show.test.js`):

```
rotation: after 600 s the view advances; order nebula, galaxy, flow, warp, ripples, clock, nebula
blackout: for 0.35 s after a switch the frame is dimmer than the frame before it, never brighter
palette: after 120 s the palette advances, wrapping after spectrum
time not set: the clock view is skipped in rotation and by UP; overlay() stays false even after DOWN
time set later: the clock view appears in the next rotation
UP edge: one press = one view, holding does not repeat
DOWN edge: toggles overlay; overlay is not drawn on the clock view
stall: step(5.0f, ...) moves animation time by 0.05 s, but counts 5 s toward rotation
bring-up: UP steps patterns 0..5 and wraps; white pattern output obeys cap_amps on the first frame
settings: changing view_seconds, cap_amps or rotate between steps takes effect on the next step; DOWN flips settings->overlay
```

- [ ] **Step 2:** Run `timeout -k 5 300 node --test firmware-frame/tests/show.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement `Show`. Animation time is a `double` advanced by the clamped `dt`; drift advances by `dt * kDriftRate`. Sweep pattern: one lit row and one lit column moving one pixel every 50 ms.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Square frame firmware: rotation, buttons and bring-up mode`.

### Task 6: Device layer, sketch, CI, README

**Files:** Create `src/device.h`, `device.cpp`, `squareframe/squareframe.ino`, `secrets.example.h`, `firmware-frame/README.md`, `.github/workflows/firmware-frame.yml`. Modify `.gitignore`, `.dockerignore`, `CLAUDE.md` (one paragraph under Firmware), `hardware/square-frame/README.md` (link).

**Interfaces — Consumes:** `Show`, `Input`, `Hms`, `Settings` (one static instance in the sketch).

```cpp
// device.h (no Arduino types in the header)
namespace frame::device {
void  begin();                 // serial, buttons, panel 64x64 with E = 21, driver brightness full (the cap is in present())
bool  up_held();
void  show(const uint8_t* rgb);              // N*3 bytes to the panel, double-buffered flip
Input read_input();                          // debounced edges, local time via getLocalTime with 0 ms wait
void  net_begin();                           // WiFi from secrets.h if present, configTzTime(TZ, "pool.ntp.org"); never blocks the loop
float frame_seconds();                       // seconds since the last call
}
```

- `secrets.example.h`: `WIFI_SSID`, `WIFI_PASS`, `TZ_POSIX` (default `"CST6CDT,M3.2.0,M11.1.0"`). The sketch includes `secrets.h` with `__has_include`; without it, no WiFi.
- `squareframe.ino`: `setup()` picks `kModeBringUp` when UP is held at power-on; `loop()` is `step` then `show`. Every 10 s serial prints `[frame] <view> <ms per frame> ms cap <scale>`. First line: `SQUAREFRAME-BUILD:<git describe or "dev">`.
- `firmware-frame.yml`: on `firmware-frame/**` and itself, push to main and pull requests; installs core 3.3.12 and the HUB75 library 3.1.0 as `firmware-s3.yml` does; `test ! -e firmware-frame/squareframe/secrets.h`; `arduino-cli compile --fqbn "$FQBN" --warnings default --output-dir build firmware-frame/squareframe`; checks the app is under 2097152 bytes; uploads `squareframe.ino.merged.bin` and `squareframe.ino.bin`, 90 days. No publish job, no secrets.
- `README.md`: Arduino IDE settings, copying `secrets.example.h`, flashing, the bring-up checklist (each pattern and what a wrong colour order, clock phase or E line looks like, measuring full-white current and setting `cap_amps`, the 2 h heat test from the project notes), and what to send back (serial log, a photo per pattern, the measured current, ms per frame for each view).

- [ ] **Step 1:** Write the files above.
- [ ] **Step 2:** Run `timeout -k 5 300 npm test`. Expected: PASS, including `server/no-secrets.test.js`.
- [ ] **Step 3:** Syntax-check the device layer on the host: `g++ -std=c++17 -fsyntax-only` on every `src/*.cpp` except `device.cpp`; for `device.cpp` and the `.ino`, the CI run is the check.
- [ ] **Step 4:** Commit: `Square frame firmware: device layer, sketch, CI and build notes`.
- [ ] **Step 5:** Push the branch, open a PR based on `claude/square-frame-01G1n` (or `main` once #621 has merged), and confirm the `firmware-frame` workflow compiles. Fix what it reports.

## After the plan

Hardware steps are Jake's: flash, run bring-up, send the serial log and frame times. If Nebula is slower than 33 ms per frame, the spec's fallback (noise field at a lower rate, blended) is a follow-up change, not part of this plan.
