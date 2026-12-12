# Square frame firmware: design (Dec 12, 2026)

Short design for the first firmware of the 64x64 wall frame
(`hardware/square-frame/`). Approved in conversation by Jake on Dec 12:
standalone firmware in its own folder, updates over USB.

## Intent

The frame's visualizers and clock exist only as browser JavaScript
(`hardware/square-frame/simulator/index.html`). This puts them on the
Matrix Portal S3 driving the Waveshare P3 64x64 panel, so the frame works on
the wall by itself. It is a personal build, not a Trackside product.

## Goals

- First light: a bring-up mode that proves the panel, the E address line and
  the supply before anything else is trusted.
- The five standalone visualizers (Nebula, Galaxy, Flow, Warp, Ripples), the
  built-in palettes and the palette drift, looking like the simulator.
- The analog Bauhaus clock (hands 1.8 / 1.1 px) and the Jersey 20 time
  overlay with its 1 px shadow.
- A brightness cap so full white draws at most 1.6 A at the panel.
- Runs with no network. WiFi is used only to set the time.

## Non-goals (this round)

- Spotify, the Cover visualizer and the cover palette.
- Updates over WiFi, signing, the setup portal, the control page, any server
  code. Updates are a USB flash.
- A shared platform layer with Trackside.
- The control page. Decided Dec 12: the board will serve its own page on the
  home WiFi (no Fly server), with settings saved in its flash. That is its
  own plan, after first light. This round only makes room for it: the values
  it will change live in one settings struct, not in constants.

## Anti-goals

- Touching `firmware-s3/`, `firmware/` or `server/board/`, or tripping the
  Trackside firmware CI (`firmware-s3/**` path filter) and its publish job.
- Pulsing to a beat, a mic, a knob, a light sensor.
- Visible shimmer or stutter: a visualizer that cannot hold a steady frame
  rate on the S3 is not done.

## Constraints

- C++ on the ESP32-HUB75-MatrixPanel-DMA driver. CircuitPython shimmers on
  the S3 (`firmware-s3/README.md`).
- Cloud sessions cannot build or flash ESP32 code. Jake builds and flashes
  with the Arduino IDE and sends serial logs; CI is the only compile check.
- The S3 has a single-precision FPU. The simulator computes in doubles, so
  the port uses `float` and cannot be bit-identical to the browser.
- 64x64 needs the E address line: the E jumper on the S3 must reach HUB75
  pin 8 (on the hardware measurement list, not yet confirmed).
- Heat and supply (project notes): PLA softens near 55 C; USB-C gives 3 A at
  most.
- The frame folder is on PR #621, still open. This work branches from that
  PR's head (`claude/square-frame-01G1n`).

## Approaches

1. **Standalone firmware in its own folder (picked).** Fastest route to
   pixels on the panel; Trackside is untouched. Costs: WiFi and time zone
   are set at build time, updates are over USB.
2. **Split Trackside's platform layer and share it.** Would bring the setup
   page, signed updates over WiFi and crash handling. Costs a refactor of
   8,600 lines of working firmware before the frame shows anything, and ties
   a personal build to a product's release path.
3. **Server renders frames, board plays them.** Reuses the simulator code
   as it is. Dead without WiFi and the server, which breaks "works on its
   own".

Jake picked 1: "Standalone firmware, own folder. Updates over USB are fine."

## Design

Decided by Jake: approach 1, USB updates, and (earlier) every item under
Goals about what the frame shows. Everything below is the builder's call
unless marked.

**Layout**

```
firmware-frame/
  README.md                  build, flash, bring-up, what to send back
  squareframe/
    squareframe.ino          setup/loop only
    secrets.example.h        WiFi name, password, time zone (secrets.h is gitignored)
    settings.h               defaults: brightness cap, rotation times, panel tuning
    src/
      engine.{h,cpp}         64x64 linear-light float buffer, noise, palettes, present()
      viz.{h,cpp}            the five visualizers
      clock.{h,cpp}          analog clock, time overlay
      font.h                 Jersey 20 digits, generated
      show.{h,cpp}           what plays when: rotation, fades, bring-up mode
      device.{h,cpp}         panel, WiFi, NTP, buttons (the only Arduino code)
  tests/                     host tests (g++/clang++), run by npm test
```

Only `device.cpp` and the `.ino` include Arduino headers, as in
`firmware-s3/`: everything else is plain C++17 and builds on a computer.

**Toolchain:** the pins Trackside is built and run with: ESP32 core 3.3.12,
"ESP32 HUB75 LED MATRIX PANEL DMA Display" 3.1.0, board
`adafruit_matrixportal_esp32s3` with CDC on boot and the TinyUF2 partitions.
Panel config 64x64, one panel, with the E pin set.

**Rendering:** the simulator's pipeline, ported function for function:
visualizers write a linear-light float buffer; `present()` applies the
brightness cap and gamma and writes 8-bit colour to the driver. The
simulator stays the reference: a visual change goes there first, then here.

**Checking it matches:** the host test runs the simulator's own script in
Node (extracted from `index.html`, with stubs for the page) and the C++
engine side by side, same visualizer, palette and clock time, and compares
the 8-bit frames within a small tolerance (float against double). Random
state uses the simulator's integer generator, so star and particle positions
are identical.

**Bring-up mode** (hold the UP button at power-on): solid red, green, blue,
white at the cap, a one-pixel border and a moving row/column sweep. A wrong
E line shows as the top half repeated in the bottom half. Serial prints the
build, panel config and frame time.

**Brightness cap:** one constant in `settings.h`, a ceiling on the summed
duty of a frame, scaled down frame by frame as the simulator's cap does.
It starts conservative; Jake measures full-white current once and the
constant is set so it reads 1.6 A or less.

**What plays when** (builder's call, not yet discussed with Jake):
visualizers rotate every 10 minutes with the simulator's short blackout
between them; palettes rotate every 120 s as in the simulator; the time
overlay is off by default; the clock face is one stop in the rotation.
UP steps to the next view, DOWN toggles the overlay. All of it is fields of
one `Settings` struct whose defaults are in `settings.h`; `show` reads the
struct each frame, so the later control page can change them while running.

**Time:** NTP after WiFi joins, POSIX time zone string from `secrets.h`
(default Chicago). Until the time is set, the clock face is skipped and the
overlay hidden. WiFi failing never stops the visualizers.

**CI:** a new workflow `firmware-frame.yml`, compile only, on
`firmware-frame/**`; it keeps the merged image as an artifact and has no
signing or publish step. The host tests join `npm test` and skip without a
compiler locally, as Trackside's do.

## Risks

- **Frame rate.** Nebula runs seven octaves of 3D value noise per pixel.
  Whether the S3 holds 30 fps is unknown until it runs on hardware. Serial
  prints frame time; if it falls short, the fallback is rendering the noise
  field at a lower rate and blending between fields, not a different look.
- **Panel unknowns.** Colour order, clock phase and the E line are guesses
  until bring-up. They are constants in `settings.h`.
- **Tolerance hides a real difference.** The parity test compares within a
  tolerance, so a small systematic colour error could pass. Jake's eyes on
  the panel beside the simulator are the final check.

## Left to the builder

File-level structure inside `src/`, the tolerance value, how the Jersey 20
digits are generated, and the test harness for the extracted simulator
script.
