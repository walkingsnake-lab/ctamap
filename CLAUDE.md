# CTAMap

Real-time visualization of Chicago CTA train positions using D3.js. Trains animate smoothly along track geometry, with direction inference and phantom jump detection.

This server also backs a **64x32 LED arrivals board** (Adafruit Matrix Portal S3, running the C++ firmware in `firmware-s3/`; an older Matrix Portal M4 runs the frozen CircuitPython firmware in `firmware/`). An S3 can also drive two chained panels, 128x32 (contract "Width"; layouts in `docs/board/wide-spec.md`). The board code lives in `server/board/` and has its own rules; see [LED Board](#led-board-serverboard) below.

## Running the Project

```bash
npm start        # Node.js server on port 3000 (default)
npm run dev      # the same, with the settings in .env (copy .env.example)
npm test         # board tests (node:test)
```

Open `http://localhost:3000` in a browser.

## Architecture

### Server (`server.js`)
Plain Node.js HTTP server (no framework). Polls CTA, processes the trains server-side, pushes them to the browser over SSE, and serves static files.

The map polls CTA **only while someone is watching** (`server/watch-poll.js`): the loop starts when a viewer opens the stream or asks for `/api/trains`, and stops 2 minutes after the last one has gone, dropping the per-train state. The boards share the CTA key's daily limit, and the map is the optional part: around the clock its poll cost 23,040 calls a day. `/health` answers for the process, not for the map's poll (Fly routes the boards' traffic by it).

Each poll (every 30 s) fetches `ttpositions` for every line and runs `processTrains` (`server/train-state.js`): snapping, direction, phantom jumps and holds, on the geometry `server/geo-state.js` builds from the GeoJSON once at startup (`server/track-engine.js` for the geometry, `server/shared-config.js` for the constants). The result goes to every SSE client.

API endpoints:
- `GET /api/trains/stream` — SSE: the processed trains after each poll (and the last one on connect); what the map uses
- `GET /api/trains` — the last processed payload (starts the poll if it isn't running)
- `GET /api/train/<rn>` — ETA data for a specific run number (for live tracking); only for a train on the map (1–4 digits, in the last poll's payload; else 400 / 404, with no CTA call), one shared fetch per run number, cached 5 s
- `GET /api/alerts` — CTA alerts for the map (the shared poller, below; `?mock=1` for a made-up one)
- `GET /api/geojson` — serves `data/cta-lines.geojson`
- `GET /health`, `GET /metrics` (Prometheus text), `GET /api/debug/trains` (per-train state)

### Frontend Modules (load order matters)

The browser only animates what the server sends: it snaps to the track and moves trains along it, but direction, phantom jumps and holds are decided server-side.

| File | Responsibility |
|------|---------------|
| `js/config.js` | Constants, line colors and label helpers (the values shared with the server are copies of `server/shared-config.js`'s) |
| `js/map.js` | SVG init, GeoJSON rendering, D3 line paths |
| `js/path-follow.js` | Track geometry for animation: snapping, walking along segments, junctions (duplicates `server/track-engine.js`'s geometry: keep in sync) |
| `js/trains.js` | Train animation: spawn → animate → retire |
| `js/alerts.js` | Alert labels on the affected lines (polls `/api/alerts`) |
| `js/app.js` | Main loop, the SSE stream, zoom, user interactions |

Scripts are bundled via `build.js` (esbuild) into `dist/bundle.min.js`. Run `npm run build` after editing JS files.

### Data
`data/cta-lines.geojson` — CTA line geometry and station coordinates. Loaded by `server/geo-state.js` for processing and by `map.js` / `path-follow.js` for drawing and animating.

## Key Concepts

**Route codes** — The CTA API uses lowercase names (`red`, `blue`, `brn`); internally the app uses legend codes (`RD`, `BL`, `BR`, etc.). Mapping lives in `server/shared-config.js` `ROUTE_TO_LEGEND`.

**Direction inference** — Trains don't report direction. It is derived server-side (`server/track-engine.js`, called from `server/train-state.js`) via a priority cascade:

1. **Next-station probe** (`directionByNextStation`) — preferred method. Advances the train a short distance (~300m) in both directions from its snapped track position and picks whichever direction gets closer to the reported next station. Reliable on straight segments and at junctions because it follows actual track geometry.

2. **Terminal walk** (`directionByTerminalWalk`) — fallback when next-station is ambiguous (train is at the station, or next station unknown). Walks 9999 degrees in both directions to find the dead-end terminals, then compares terminal latitudes against `LINE_NORTH_DESTS` (e.g. Red→"Howard", Blue→"O'Hare"). Loop lines (OR, PK, BR, GR, PR) only reach one dead-end because the other direction circles through ML segments; the code handles this single-terminal case by comparing the reachable dead-end's latitude to the current position.

3. **Heading fallback** (`directionFromHeading`) — last resort. Converts the CTA API's clockwise-from-north heading to a vector and dot-products it against the current track segment vector. Unreliable for stopped trains.

**`LINE_NORTH_DESTS`** (in `server/shared-config.js`) maps each legend code to the destination substring that identifies the northern terminus — this is the single source of truth for all direction derivation and suspect-backward classification.

**Junction handling** — `findConnectedSegment` selects the next segment when a train crosses a segment boundary. At junctions (e.g. downtown Loop entry) where multiple segments share an endpoint, ties are broken by:
- Preferring the segment whose entry direction best aligns with the arrival direction (continuation heuristic).
- When a `targetLon/targetLat` hint is provided *and* the target is ahead of the junction (dot-product guard), preferring the segment whose exit direction points toward the target. This fixes loop-entry mis-routing where the correct branch requires a sharp turn the arrival heuristic would reject.

**Loop-line complications** — The Chicago downtown Loop is modeled as shared `ML` (multi-line) segments. `buildLineSegments` selects only the ML segments whose `lines` property includes the train's line. On the Loop:
- `directionByTerminalWalk` hits `MAX_ITER` in the loop-bound direction; the single-terminal path handles it.
- When both terminal walks reach the same dead-end (the loop circled back), the code falls back to local segment geometry (`dy/dx` slope), then a short probe walk, to determine which way is north.
- `findConnectedSegment` uses the target hint (set to the next station) to pick the right ML exit segment at loop junctions.

**Phantom jumps** — Known CTA API glitches where a train teleports between specific stations. `server/shared-config.js` `KNOWN_PHANTOM_JUMPS` lists the per-line patterns; `server/train-state.js` checks each update and holds the train's position instead of passing the jump on.

**Animation loop** — After each poll the server pushes the processed trains; the browser moves each train along the track to its new position over 1.5–10 s, longer for longer moves (`CORRECTION_SPEED_KM_PER_MS`, `CORRECTION_MIN_DURATION` / `CORRECTION_MAX_DURATION`). If a position change exceeds 3.9km (`CORRECTION_SNAP_THRESHOLD`) it snaps instead of animates.

**Terminal retirement** — Trains fade out when within 5.5km of their terminus and have been sitting there for 90 seconds (`TERMINUS_HOLD_MS`).

**Train tracking** — Clicking a train zooms in and polls `/api/train/<rn>` for ETA data to display upcoming stops in the label. D3 zoom re-centers on the train each refresh.

## Conventions

- Variable names: `rn` = run number, `rt` = route code, `lon`/`lat`, `legend` = line code
- Train state lives in plain JS objects; D3 selections reference them via `.datum()`
- CSS classes for state: `.selected`, `.dimmed`, `.exiting`, `.retiring`, `.pr-express-active`
- No TypeScript; the only build step is the esbuild bundle (`build.js`). The map has no test suite (manual testing only) apart from `server/watch-poll.test.js`; board code under `server/board/` is tested, see below.

## Branching

PRs use `claude/<feature>-<id>` branch names. Recent work has focused on direction logic (loop/junction handling) and station label display.

## Hardware (`hardware/`)

3D-printed enclosures for the LED board: parametric Python CAD (manifold3d + trimesh) and the STLs generated from it. Not part of the app; excluded from the Docker image. The current case is [`hardware/bar-sleeve-case/`](hardware/bar-sleeve-case/README.md) (build sheet, print settings, assembly). Regenerate STLs from `src/` rather than editing them; check banding changes with `src/layerscan.py`. [`hardware/square-frame/`](hardware/square-frame/README.md) is a separate, personal 64x64 wall frame (CAD, STLs and a browser simulator): it is not a Trackside product and shares only the renderer `bar-sleeve-case/src/rend.py`. Its firmware is [`firmware-frame/`](firmware-frame/README.md), below.

## LED Board (`server/board/`)

The server fetches and formats everything for a 64x32 LED matrix board (or 128x32, two panels: payloads carry `cols: 128`, and screens without a 128 layout draw at 64 on both panels via `widen` in `draw.js` / `draw.cpp`); the board only draws what it receives. Full design: [`docs/board/design-spec.md`](docs/board/design-spec.md). The API contract (endpoints, `/board/update` JSON, radar frame format) is `docs/board/contract.md`: it is the source of truth, and changes to the API must update it in the same PR.

### Boundaries
- All board code goes in `server/board/`. `server.js` gets exactly one hook: requests whose path starts with `/board/` are handed to the board router. Do not add board logic anywhere else.
- Do not modify map code (`js/`, `server/train-state.js`, `server/track-engine.js`, `server/geo-state.js`) for board work. Exception: shared alerts (below).
- The map and the board share one process. Board failures must not take down the map: wrap every board poller and the radar pipeline in try/catch, log, and skip the cycle.

### Shared alerts
- CTA alerts are fetched by one **background poller** (`server/board/cta-alerts.js`, every 3 min, created in `server.js` and passed to `createBoard`) that both `/api/alerts` and the board read. Do not add a second alerts fetch.
- Parse **every** `ImpactedService` in an alert (one alert can cover several lines). The map keeps its existing filter (major or delay); the board blinks a line only for major alerts (`SeverityCSS` `major`, or `MajorAlert`).

### Stack and dependencies
- Plain Node `http`, no framework, same as the map.
- MRMS radar frames are decoded by `server/board/radar-png.js`, a streaming row decoder on Node's built-in `zlib` (pngjs would expand a 7000 × 3500 frame to RGBA: ~150 MB, measured); `radar-mrms.js` streams the GRIB2 files into it (gunzip, then the headers, by hand: no GRIB library). `pngjs` is for writing preview PNGs and for checking the decoder in tests. Do not add `sharp`, canvas, GIS libraries, or a Python sidecar.
- Water masks are generated once per station by `scripts/build-locations.js` (from `scripts/geo-src/lake-michigan.geojson`) into `server/board/locations/<mapid>.json` and committed; no geo processing at runtime. Rebuild after changing `stations.json` or the radar geometry (a test fails if they drift).
- The Fly VM has **256 MB**, shared with the map. Radar processing must stay small: decode only what's needed, crop early, and don't hold full source images between cycles.

### Tests
- Every board formatting rule gets a test using Node's built-in `node:test` (no test framework dependency). `npm test` runs every `server/board/**/*.test.js` (and `server/*.test.js`, the firmware suites). Tests that need g++/clang++, python3 or the NVS generator skip without them locally; CI sets `CI_REQUIRE_ALL=1`, which makes them fail instead (`skipWithout` in `firmware-s3/tests/cxx.js`).
- The router's tests are `index.test.js` plus `index-<topic>.test.js` (firmware, keys, buses, metra, baseball, width, clock, simulator, weather), the renderer's `draw.test.js` plus `draw-<screen>.test.js`; their shared harness and fakes are in `server/board/test-helpers/` (not test files). Put a new test in the file for its topic.
- `npm test` (`scripts/test.js`) runs at least two files at a time: don't sleep a few ms and assume work finished in that time. Await the promise you're waiting for, or use `t.mock.timers`.
- Tests run against **recorded fixtures** in `server/board/fixtures/` (real responses from Train Tracker, CTA alerts, NWS, WeatherAPI, MRMS frames). Tests never hit live APIs and never need API keys.
- When you hit a new real-world case (unknown destination, short-turn, multi-line alert, storm), save the raw response as a fixture and add a test.

### Fonts
- Board fonts are generated: edit `scripts/build-fonts.js`, then run `npm run build-fonts` and `node scripts/preview-fonts.js`. Never hand-edit `server/board/fonts/*.bdf`.
- Custom glyph codepoints live in `server/board/glyphs.js`. Measure and fit text with `server/board/fonts.js`; never estimate widths by character count.
- Previews in `docs/board/previews/` are the visual check for glyph changes; look at them before committing.

### Stations
- `server/board/stations.json` is generated by `node scripts/build-stations.js` from the City of Chicago L stops dataset. Cloud sessions can't reach data.cityofchicago.org; run it on the owner's machine, or pass a saved JSON export as the first argument.
- Header short names come from `shortName()` in `server/board/station-names.js` (full name, then ordinals dropped, then curated), and two-panel names (`wide`) from `wideName()` (full name, then curated); the build fails on any station that still overflows. Without the dataset, a `wide`-only change can be applied to `stations.json` in place (a test checks every entry against `wideName()`).
- `server/board/station-dirs.json` (which way each line's track runs at each station, for the wide board's northbound | southbound split) is generated by `node scripts/build-station-dirs.js` from `data/cta-lines.geojson` and `stations.json`; rebuild it after changing either (a test fails if it drifts).

### State and secrets
- Board state (per-board config, screen/brightness overrides, version counter) is a JSON file on a Fly volume mounted at **`/data`**, never inside the app directory: the static file fallback in `server.js` serves any file under it. Write atomically (temp file + rename).
- Key state by board ID, even with one board. Each physical board has its own ID (firmware `BOARD_ID`); an unknown ID registers itself on its first `/board/update` as a copy of `home` (`store.register`), and the control page adds, copies, names (`label`) and deletes boards (`api/boards`). Anything kept per board in memory (health, test alerts, chrono views) is keyed by ID and cleared by `forget()` when a board is deleted.
- Locally, set `BOARD_STATE_DIR` to any folder (or let it fall back to a temp dir). The board router is `server/board/index.js`; state is `server/board/state.js`.
- Arrivals pipeline: `tracker.js` (Train Tracker cache/poller; a board's update asks it only while the board shows the transit family, and otherwise reads the cache with `peek`: contract "Train Tracker on demand") → `arrivals.js` (`normalize` raw JSON, `format` into rows/ticker, `soonest` for stations with more destinations than rows) → `/board/update` in `index.js`. Buses (design spec §5, contract "Buses"): `bus-tracker.js` (Bus Tracker cache/poller per stop, and the phone's route/direction/stop lookups) → `bus.js` (`normalize`, `busRows`, the `buses` setting's checks) → the `bus` screen's rows on a 64 board, or `formatWideBus` in `arrivals.js` beside the trains on two panels; only for boards whose firmware reports the `bus` capability. Its fixtures in `fixtures/bus/` are written from the API guide, not recorded: replace them once there's a key (`api/raw/bus`). Metra (design spec §5 *Metra*, contract "Metra"): `metra-schedule.js` (Metra's static GTFS, public, read by `zip.js` on Node's zlib; downloaded when a board first needs it, again only when its `published.txt` changes; `departures()` by direction for a station, with `to` for a home stop) → `metra.js` (`metraView`: the payload's `metra` object for the `metra` screen, with station short names in `STATION_SHORT`; destinations are sent whole and `renderMetra` fits them each frame, cut with `CUT`; `stopsByLine` for the phone's picker) → `renderMetra` in `draw.js`; only for boards whose firmware reports the `metra` capability (the S3; `draw.cpp` `render_metra` mirrors it, parity scenarios `metra ...`; `sim?hk=metra` previews it). Realtime is not built (no key): every row is schedule only. Metra's real schedule never goes in the repo: tests use the made-up one in `fixtures/metra/`. Destination short names: `destinations.js`. Made-up trains for photos and video (`api/test` `arrivals`, the maker's page only): `demo-arrivals.js`, which takes `tracker.js`'s place in `update()` while a test asks for it. CTA times: `time.js`. Weather row and auto brightness: `weather.js` (WeatherAPI.com, one fetch per 0.1° grid cell of stations; its condition codes are translated to WMO codes, with finer words for mist/haze/smoke/dust/smog and the `tsnow` icon from its own code); forecast fields (hi/lo, rain chance, 5-day, hourly): `nws-forecast.js` (NWS, laid over WeatherAPI by `withForecast`); warnings: `nws.js`; all use `location-poller.js`. Radar: `radar.js` (poller, crop, levels) on `radar-png.js`; frames from `radar-mrms.js` (NOAA's MRMS SeamlessHSR GRIB2 files on AWS: the product IEM's lcref was made from, identical frames), or when that fails `radar-nws.js` (NWS map service crop of MRMS base reflectivity, colors read back as dBZ; a loop never mixes sources). Baseball: `mlb.js` (MLB schedule poller with the linescore, which games show) with team abbreviations and block colors in `teams.js`; drawn by `renderBaseball` in `draw.js` (layouts `classic`, `logos`, `bands`), mirrored in `firmware/boardlib/draw.py` (`render_baseball`; rolls and logo fetches driven by `player.py` / `app.py`). Team logos: `mlb-logos.js` (owner-uploaded pixel art, resized and cropped only, stored beside the board state; never commit logo art, the repo is public).
- Boards for other people get their own token and control link (`server/board/keys.js`, contract: "Board keys"): `/board/c/<link>/` serves the control page for that board only. Keys live in `board-keys.json`, never in `board-state.json` (the maker's page reads that whole). New control endpoints must decide whether a control link may reach them (`SCOPED_OK` in `index.js`); the default is no.
- Secrets are Fly secrets: `CTA_KEY` (Train Tracker), `CTA_BUS_KEY` (Bus Tracker, a separate key; without it buses are off), `WEATHERAPI_KEY` (weather; without it weather is off), `BOARD_TOKEN`, `BOARD_CONTROL_PATH`, `FIRMWARE_DEPLOY_TOKEN` (CI's beta uploads only). WeatherAPI's free plan requires the credit and disclaimer in the control page's footer; keep them visible on every control page, owner links included. Never commit keys or put them in fixtures (strip `key=` from recorded URLs), and never give one a fallback value in code (`process.env.X || '<key>'` is how the CTA key leaked): `server/no-secrets.test.js` fails on keys in URLs, env fallbacks, long literals for `*_KEY`/`*_TOKEN`/`*_SECRET`, private keys and committed `.env` files. Locally, keys go in `.env` (`npm run dev`; template `.env.example`).

### Verification
- The board's output can't be seen on hardware from here. `server/board/draw.js` is the reference renderer, including both transit views and their animations (digit roll, fades and slides via `createTransitAnimator()`, ticker slide, alert blink): it draws a payload exactly as the board should, runs in both Node and the browser simulator, and the CircuitPython code mirrors it. It has no dependencies; `render.js` binds it to the fonts and icons for Node. Layout and animation changes go there first, with tests in `render.test.js` / `draw.test.js` (other screens: `draw-*.test.js`).
- Check layout changes visually: render fixtures with `render()` and `Frame.toPNG()` and look at the image, or open the live simulator at `/board/<BOARD_CONTROL_PATH>/sim`.
- Board-side CircuitPython is flashed and tested on hardware by the owner; ask for serial logs rather than guessing.

### Firmware (`firmware-s3/`, the S3: current)
- C++ (Arduino) for the Matrix Portal S3; see [`firmware-s3/README.md`](firmware-s3/README.md). It uses the ESP32-HUB75-MatrixPanel-DMA driver because CircuitPython's matrix driver shimmers on the S3 (checked on hardware). Board-side code lives here and in `firmware/`, not in `server/board/`.
- `firmware-s3/ctaboard/src/draw.cpp` was ported from `firmware/boardlib/draw.py` (most names still follow it) and must stay **pixel-identical** to `draw.js`, the reference; don't keep it shaped like the frozen draw.py: `firmware-s3/tests/parity.test.js` (part of `npm test`, needs g++ or clang++) renders every scenario in `firmware/tests/scenarios.js` and compares pixels. Change `draw.js` first, then mirror it in `draw.cpp`; add a scenario for new cases.
- `player.*`, `control.h` and `app.*` were ported from the matching Python files (most names follow them); `sched.h` no longer follows `sched.py` (no gap fitting on the S3). `firmware-s3/tests/app_test.cpp` runs the main loop against a simulated server, clock and buttons (the scenarios of `firmware/tests/test_app.py`); scheduling or connection changes get a test there.
- **Requests run off the draw loop** on the S3: `device::NetWorker` (a FreeRTOS task on core 0) runs one request at a time through `app::Worker`; a job's `work()` touches only its `Board::Flight`, and `land()` applies the answer on the loop. Never touch `player`, the display, or Board state from `work()`. Jobs simply run when due (`sched.h`); there's no fitting requests into animation gaps as on the M4. `app_test.cpp` runs with `SimWorker`; one test covers the no-worker fallback (requests inline, if the task can't start). `device::WifiNet` keeps one HTTPS connection open between requests (keep-alive) and retries once on a new one when it has gone stale.
- Screens are `screen::Screen` (`src/screen.h`) inside the firmware; payload names are converted at the JSON boundary.
- Only `device.cpp` and `ctaboard.ino` include Arduino headers; everything else is plain C++17 so the tests build natively. Keep Python's semantics where the port depends on them: `draw::fdiv`/`draw::fmod_floor` for `//` and `%`, `json::Value::truthy()` for truthiness, `std::optional` for `None`.
- `src/assets.h` (fonts, icons, glyphs) is generated by `node scripts/build-firmware-assets.js`; `src/certs.h` (HTTPS roots) by `node scripts/build-firmware-certs.js`. Never hand-edit them.
- Cloud sessions can't build or flash it (no ESP32 toolchain). The owner builds and uploads with the Arduino IDE and sends serial logs; deliver changes as a PR.
- Settings (WiFi passwords, token, board ID, panel tuning) live in the board's flash (NVS, `src/config.*`). A **setup build** compiles in `firmware-s3/ctaboard/secrets.h` (gitignored; template `secrets.example.h`) and saves it to flash on startup; the **generic build** (no `secrets.h`) reads flash. Only generic builds may be uploaded for OTA: they carry no secrets.
- **OTA updates:** `server/board/firmware.js` stores uploaded builds (`firmware/` beside the board state) with `beta`/`stable` channels; `/board/version` offers `fw` to an S3 per its `fw` setting; the board installs in an animation gap and keeps or rolls back the new build by the trial rules in `src/ota.h` (contract: "Firmware"). The build mark (`BUILD_MARK` in `ctaboard.ino`) is how the server reads an upload's version and kind; keep its format. OTA changes get a test in `app_test.cpp` (board) and `firmware.test.js` / `index-firmware.test.js` (server).
- **WiFi setup without USB:** with no networks saved, after `SETUP_AFTER_MS` (10 min) joining none, after a network just entered fails once, when held at power-on, from the knob menu, or on a knob press at `NO WIFI`, the board opens its own network and a captive setup page (`device::SetupPortal`; page and rules in `config.*`, trigger in `Board::connect`, tested in `app_test.cpp` and `config_test.cpp`). The panel shows the network as a QR code (`draw::render_setup` on `src/qr.h`, which must keep matching the `qrcode` package: `tests/qr.test.js`).
- **Knob menu** (design spec §10): a 2 s hold opens it (`control::Menu`, `Board::do_knob`); it's drawn by `renderMenu` in `draw.js` / `render_menu` in `draw.cpp` (parity scenarios `knob menu`), and its settings go through `POST /board/set` (contract). Anything shown on the page that came from outside (network names) goes through `config::html_escape`.
- **Signed builds:** OTA builds are ECDSA P-256 signed. The private key lives only on the owner's computer and in the `firmware-release` GitHub environment (main only); never generate, print, or commit it here. The public key is `firmware-s3/firmware-signing.pub.pem` and the generated `src/signing_key.h` (`scripts/firmware-key.js`; a test keeps them in step). The server checks signatures on upload (`firmware.js`), the board again before switching slots (`device.cpp Ota::finish`). Tests use throwaway keys.
- **Setting up boards:** the control page's **Set up a board** (Chrome/Edge, Web Serial: esptool-js and qrcode bundled into `dist/setup-tools.min.js` by `build.js` from `server/board/setup-tools-entry.mjs`) and `scripts/setup-board.js` share `server/board/setup-image.js` (settings JSON, the NVS image in JS, byte for byte ESP-IDF's generator, the flash plan, the label); the page flashes `api/firmware/image` (a build's signed boot image + app) or a CI merged image picked from the computer, and its **Update a board over USB** writes a build without the settings partition (`updatePlan`), after reading the board's settings back (`readNvsString`, `checkUpdateTable`). `scripts/setup-board.js` (README, "Setting up a board") flashes the CI merged image up to the app's end (never the 0xFF padding: TinyUF2 sits at 0x410000) with the board's settings as an NVS image (namespace `ctaboard`, key `cfg`) in the NVS partition read from the image's partition table. Its settings JSON must match `config::to_json`'s fields; `firmware-s3/tests/setup-board.test.js` round-trips it through the firmware's reader and decodes the NVS image.
- CI (`.github/workflows/firmware-s3.yml`) compiles the generic build with arduino-cli on every firmware change: the only compile check for `device.cpp` and the `.ino`, since cloud sessions can't build them. Check its run on the PR.

### Firmware (`firmware-frame/`, the square frame: personal, not Trackside)
- Standalone C++ (Arduino) for a Matrix Portal S3 driving one 64x64 panel; see [`firmware-frame/README.md`](firmware-frame/README.md). No server, no OTA, no signing: updates are a USB flash. It shares nothing with `firmware-s3/` and must not touch it, `firmware/` or `server/board/`.
- `hardware/square-frame/simulator/index.html` is the reference. `engine`, `viz` and `clock` are ported from it function for function (float maths), and `firmware-frame/tests/` (part of `npm test`, needs g++ or clang++) runs the simulator's script in Node (`tests/sim.js`, through its `window.__viz` exports) and compares frames within a small tolerance. Change a look in the simulator first, then mirror it.
- Only `src/device.cpp` and `squareframe.ino` include Arduino headers. CI (`.github/workflows/firmware-frame.yml`) is their only compile check; check its run on the PR. The owner flashes and sends serial logs.
- `src/font.h` is generated by `node scripts/build-frame-font.js` (a test keeps it in step). Settings and their defaults live in `squareframe/settings.h`.
- **Control page:** the board serves `firmware-frame/page/index.html` (compiled in as the generated `src/page.h`: `node scripts/build-frame-page.js`, kept in step by a test) at `http://squareframe.local`. Its API (`GET /api/state`, `POST /api/set`, `POST /api/save`; field rules, the saved string and the state JSON) is `src/control.{h,cpp}`, plain C++ tested in `tests/control_test.cpp`; `device.cpp` only wires it to `WebServer`, mDNS and flash (NVS `sqframe`/`cfg`). A new setting gets a field there, a test, and a control on the page. POSTs require the `X-Frame: 1` header; keep that check. `python3 firmware-frame/tests/page_check.py` runs the page in Chrome against the real settings code (not in `npm test`); run it after changing the page.

### Firmware (`firmware/`, the M4: frozen)
- CircuitPython for the Matrix Portal M4 (it also runs on the S3, but shimmers there); see [`firmware/README.md`](firmware/README.md). **Frozen:** it stays working, but new rendering features go only into `firmware-s3/`.
- `firmware/boardlib/draw.py` matches `draw.js` as of the freeze: `firmware/tests/parity.test.js` checks it against every scenario not tagged `s3only`. When a `draw.js` change would break it, tag the affected scenarios `s3only` (see `scenarios.js`) instead of porting the change to `draw.py`.
- **Server changes stay additive** so the frozen M4 keeps working: new payload fields are fine; don't rename, remove, or change the meaning of existing fields or endpoints.
- `firmware/boardlib/assets.py` (fonts, icons, glyphs) is frozen too: it's no longer generated, and the server's fonts and icons may grow past it (the S3 gets the new glyphs). `firmware/tests/assets.test.js` checks that every glyph and icon it has still matches the server's; a scenario that draws a glyph it lacks gets `s3only`.
- Keep firmware Python compatible with CircuitPython: no `typing`, `dataclasses`, `re`, or f-strings; use `jsround()` where draw.js uses `Math.round`. Time zone comes from the payload's `tzo`.
- CircuitPython floats have 22 bits of precision, so epoch times stay integers on the board (`Board.now()` is int seconds) and use `//`, never `/`, `math.floor`, or `math.ceil`, which go through a float. `firmware/tests/test_app.py` checks floor/ceil arguments.
- The board runs `.mpy` files built by `node scripts/build-firmware.js <CircuitPython mpy-cross>` into `firmware/build/` (the M4 can't compile the larger `.py` files itself).
- Build `.mpy` files only from a tree that has everything already merged to main: merge or rebase onto current `origin/main` first (`git fetch origin main`, then check `git merge-base --is-ancestor origin/main HEAD`). A branch cut before another firmware PR merged builds files without that PR's changes, and the board silently runs the old behavior while the server and simulator show the new one.
- Cloud sessions can't download Adafruit's `mpy-cross` (the S3 bucket is blocked), so build it from source: `git clone --depth 1 --branch 9.2.9 https://github.com/adafruit/circuitpython`, `pip install --break-system-packages huffman`, then `make -j8` in `circuitpython/mpy-cross/` (output `build/mpy-cross`; the board runs CircuitPython 9.x, mpy v6.3). Keep the clone outside the repo. Deliver changed `.mpy` files to the owner with the PR; `code.py` goes to the CIRCUITPY root, the rest to `CIRCUITPY/boardlib/`.
- Run tests under a hard timeout (`timeout -k 5 300 npm test`; firmware alone: `python3 -m unittest discover -s firmware/tests -p 'test_*.py'`). Hanging test runs have stalled sessions.
- The board's heap is tight (~130 KB at boot, ~34 KB free once running). Don't allocate per frame: no tuple dict keys (use ints), no caches that grow or get cleared and regrown, no `Response.content` for binary data (read into buffers preallocated at boot, in small chunks). Check `[board] memory` and `largest block` in the owner's serial log after memory-related changes.
- Hardware imports (`displayio`, `rgbmatrix`, `adafruit_esp32spi`, ...) live only in `firmware/boardlib/device.py` and `firmware/boardlib/matrix.py` (the matrix and the fixed buffers, allocated first in `code.py` before the big modules load, so they get contiguous space); everything else takes its hardware as plain objects so `firmware/tests/test_app.py` can run the main loop against a simulated server, clock, and buttons. Scheduling or connection changes get a test there.
