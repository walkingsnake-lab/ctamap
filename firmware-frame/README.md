# Square frame firmware (Matrix Portal S3, 64x64)

Firmware for the personal 64x64 wall frame in
[`hardware/square-frame/`](../hardware/square-frame/README.md): a Waveshare
RGB-Matrix-P3-64x64 driven by an Adafruit Matrix Portal S3. It plays the
simulator's five visualizers (Nebula, Galaxy, Flow, Warp, Ripples), the
analog clock and the time overlay, on its own: no server. WiFi is used only
to set the clock and to serve the control page. It is not a Trackside board and shares no code with
`firmware-s3/`.

**Status: not yet run on hardware.** Everything except `src/device.cpp` and
the sketch is tested on a computer against the simulator; the panel, pins
and frame rate are unproven until the bring-up below.

## How it is put together

- `squareframe/src/engine.*`, `viz.*`, `clock.*` are the simulator's drawing
  code (`hardware/square-frame/simulator/index.html`) ported function for
  function to C++ with `float` maths. **The simulator is the reference:**
  change a look there first, then here. `tests/` runs the simulator's own
  script in Node beside the C++ and compares frames (`npm test`; needs g++
  or clang++).
- `src/show.*` decides what plays when; `settings.h` holds its defaults.
- `src/device.cpp` and `squareframe.ino` are the only Arduino code. Cloud
  sessions can't compile them: the **Frame firmware** workflow on GitHub is
  the compile check, and keeps each build as an artifact.
- `src/font.h` is generated: `node scripts/build-frame-font.js`.

Three deliberate differences from the simulator:

- **Nebula's noise is keyed.** A full Nebula frame took 76 ms on the S3
  (12 fps, measured Dec 13). The two noise values per pixel are now worked
  out for key fields a quarter second apart, a few rows per frame, and each
  frame blends the fields around it; the cloud edge and colour are still
  computed every frame. Against the simulator about 95% of pixels are
  identical and the rest are a code or two off, bar a few at cloud edges.

- **Brightness cap.** The simulator eases the cap in over about a third of a
  second; the board applies it to a bright frame at once, and clamps
  over-driven pixels before scaling, so no frame exceeds the cap.
- **Animation clock.** It starts over at every view switch, and after three
  hours on a view that stays up (behind the same short dip to black as a
  switch). Single-precision maths judders once the clock runs for many
  hours.

## What it does

| | Default | Where |
|---|---|---|
| Views rotate: nebula, galaxy, flow, warp, ripples, clock | every 10 min | `Settings::view_seconds`, `rotate` |
| Time overlay on the visualizers | off | `Settings::overlay` |
| Brightness cap | 1.6 A | `kCapMaxAmps`, `Settings::cap_amps` |
| Palette (17 built-in; it never changes by itself) | Nebula | `Settings::palette` |
| Brightness | 100% | `Settings::brightness` |
| Animation speed | 100% | `Settings::speed` |

- **UP** steps to the next view. **DOWN** turns the time overlay on or off.
- Until the time is set (no `secrets.h`, WiFi down, NTP unreachable) the
  clock view is skipped and the overlay hidden. The visualizers always run.
- Defaults are in `settings.h`; the control page (below) changes them while
  the frame runs.

## Control page

Once WiFi has joined, the board serves a control page on the home network:
**http://squareframe.local** (or the address the serial log prints as
`[frame] control page: http://…`). It picks the view, turns rotation on or
off and sets its minutes, picks the palette from a grid of swatches, turns
the time overlay on or off, slows the animation (three-quarter, half or
quarter speed), sets the brightness, and lowers the brightness
limit.

- Changes show on the frame at once. **Save** stores them in the board's
  flash, so they survive a power cut; the frame starts on the saved view
  (a saved Clock shows Nebula until the time is set, a few seconds after
  WiFi joins).
- **Brightness** (5 to 100%) dims everything evenly. The **brightness
  limit** is separate: a ceiling on the power the panel draws (in amps),
  which only bites on bright frames and can only go down from
  `kCapMaxAmps` (`settings.h`).
- There is no password: anyone on the home WiFi can open it. Requests that
  change something must carry an `X-Frame: 1` header, which the page sends
  and a page on another website cannot, and must be addressed to
  `squareframe.local` or the board's own address.
- Not served in bring-up mode, or in a build without `secrets.h`.
- The page is `page/index.html`, compiled in as `src/page.h`
  (`node scripts/build-frame-page.js` after editing it). Its API is
  `src/control.h`: `GET /api/state`, `POST /api/set`, `POST /api/save`.
- `python3 firmware-frame/tests/page_check.py` drives the page in Chrome
  against a stand-in board that runs the firmware's settings code (needs
  Chrome and Playwright for Python; not part of `npm test`).

## Building and flashing (Arduino IDE)

1. **Arduino IDE 2.x**, set up as for the Trackside board
   ([`firmware-s3/README.md`](../firmware-s3/README.md), "Setting up
   (Arduino IDE)", step 1): the **esp32** boards package by Espressif,
   version **3.3.12**, and the library **ESP32 HUB75 LED MATRIX PANEL DMA
   Display** version **3.1.0** with **Adafruit GFX Library**.
2. **WiFi, for the clock and the control page (optional):** in `firmware-frame/squareframe/`, copy
   `secrets.example.h` to `secrets.h` and fill in the network and time zone.
   `secrets.h` is never committed.
3. **Open** `firmware-frame/squareframe/squareframe.ino`.
4. **Board settings** (Tools menu): Board **Adafruit MatrixPortal ESP32-S3**;
   USB CDC On Boot **Enabled**; Partition Scheme **TinyUF2 8MB**, the default.
5. **Upload:** hold BOOT, tap RESET, release BOOT, pick the port, click
   Upload, then press RESET.
6. **Serial log:** Tools → Serial Monitor at 115200 baud. Every 10 s:
   `[frame] nebula: 55.8 fps, draw 10.2 ms (worst 15.4), cap x1.00, palette 0, wifi joined 192.168.1.20, 61234 bytes free`.
   At start it prints the memory free, whether the board's external RAM was
   found, the panel line, and each change in WiFi's state.

Updates are the same upload again. Each CI run also keeps its build as an
artifact (`squareframe-<commit>`), without WiFi, as a record of what compiled.

## Bring-up (first power-on)

Do this on the bench, before the frame is closed, with the panel fed from
its own lead and a meter in that lead if you have one.

**Hold UP while powering on** (or while pressing RESET), then let go. The
board shows red; each press of UP steps to the next pattern, and the serial
log names it. Nothing rotates in this mode.

| Pattern | Should look like | If not |
|---|---|---|
| 1 Red | The whole panel red | Green or blue instead: change `kColorOrder` in `settings.h` (0 RGB, 1 RBG, 2 GRB, 3 GBR, 4 BRG, 5 BGR) |
| 2 Green | All green | as above |
| 3 Blue | All blue | as above |
| 4 White | All white, clearly dimmed (bring-up caps every pattern at 1 A) | A colour cast: one colour line is not connected |
| 5 Border | A one-pixel white frame on all four edges | **Top half repeated in the bottom half, or only two sides:** the E line isn't reaching the panel. Check the S3's E jumper against HUB75 pin 8 (the project's continuity check) |
| 6 Sweep | One row and one column gliding across, 20 pixels a second | Doubled or ghosted lines, a shifted column, sparkle: set `kClkPhase` to `true` |

Then:

1. **Current.** On pattern 4 (white), read the panel lead's current. The
   cap assumes the panel draws 4 A at full white, and bring-up holds white
   to 1 A on that model, so it should read about 1.0 A. If it reads `I`,
   set `kPanelFullAmps` in `settings.h` to `4 * I` and flash again; the cap
   (`cap_amps`, 1.6 A) is then in real amps. Red, green and blue read about
   the same.
2. **Voltage.** At least 4.75 V at the S3 with white showing.
3. **Frame time.** Power on normally and let each view play (UP steps).
   Note the `draw … ms` for each from the serial log. Above 33 ms the view
   runs below 30 fps; Nebula is the one at risk.
4. **Heat** (once it is in the frame): the project notes' test, two hours of
   white at the cap, diffuser and cavity air within 20 K of the room.

**What to send back:** the serial log from power-on through one pass of all
six views, a photo of each bring-up pattern, the white-pattern current, and
anything that looked different from the simulator.
