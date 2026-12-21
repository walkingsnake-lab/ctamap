# CTA LED Board: Design Spec

Adafruit Matrix Portal driving a 64x32 HUB75 RGB matrix. Decisions from the design sessions of Oct 2–4, 2026. All mocks used made-up train times unless noted.

A wider board (two panels, 128x32) is built (Nov 5, 2026; not yet checked on hardware): [`wide-spec.md`](wide-spec.md).

---

## 1. Hardware

| Item | Notes |
|---|---|
| Panel | 64x32, 4mm pitch, HUB75. Black acrylic diffuser recommended. |
| Controller | **Matrix Portal S3** (C++ firmware in `firmware-s3/`). The first board was a Matrix Portal M4 starter kit (Oct 3, 2026) running CircuitPython; that firmware was retired on Dec 17, 2026. Glyphs are generated (`assets.h`), not PCF fonts. |
| Input | **Phone/web control** (primary, see §10) plus, on the S3, a **knob** (Adafruit 5880 rotary encoder on STEMMA QT; see §10, *Knob*) to switch screens. The built-in UP/DOWN buttons still work where the case leaves them reachable. |
| Power | Kit supply is 5V 2.4A; panel can draw ~4A all-white. See §9. |

---

## 2. Architecture

- **The existing fly.dev server (from the CTA map project) does all fetching and formatting.** The board only draws what it receives.
- The server chooses the layout (row count, alerts, destination rows vs. chronological transit view) and sends compact JSON plus small indexed images (radar frames, ~2 KB each).
- Optional shared token on board endpoints (`BOARD_TOKEN` Fly secret) to keep randoms off the CTA quota.

### Minimal animation
Requests run on the other core (see *Scheduler*), so no animation pauses for the network. The list below is the whole set of animations:
- **Per-digit roll** when an arrival time changes, and the same roll for the **header clock** (transit, ticker) and the radar's **current time** at each minute. Only the changed digits move while the clock keeps its shape; a width change (`9:59`→`10:00`) rolls the whole clock. Nothing rolls across a screen change. The radar's frame time doesn't roll. Clock minute rollovers count as animations for the scheduler. Reference: `createNumRoller()` in `server/board/draw.js`.
- The big overnight and no-games clocks roll too, and so do current-conditions numbers when a new payload changes them: the weather strip's temperature, and on the weather screen the big temperature, feels-like, high/low, rain chance, and the top bar's temperature. Forecast columns and the radar corner don't.
- **Transit transitions:** a departing train fades out in place, the next time eases to amber, and rows fade in/out and slide (all under 1.2 s, at the same moments as digit rolls).
- **Screen change (S3):** a change made with the **knob or the buttons** slides: the new screen pushes the old one's last frame off sideways over 0.45 s (ease in-out), with a 4px unlit gap between them, in the direction of the input (knob: the way it turned; UP comes in from the left, DOWN from the right, wrap included). **Any other change** (the phone, the auto rotation, leaving a status screen) fades: the old frame to black over 125 ms, then the new screen in over 125 ms. A change during a transition starts from the frame on the panel (no snap), and a slide that interrupts one runs in 0.25 s, so presses in a row read as one fast run. Status screens and the chooser itself appear at once, cutting any transition short (a turn should answer immediately). Reference: `slideFrames()` and `fadeFrames()` in `draw.js`, `Board::shown()` in `firmware-s3/ctaboard/src/app.cpp`.
- **Tornado warning pulse** on every screen that shows it (Dec 6, 2026; it blinked 1 s on, 1 s off, which left an empty box on the radar and read as a fault): the color eases from 30% to full and back over 2 s, never off (contract *Warning*). (CTA line alerts are static: see §5.)
- **Ticker page slide**, and the **ticker's fade** between cycles: after the last page the rows fade out (125 ms) and the newest list fades in at page 1 (125 ms); the header stays lit (§6).
- **Radar loop.**
- **Knob chooser slide** (S3; §10, *Knob*): 180 ms per click, only while someone is turning the knob.

No blinking colons and no alert text screens anywhere. Alerts are shown only as indicators (see §5, §6, §7). Scrolling text is avoided by preference, not ruled out: the announce screen's credits roll (and the planned crawl) scroll (§15).

### Scheduler (board main loop)
The board's requests run on a network task on core 0 (beside the WiFi stack) while the loop keeps drawing on core 1 (`device::NetWorker`, `app::Worker`). One request is out at a time; jobs simply run when due, and nothing on the panel waits for them. A request still out after 45 s (`WORK_STUCK_MS`) stops the loop feeding the watchdog, which restarts the board, so a hung TLS read can't leave stale times up forever. The S3 keeps its HTTPS connection open between requests, so most skip the TLS handshake. If the worker fails to start, requests run inline and pause animations while they're out; they aren't fitted into animation gaps.

### Fetch cadence

**Board → server**

| Request | How often | Size |
|---|---|---|
| Settings version check (`/board/version`) | ~every 10 s | a few bytes |
| Combined update (only the shown screen's sections; contract "Sections") | ~every 30 s, or right away when the version changes or a button changes the screen | ~0.5–0.75 KB |
| Radar frame (only while radar is showing) | one new frame every 6 min | ~2 KB |

- The board **counts down locally** from the arrival timestamps, so minutes tick over on time between fetches; fetches only refresh predictions.

**Server → sources** (cached; the board never waits on CTA)

| Source | How often |
|---|---|
| Train Tracker | every 30 s, only while a board is polling |
| CTA alerts | every 2–5 min |
| NWS warnings/watches | every 1–2 min |
| Weather | every 10–15 min |
| MRMS radar | a pass every 20 s, only for locations a board asked about in the last 2 min; one new frame per 6-minute slot |

~2,900 Train Tracker calls/day per station at 30 s, well under CTA's daily limit; multiple boards share the cache.

### Data sources

| Data | Source | Notes |
|---|---|---|
| Train arrivals | CTA Train Tracker API ([docs](https://www.transitchicago.com/developers/ttdocs/)) | Uses `mapid` (one call covers all lines and directions); `destNm`, `rn` (run number), `isApp` (Due), `arrT`. `isDly` intentionally **not** shown. `isSch` (schedule-based) and `isFlt` (possible fault) handling is open. |
| CTA service alerts | CTA Customer Alerts API | **Major alerts only** (CTA severity `major`): no minor delays, planned work, schedule changes, long-term closures, or elevator outages; lines on screen only. Used **only to flag affected lines** (no alert text shown). |
| Weather warnings/watches | NWS alerts for the configured point | Only severe thunderstorm and tornado warnings/watches. Shown as icons/tags only (no alert text). |
| Radar | NOAA **MRMS** seamless hybrid-scan reflectivity (SeamlessHSR) from NOAA's own files on AWS (open data, any use) | Gzipped GRIB2 with a 16-bit PNG inside, a file every 2 min, ~1 min late. Full CONUS frames (7000 × 3500, 0.01°); decoded as a stream, only the rows around the station. The same product (and the same frames) as IEM's `lcref` archive, the source until Nov 2026, so the thresholds and snow levels tuned on it still hold. Do **not** use the raw NEXRAD composite: it shows bird/insect returns on clear nights. Fallback when AWS fails: MRMS base reflectivity from NWS's map service (the only product it serves; ~1.5 dBZ weaker), a small crop on the same grid, its colors read back as dBZ; a loop never mixes the two (contract "Radar"). |
| Weather | WeatherAPI.com (`WEATHERAPI_KEY`, free plan; one fetch per 0.1° grid cell) | Current temp, condition, `is_day`, feels-like, wind, sunrise/sunset. Credit and disclaimer on the control page. |
| Forecast | NWS `api.weather.gov` (no key) | Today's high/low, rain chance, 5-day and hourly icons and temperatures (forecaster-edited; icons used as NWS sends them). |

---

## 3. Fonts and glyphs

One custom **board font** (BDF), built from bitmap fonts in `hzeller/rpi-rgb-led-matrix/fonts`:

- **Tom Thumb** (3x5): the default small text everywhere. **All Tom Thumb text is uppercase** (row labels, headers, weather words, status text), except the lowercase `m` minutes suffix in the chronological transit view (patched to 5px wide with a 3-row x-height, bottom-aligned with the digits; the stock 3px `m` reads as a blob). **Rule (Nov 4, 2026): units right after a number are lowercase `h` and `m`** (`4m`, `1h`): the capitals H and M are near-identical at 3x5, and `3M` reads as millions. Words stay uppercase (`25 MIN`, `2 HRS`). Only the ticker's 5x7 destinations use mixed case.
- **X11 5x7**: CTA-style ticker destinations and the radar time.
- Both made **proportional** (advance = ink width + 1px).
- Patched glyphs: **W** and **w** widened to 5px (the stock 4px versions read as H/u). 5x7 **M** and **m** widened to 5px with a middle stem (Dec 6, 2026; the stock 4px ones read as H and н in `Midway`, `Kimball`, `Belmont`; m matches the `min` glyph's). 5x7 **t** narrowed to 3px (bottom hook tucked under the crossbar).
- **`tt` ligature** (5x7, 6px): two narrow t's sharing one crossbar, at a private-use codepoint. The server substitutes it for "tt" in ticker destinations. (`Cottage`, the name it was made for, was 31px with it; Cottage Grove is `Cg Grove` since Dec 17, 2026, and no current short name has a double t.)
- Custom glyphs at private-use codepoints:
  - `min`: one 11px glyph with a 5-wide m (the two-panel ticker, and a 64 ticker on firmware from before Dec 17, 2026; since then a 64 ticker draws a plain lowercase `m`, §6).
  - Inline **bolt** (3x5) and **funnel** (4x5): used in the weather strip tag **and** next to AM/PM on the radar.
  - **Alert circle** (5x5): red circle with a white "!": the ticker index column and after the label on transit rows.
  - **Cut mark** (3x1, `CUT`): two dots on the baseline (an ellipsis with one dot less), after a transit label shortened to make room for the alert circle.
- **Digits are tabular** in every font (one shared cell width), so a rolling digit never shifts its neighbors. Spaces are 2px (small) and 3px (5x7).
- The **alert circle** is two glyphs drawn at the same origin: a red disc with the "!" pixels left blank, and a white "!". Fonts are one color per glyph.
- **Coverage** (Tom Thumb and 5x7): printable ASCII, Latin-1 (accented letters, `°`, `£`, `¿`, …), and the punctuation phones substitute (curly quotes, en and em dashes, `…`, `•`, `€`). Tom Thumb lacks curly quotes and dashes, so its quotes are copies of the straight ones and its dashes are 4px and 5px bars. X11 5x7 fits most accented capitals into the 7-row cell by dropping the accent (É draws as E; Ä and Å keep theirs); the lowercase keep theirs.
- Codepoints for custom glyphs are in `server/board/glyphs.js`. The fonts are built by `scripts/build-fonts.js` into `server/board/fonts/` (BDF); the S3's copy is generated from them by `scripts/build-firmware-assets.js` (`firmware-s3/ctaboard/src/assets.h`).
- X11 **9x15 Bold** for the large overnight clock, with a custom **2x2 square-dot colon** centered on the 10px digit height (the stock X11 colon is drawn for text and drops a pixel below the digits).
- **VCR** (8x11, `vcr`): digits, colon and space only, for the clock screen's seventies face (§16). Redrawn after **VCR OSD Neue** by Elli Sho (dafont, 100% free; the author asks for credit, given in the control page's footer): 2px strokes, one-pixel cut corners, slashed zero. Tabular 8px digits with a 2px gap; the colon is 2x2 dots on digit rows 2-3 and 7-8.

---

## 4. Colors and brightness

| Use | Color |
|---|---|
| Labels | white `#d8d8d8` |
| **Clocks** | 80% white `#cccccc` (overnight, no-games); the transit header clock uses the transit dark grey `#555555`, the ticker's the header grey `#808080` |
| First arrival time | amber `#ffb000` |
| Later times | dim amber `#664600` (~40% of the first time; at ~61% it was hard to tell apart on the panel). (An option to dim the third time a step further, to 20%, was removed Dec 17, 2026: owner.) |
| Schedule-based times (`isSch`), first / later | grey `#6a6a6a` / `#2e2e2e` (instead of amber; same width, so digit rolls are unaffected). The first is about half the light of the white labels so it reads as grey on the panel (`#b0b0b0` looked white); later ones are about 40% of the first, the same step as amber to dim amber. A schedule-only train can read `DUE`, in grey: reviewed Dec 6, 2026 and kept. At Morse a grey `DUE` is generally followed by a train within a minute (owner), and Train Tracker itself marks such predictions as approaching (`isSch` with `isApp` in the recorded fixtures) |
| Secondary text (station name, high/low) | grey `#8f8f8f` |
| Dividers (header line, weather screens) | `#333333` |
| Lake fill | `#060e22` (S3, since Dec 6, 2026) |
| Shoreline | `#10357a` (navy, since Dec 6, 2026; drawn only without the lake fill; `#34485e` before) |
| Alert circle (transit and ticker) | the status red `#a01414` with white `#ffffff` "!". On the two-panel ticker, where the circle sits on the line-color band, it stays `#ff2020`: `#a01414` is nearly the Red Line's band and the circle vanished there, leaving only the "!" (found in review, Dec 17, 2026). |
| Status red | `#a01414`, one red for everything that says something is wrong: the alert circle, the two-panel alert words, the stale-data line, Metra's late times, the knob menu's confirm, and the firmware's own `NO WIFI` / `NO SERVER` screens. Was `#ff2020` until Dec 17, 2026: the alert circle was too bright on the panel (owner), and the others follow it. The shade was picked from a screen mockup (as built: `mockups/rows-review/ticker-m-64.png`), so it is still to judge on the panel; thin red text (late times, alert words) dims with it. Not this red: line colors, the weather warning colors (a tornado warning keeps `#ff2020`), the temperature scale and the clock faces' art. |

- **Global brightness:** 100% sunrise to sunset, ~40% overnight (times from WeatherAPI); the night level is set per board on the phone. An S3 with the optional light sensor (VEML7700) follows the room instead, from full down to the night level (§10). Every dim element has a **minimum floor** so it never drops to black at night.
- **Radar rain fills** render at ~65%; **ticker row fills** at 55%. Text stays full brightness.
- Rule of thumb from the session: **lit strokes on dark survive; dark strokes on lit don't** (diffuser glow fills them in).
- **Clock colons are steady** on every clock. The big clocks (overnight, no-games) use `#cccccc`; the transit and ticker header clocks match their station names (`#555555` transit, `#808080` ticker); the radar's frame time is dimmed (`#7a7a7a`, AM/PM `#8f8f8f`) so it doesn't read as the current time.

---

## 5. Screen 1: Transit station

### Rows
- 3px line-color block, Tom Thumb label (uppercase), **up to 3 times**, right-aligned as a group, not in columns (amber first, dim the rest). Times are 3px apart, tightening to 2px when the row is full. **The name comes first** (Dec 17, 2026): a name is fitted against the **widest** its row's times can get (the first `DUE`, the rest two digits, 2px apart), 3px clear, and a row whose name doesn't fit beside three times (27px) shows **two** (36px). So `O'HARE`, `HOWARD`, `KIMBALL`, `54/CRMK` and `ASHL/63` (27px) keep three; `CG GROVE` (29px), `FOREST PK` (33px), `ROSEMONT` and `CUMBERLD` (31px) show two, whole. A row's count follows its name, never how wide its times are now, so nothing changes as they count down. Only the third time is given up: a name too long beside two is cut (none of the destinations CTA normally uses since `Cumberld`, Dec 19, 2026; `CUMBERLAND` was). Two times on every row was mocked the same day (`mockups/rows-review/labels-64.png`) and not taken: the owner keeps three for shorter names. Was, until Dec 17: three times always, a plain row's name cut to whatever its times left. Fixed columns (each time right-aligned at x44 / x54 / x63, so the next train sits in one place down the screen) were mocked Dec 6, 2026 (`mockups/rows-review/columns-64.png`) and declined by the owner: a lone time leaves the right edge ragged.
- **Schedule-based predictions** (`isSch`, e.g. southbound trains at Morse that haven't left the Howard terminal) are shown, with the time in grey instead of amber. `isFlt` (possible fault) predictions are shown normally.
- **Trains ending at this station** are not shown (Terminal Arrival at Howard; "63rd Street" trains at Ashland/63rd, which only shows Harlem trains).
- **Minutes round up**, like CTA's own predictions: `DUE` within 60 s (when CTA flags the train as approaching), then 2, 3, …; never 1.
- **One DUE per destination:** only the soonest train of a destination (same line and direction) can read `DUE` (rows, chronological view, and ticker alike). When trains are bunched and a later one is also within 60 s, it shows `2` (`2m`) instead, so two DUEs never sit side by side.
- **Per-digit roll** when a number changes (12→11 rolls only the 2), and whole-cell rolls to and from `DUE`.
- **Departures fade, not roll:** when the first train leaves, its cell fades out in place (0.7 s), then (not during the fade) the remaining times slide left (0.5 s), a newly joined time at the end fades in after that slide, and the new first time eases from dim to amber (0.7 s). A row losing its last train fades out, then the rows below slide up; new rows and times fade in. Arrivals are matched across updates by time (within 90 s), so refreshed predictions don't flicker. Reference: `createTransitAnimator()` in `server/board/draw.js`.

### Layout
- **Header station names** must fit 42px (the space left by the widest clock). Shortening order: full name; then drop ordinal suffixes (`95/DAN RYAN`, `35/ARCHER`); then a curated short name (`HW LIBRARY`, `MERCH MART`, `CLARK/DIV`); list in `server/board/station-names.js`, editable per board from the phone. Two panels (wide-spec §3) show the full name instead, up to 106px (`JEFFERSON PARK`, `95TH/DAN RYAN`; curated only where that's too long: `HAROLD WASHINGTON LIBRARY`), unless the phone set a name of its own.
- **Header** (station name and clock both dark grey `#555555`, so the train rows are the focus; flush to the screen edges at x0 and x63, no background; same layout as the ticker header, which stays `#808080`) and **weather strip** (rows 27–31) are **each optional**, set per board in config, independent of row count.
- **Divider lines:** one per-board toggle (`headerDivider`, default off) for `#333333` lines under the top bar (row 7) and over the bottom one (row 25), in every view: the header and the weather strip here; the halves' labels and the weather strip in the wide split (the station line there until Dec 19, 2026). A line shows only with its bar. One bar layout (Nov 8, 2026): the key layout is gone.
- **No edge padding:** text runs to the screen edges (x0 and x63) everywhere outside filled bands.
- Rows fill the remaining space (5px rows, gaps of 1px or more).
- **Without the header, rows are spread evenly** from the top of the panel to the weather strip (rows 0–25) (or the bottom edge): equal gaps above, between, and below. The between-row gap is the ideal gap rounded to the nearest pixel; the leftover is split top and bottom, any odd pixel going to the bottom.
- **Fitting:** the header and weather toggles are the most the board shows; each takes one row. When more destinations are running than fit, the **weather strip is hidden first, then the header**, so up to 5 destinations stay as rows. **Past 5, a 64 board shows the five destinations with the soonest trains** (*Busy stations*, below), with neither the header nor the weather strip (since Dec 6, 2026; before, the header came back and four showed, so six destinations showed fewer rows than five). Re-checked on every update, so it adapts as service changes through the day (e.g. Merchandise Mart with rush-only Purple). The ticker always shows its header, even with the header toggle off (hiding it frees no space the ticker uses). Row order isn't a concern.
- Scrolling or paging for more than 5 rows (some Loop stations need up to 7) is **out of scope for v1**; *Busy stations* covers those stations.

**Geometry (from the mocks):**
- Header band on rows 0–6, text on rows 1–5. Train rows start at row 9 or lower (at least 2px clear of the band).
- Weather strip on rows 27–31; train rows end by row 25.
- **With header** (row pitch, row top to row top): 2 rows 8px (9px with no weather strip: 4 px under the header and between the rows, rows at 12 and 21 with the header's divider line, 10 and 19 without; the rest of the space stays at the bottom); 3 rows 8px (rows at 10, 18, 26); 4 rows 6px (rows at 9, 15, 21, 27, using the full height). With the weather strip: 2 rows at 10, 18; 3 rows at 8, 14, 20 (2 px under the header text, 1 between, 2 above the strip; with the divider lines too, the rows keep these tops and meet the lines on rows 7 and 25). Without the divider line the 3- and 4-row layouts and the 1- and 2-row weather-strip layouts move up 1 px (the header text ends on row 5) so the gap under the header matches the gaps between rows. Otherwise rows are centered in whatever space is left.
- **Without header** (even spacing over rows 0–31, or rows 0–25 with the weather strip on):

| Weather strip | Rows | Row tops | Gaps (top / between / bottom) |
|---|---|---|---|
| off | 2 | 7, 19 | 7 / 7 / 8 |
| off | 3 | 4, 13, 22 | 4 / 4 / 5 |
| off | 4 | 1, 9, 17, 25 | 1 / 3 / 2 (pinned: 3px between rows reads better than the rounded 2px) |
| off | 5 | 1, 7, 13, 19, 25 | 1 / 1 / 2 |
| on | 2 | 5, 15 | 5 / 5 / 6 |
| on | 3 | 2, 10, 18 | 2 / 3 / 3 |
| on | 4 | 1, 7, 13, 19 | 1 / 1 / 2 |


| Header | Weather strip | Max rows |
|---|---|---|
| off | off | 5 |
| on | off | 4 |
| off | on | 4 |
| on | on | 3 |

### Key layout (retired Nov 8, 2026)
A `trains to` / `min` key on top with the station line at the bottom was an option until Nov 8, 2026; it was cut to keep one bar layout across views.

### Busy stations (more destinations than rows)
Decided Nov 23, 2026, replacing the chronological view below (the position digit and the `3m` times never sat right). Mockup: [`mockups/bus/sheet-busy.png`](mockups/bus/sheet-busy.png) (D).

- **Rows:** the five destinations whose next trains are soonest, each an ordinary row with up to 3 times, with no header (changed Dec 6, 2026, owner's choice A of `mockups/rows-review/busy-64.png`: was 4 with the header). So a busy station looks like any other, and Belmont at rush hides one destination instead of two.
- **Nothing marks the hidden destinations** (the phone's Transit tab lists what's hidden). Mocked Dec 6 on the same sheet and not taken: a 1 px sliver of each hidden line's color on the bottom row (B: reads as part of the block above), 2x5 bars in the header (B2: collides with a long station name), and one row for the same name on two lines, with a two-color block (C: fits Belmont whole, but loses which line each time is).
- **Order:** the usual row order (line, direction, name), not by time: rows hold their place and one swaps at a time.
- **Swapping:** a shown row stays while its next train is the same one, unless a hidden destination's next train is more than a minute sooner. Once its train leaves, the soonest destinations are picked again; the outgoing row fades out and the new one fades in, as rows always have. At Belmont at rush that's about one swap a minute.
- **Accepted trade-off:** a row's later times can show while a hidden destination has a sooner train.
- **Two panels:** the same rule once two columns are full (more than 8 destinations with the header): the 8 soonest, in two columns.
- Server only (`soonest()` in `arrivals.js`), so every board gets it.

### Buses
Decided Nov 23, 2026. Mockup: [`mockups/bus/sheet.png`](mockups/bus/sheet.png) (`node scripts/mock-bus.js`).

- **A short list, not stops.** A board has up to **three buses**. Each is added on the phone by route, then direction, then stop; you add only the routes you ride, so a stop with many routes is no problem.
- **One row per bus:** a grey block (`#8a8a8a`; no CTA line is grey), the label, the next **two** times (Bus Tracker predicts about half an hour ahead). Times count down and roll like trains'.
- **Labels:** the route and direction (`22 SB`) by default. The owner can type their own (`DOWNTOWN`); the field stops at what fits beside two times (36 px). No stop names on the board: whoever picked the stop knows where it is, which is also why long stop names never need fitting.
- **Rows never move.** A bus with nothing predicted keeps its row and shows `--` (`#555555`). A list that came and went with a 20-minute headway would jump all day.
- **Delays aren't shown**, as for trains.
- **64 board:** Buses is Transit's third view, beside rows and the ticker: a `BUSES` header with the clock, the rows, the weather strip. Three rows always fit with both bars, so nothing is ever hidden. Chosen on the phone, or with the knob (a press on TRANSIT steps rows, buses, ticker: *On the knob*; ticker before buses until Nov 28).
- **Two panels:** no separate view. Buses sit beside the trains on the transit screen: `TRAINS | BUSES` with up to three destinations (over the station line until Dec 19, 2026; the split has none now), and at a busier station two columns under the header, the trains the soonest destinations (*Busy stations*). A buses-only wide screen was mocked and left most of the panel empty. **Changing (decided Nov 27, 2026; not built):** buses become their own Transit variant on two panels too, as on the 64 (*Metra*, *On the knob*), because beside the trains they cost the trains their layout: at a split station (Morse) north and south share one half, and at a busy station (Belmont) destinations drop out. The panel's width is to go to more buses (up to six; not yet mocked) rather than to the trains' half. A two-panel board with buses set moves from `TRAINS | BUSES` to the BUS variant once it's built; nothing for the owner to change.
- **`NO BUSES`** (decided Nov 28): the owl screen with `NO BUSES` only when every stop set on the board reports no service scheduled (Bus Tracker's answer once routes are done for the night). A plain "no arrival times" keeps the `--` rows, so a gap between buses on a 20–30 minute headway never flips the screen. With stale data, `NO TIMES` without the owl, as on the 'L'.
- **Two panels, their own screen** (decided Nov 28, not built): the layout follows how many buses are **set**, never the live data, so it doesn't jump. One to four buses: full-width rows (the label, then the stop's name in grey, which answers "which stop is this?", then two times). Five or six: two columns of three. Labels are capped at **33 px** everywhere (was 36), so two times always fit a column. Up to **six** buses on two panels; a 64 shows the first three in the owner's order, and the phone says so.
- **Buses join the Cycle** (decided Nov 28, not built), so a board with buses still shows them unprompted once the 'L' variant no longer shows them beside the trains.
- **Needs** a Bus Tracker key on the server (separate from Train Tracker's) and firmware with the bus rows.
- **Accepted trade-offs:** a guest can't tell which stop a row is for; a short-turn looks like a full run; three is the limit (six on two panels, decided Nov 28, not built).
- Also mocked and declined (Nov 23): buses mixed into the train rows (at Morse it costs the weather strip, and the fitting rules then juggle a live train count with a fixed bus count); choosing stops with every route at them, a header per stop, two stops stacked under their names; route names as labels (`151 SHERIDAN` is 45 px); the route number in grey with no block; `DLY` for a delayed bus; a by-time list when buses outnumber rows.
- **Not built:** bus alerts (the alerts poller reads train routes only), buses in the Cycle, a nearby-stops picker.

### Metra (decided Nov 27–28, 2026; built Nov 28: server, simulator and S3 firmware)
Mockups: [`mockups/metra/`](mockups/metra/) (`node scripts/mock-metra-128.js`): `sheet-r2.png` the screens, `sheet-r4.png` the knob strip and ticker; `sheet.png` round 1. **Built:** the schedule (`metra-schedule.js`), the screen's payload (`metra.js`, contract *Metra*) and its drawing (`draw.js` `renderMetra`, `draw.cpp` `render_metra`), schedule only (realtime needs Metra's key). Not yet: Metra in the ticker.
- **On the phone** (built Nov 28): Transit's page gets a *Metra station* row (on boards whose firmware draws Metra, or that have one set) and Metra among *Shows*. Its page: Line, then Station (each line's stops in order outbound, branches after with the branch's end); on one panel the direction (Auto, Inbound, Outbound); at a terminus, *Only trains to* a home stop; Remove. The footer says when Metra last updated its schedule and how far it runs (Metra's license), and the page's credits add Metra's not-affiliated line.

- **An add-on, not a home station.** A board keeps its 'L' station (weather, radar and warnings hang off it) and the owner adds one Metra station on the phone, as with buses. Metra as a board's home is open.
- **On a 64 board** (decided Nov 28, option A of the review): **one direction per screen**, a 128 half on its own panel: the direction's label alone on rows 1–5 (the whole width), three trains at row tops 8, 14, 20, the station and line on rows 27–31, with the clock at the right of that line where the widest time (12:59) fits 3 px clear (decided Nov 28: the top line isn't shared with the clock). Inbound before noon and outbound after by default, or fixed to one direction on the phone. No paging (it makes a glance wait). A terminus with a home stop (T2) on a 64 (decided Nov 28, option B of `sheet-r6.png`): the label says `to <home>` (`to`: the glyph `G.TO`, a lowercase "to" 1 px tighter) in place of the direction, and each row is the departure, `ARR` and the arrival there, with no countdown: two clock times say enough, and a countdown beside them didn't fit. A train over 12 hours off keeps its day at the right; where the day and two 11–12 o'clock times don't all fit, that row drops `ARR`.
- **Station screen** (a through station; `sheet-r2.png` S1, S3–S5): inbound | outbound halves (`INBOUND`, `OUTBOUND` in the label grey, baseline 6 as on the 'L' split, so the stale line on row 0 stays clear), up to three trains a half, **one train per row**: expected departure time (label white) and destination, with no countdown (Dec 6, 2026: the clock time is there, and the destination gets the room; it used to cut a name to fit a countdown). The station, its line names in their colors at 70% and the clock on the bottom line (`#555555`, baseline 32), as the split's station line. A station on several lines adds the 3 px line block before each row's time. Western Ave's three lines fit the station line (95 px with the clock's 17); long station names need the short-name table.
- **Terminus screen** (every train leaves the same way: the downtown terminals and the ends of the lines; T1, T2): a header with the station and clock, then full-width rows, each with the line name in its color, time, full destination, a red `+N` when late, countdown (`1h23` past an hour). The owner can limit it to the trains that stop at one chosen station (T2): a line block in place of the name, and `ARR` with the time it gets there; a late train's time and arrival turn red, with no `+N` (no room).
- **Inbound** is GTFS `direction_id` 1, not the headsign (`South Chicago (93rd)` is outbound). Inbound headsigns are the terminals (`Chicago OTC`, `Chicago Union Station`, …); the station screen shows them as `CHICAGO`.
- **Destinations fit the room their row has, frame by frame** (decided Nov 28, replacing a fixed 27 px): the server sends each name whole (Metra's, or an obvious shortening: PK/LK/ST/`S CHI`/`UNIV PK`), and the board fits it between the time column and that row's right column, 2 px clear. A name is cut with the two-dot glyph (`CUT`, as on 'L' alert rows) only while it needs to be. In a half or on a 64 (no countdown since Dec 6, 2026) a name runs to the edge, or to a day past 12 hours; on terminus rows it gives way to the countdown (`WAUKEGAN` becomes `WAUKEG‥` the moment the countdown turns `DUE`, with no fade). Mockup: `sheet-r6.png`, last two frames.
- **Station names** (decided Nov 28): the full name when it fits the station line, else a short one by stop (`STATION_SHORT`: `ARL HTS`, `DAVIS ST`, `UNION STA`; each fits a 64 beside its line's name), else cut. On a 64 at a station on several lines the line names are dropped from the station line; the rows' blocks carry the lines.
- **Numbers are never stepped down:** every row is a different train, so no dim amber or dimmer grey for later rows.
- **Countdown colors:** full amber for a train Metra's realtime feed is tracking; the schedule grey `#6a6a6a` for one it isn't yet (most trains not yet started), one level on every row.
- **Late is red from six minutes** behind schedule (Metra's own on-time measure is under six minutes at the last stop): the expected time turns the status red (`#a01414`, §4). Under six minutes it stays white; blank means on time. One late color (also drawn: orange; orange then red by severity).
- **Canceled is grey:** the train keeps its row, greyed out: grey time, `CANCELED` in grey, no countdown. Late and canceled never share a color. (Also drawn: late orange with canceled red; late red with canceled white.)
- **Countdowns appear under 60 minutes** in a half (full-width rows always show them), so tomorrow's first trains need no overnight screen. **Minutes round down** (decided Nov 28), unlike CTA's round-up: for a departure, rounding up says there's more time than there is. `DUE` under a minute, as on the 'L'.
- **Line colors** come from Metra's GTFS `routes.txt` (UP-N `#008000`, UP-NW `#FFE600`, …), and so do line names, which Metra plans to change.
- **No track numbers:** the feed has no track or platform field.
- **Data** (read Nov 27): the static schedule (`schedules.metrarail.com/gtfs/schedule.zip`, no key; `published.txt` says when it last changed) covers only a few weeks ahead and marks holidays as calendar exceptions; realtime (`gtfspublic.metrarr.com`, key required, protobuf GTFS-realtime) refreshes every 30 s, with one feed for the whole system, so its cost doesn't grow with boards or stations. No rate limit is published. With no trip update for a train, Metra says to treat it as on schedule.
- **License** (read Nov 27, not legal advice): the data must reach boards through our server; any representation must say when the data was last updated; Metra marks may not be used with the data; a not-affiliated statement is required; paid use isn't addressed (ask Metra before selling; questions below).
- **A departure more than 12 hours away** (decided Nov 28; replaces "not today"): its day, `MON`, sits at the right of the row (the countdown's place on a terminus row). The 12-hour clock is what makes a bare time ambiguous: under 12 hours, `7:00` can only mean the next 7:00. So at 11:48 PM tomorrow's 5:32 shows bare, and a weekday-only line's Monday train seen on Saturday shows `MON`.
- **No trains** (none within the week; decided Nov 27): the 'L' no-trains screen: the owl, the big clock and `NO TRAINS`. **Schedule expired** (Metra's published schedule has run out, or none has ever downloaded): the clock and `NO TIMES`, without the owl, as for stale 'L' data (was the owl with `NO DATA`, Nov 28; changed Dec 1, 2026). Open: one half empty while the other has trains (proposed: `NO TRAINS` in grey in that half).
- **Realtime stale or down** (decided Nov 27): with the feed older than 3 minutes, every countdown is grey and there are no late marks, plus the red line along the top that 'L' stale data gets. **Canceled trains stay canceled** through it until their scheduled time (decided Nov 28): a train doesn't un-cancel because the feed went quiet. A canceled row drops at its scheduled time.
- **No key** (decided Nov 28): every countdown grey, no late or canceled marks, and **no** red line. Red means something broke; no key is a setting, and the line would never go away.
- **Line colors** (decided Nov 28, to confirm on the panel): Heritage Corridor drawn as terracotta `#b4643c` (as published, `#550e0c`, is unreadable at 70%; terracotta is the furthest of the candidates from Rock Island's red, which shares Joliet), SouthWest as `#3f7af0` (`#0042a8` is dim; periwinkle sat too close to North Central's lavender, which shares Union Station). Every other line as Metra publishes it. MD-W's gold (`#f1ad0e`) is close to live amber, Rock Island's red to the late red: kept, because on Metra screens amber and late red only ever color numbers in fixed columns, and line colors always sit beside the line's name. Metra Electric and MD-N (both orange) never share a station. Candidates in `sheet-r5.png`.
- **Open:** how early a train shows as tracked (needs a key); whether a greyed-out canceled row is noticed on the panel, especially at the night level.
- **To ask Metra** (with the paid-use question): where the license's "last updated" time must appear (the control page, or the station line); whether `METRA` on the knob strip and Metra's line names count as its marks. Metra's schedule is not kept in the repo: tests use a made-up schedule in its format.

### On the knob (decided Nov 27, 2026; built Nov 28)
- **Transit's variants become `'L'`, BUS, METRA, TICKER**, in that order: train rows (today's ROWS), buses, the Metra screen, the ticker. BUS shows on a board with buses set, METRA on one with a Metra station set, on both widths (a 64 shows one direction). The server sends `knob.vars` in this order (`transit, bus, metra, ticker`, before: `transit, ticker, bus`); the strip says `'L'`, `BUS`, `METRA`, `TICKER` (`draw.js` `PEEK_NAMES`, `draw.cpp` `peek_name`). `ROWS TICKER METRA` was rejected: it mixes how-to-show with which system.
- Metra is a variant, not its own ring category: six icons don't fit the 64 bar's spacing.
- **Firmware capability:** the strip's words and each variant's screen live in the firmware, so the server sends METRA only to boards that report a `metra` capability, and BUS to a two-panel board only with a wide-bus one; older firmware keeps today's list (server changes stay additive).

### Chronological view (retired Nov 23, 2026)
No longer sent; the renderers still draw it, and the parity scenarios still check it.

- **When:** the destination count (after the per-board destination filter) exceeds the board's max rows. The server decides on each update and sends `view` in the combined update.
- **Switching is immediate both ways:** chronological as soon as destinations exceed max rows, back as soon as they fit. If short-turns make it flip too often, raise `CHRONO_HOLD` in `arrivals.js` (a hold time before switching back; the mechanism is built, set to 0).
- **Rows:** same anatomy as destination rows: 3px line-color block, Tom Thumb label (uppercase), **one time** right-aligned. Each row is one train, soonest first. First row's time amber (grey if schedule-based), the rest dim.
- **Time format:** digits + lowercase `m` with the font's own **1px gap** (`4m`, `12m`); `DUE` stays bare. Labels are fitted against the widest time (`99m`), so they have up to 43px.
- **Line ID: a line-colored position digit** (1–5, Tom Thumb, columns 0–2), then a 1px gap, the 3px line-color block (columns 4–6), and the label at x9. The digit is the block's exact color for every line (Brown and Purple were briefly brightened for thin strokes; matching the block won out). When a train departs, each digit rolls down (2→1) as the list slides up. Alerts show the label and red alert circle as on destination rows (the digit and block stay; at 43px there's room for the whole name). No run numbers. (Also tried: inverted digits on 3px and 5px blocks, white digits on 5px blocks at full and 55% color.)
- Same row counts and geometry as destination rows; the header (or key) follows its setting; the weather strip and station line are always off (4 rows with the header or key, 5 without). The server sends 2 extra trains below the cap so the board can bring the next one in between updates.
- **Departure:** the first row slides up under the header while fading, the list slides up one row pitch with it (0.5 s ease), the next train turns amber, and a new train slides in at the bottom. Per-digit roll still applies within a row (`12m`→`11m` rolls only the 2).
- **Trains swapping order** between updates: rows are keyed by run number, so the two rows just slide past each other.
- **Switching views** cross-fades: the old rows fade out, then the new ones fade in.
- **CTA alerts:** label and red alert circle, as on destination rows.
- **Accepted trade-off:** infrequent lines can drop off the screen when frequent ones fill all rows.

### Weather strip (optional)
- One Tom Thumb line on rows 27–31 (baseline 32), no divider, in the header's dark grey `#555555` so the train rows lead: the **temperature** (`54°`) from x0 and the **condition word** (`PT CLOUDY`, `STORMS`, …) flush right. No icon. Replaced the 8x8-icon weather row (rows 22–31, which capped header + weather at 2 rows) in Oct 2026.
- **Watch/warning tag** replaces the condition word (the temperature stays): `[bolt]` or `[funnel]` + `WATCH` (yellow) / `WARNING` (orange for severe, red for tornado), flush right, with a **3px gap** between icon and word (1px read as `SWATCH`; 2px still looked tight). A tornado warning pulses; the rest are static. (Also tried: the whole strip swapping to `TSTORM WARNING` / `TORNADO WARN`; declined because it hides the temperature for the hours a watch lasts.)
- Icons (`server/board/icons.js`, previews in `docs/board/previews/sheet-icons.png`) are still used by the weather screens.

### CTA alerts
- **Which alerts:** major alerts only (CTA severity `major`, or flagged MajorAlert). A sample on Oct 4 had 7 active alerts (a 2029 station closure across 5 lines, a schedule change, a station bypass, elevators, and an Orange/Green minor delay) and none of them blink.
- Affected rows keep their color block and show the label followed, 2px later, by the **ticker's red alert circle** (white "!"), so both screens use one glyph. **Static, no blink.** That's the whole indicator; no alert text is shown (details are on the phone).
- **Fitting** (Dec 6, 2026: the name stays, the third time goes; since Dec 17 every row is fitted this way, *Rows*): the name and circle are fitted against the **widest** times the row's count can reach (the first time `DUE`, the rest two digits, 2px apart), with 2px clear before the times, so nothing moves as the times count down. When the whole name and circle don't fit beside three times, the row shows **two**: `HOWARD`, `KIMBALL`, `ASHL/63`, `CG GROVE`, `LINDEN`, `54/CRMK` and the like keep their names with two times; `LOOP`, `95TH`, `O'HARE` and `UIC` keep all three. Only the third time is given up: a name still too long beside two is cut, ending with the two-dot cut mark (of the destinations CTA normally uses, `ROSEMO‥` and `FOREST‥` for `FOREST PK`; `CUMBER‥` for `CUMBERLD`; a test holds the list). The two-panel halves keep the name the same way (wide-spec §3). The server sends the times it kept and the label as `al` (contract, Row). Was, until Dec 6: three times always and the name cut to fit (`KIMB‥`, `HOWA‥`), which an independent review read as a mistake: the name is what you look for during an alert, and the cut left empty pixels beside it.
- (Replaced, Oct 25 2026: the block at 20% of the line color under a 1px full-color "!", barely noticeable on the panel; before that a 1 s blink between the block and the bare "!". Also mocked and declined: a line-color band behind the row, a red label, red times, the alert circle in place of the block, and the block running on under the label as an underline.)
- CTA alerts are per line, so **every row of the affected line is marked, both directions**. Marking only one direction would need parsing the alert text; not planned for v1.

### Destination labels
Server-side short-name map so labels fit. Shared by the transit screen (rendered uppercase) and the ticker (mixed case), except where noted. **Changed Dec 17, 2026:** `Forest` and `Cottage` read as plain nouns on the rows, not places (owner), so three names got longer and give up a row's third time where they need the room (*Rows*). The 64 ticker shows them too, beside a lowercase `m` (§6); on firmware from before, which draws `min`, they are cut to the room it leaves.

| CTA destination | Shown |
|---|---|
| Forest Park | `Forest Pk` (was `Forest` until Dec 17, 2026) |
| 54th/Cermak | `54/Crmk` (the ticker's 5x7 cuts it to `54/Crm`) |
| 95th/Dan Ryan | `95th` |
| Ashland/63rd, 63rd Street (what Train Tracker sends) | `Ashl/63` (was `Ashland` Nov 28 to Dec 17, 2026, and `63rd` before: both Green Line branches end on 63rd Street, so 63rd alone doesn't tell them apart) |
| Harlem/Lake | `Harlem` |
| Dempster-Skokie | `Skokie` |
| UIC-Halsted (Blue Line short turn) | `UIC` |
| Jefferson Park (Blue Line short turn) | `Jeff Pk` |
| Cottage Grove | `Cg Grove` (was `Cottage` until Dec 17, 2026). C and G are close at 3x5: check on the panel. |
| Cumberland (Blue Line short turn) | `Cumberld` (Dec 19, 2026, owner's pick, over `CMBRLND`, `CUMBRLND` and `CUMBER`; it was cut to `CUMBERLAN` / `CUMBERLA` with no mark, which read as a typo). 31px: two times, as `ROSEMONT` (`CMBRLND`, 27px, kept three on a 64 but read like a code). Whole on a 128's full-width rows. |

- **Two possible destinations** (Train Tracker's `Howard (or Loop)` before a Purple trip starts, local or Express): shown in the first one's row (`Howard`; every such train gets there), or the second one's at the first one's own station (`Loop` at Howard). Any `A (or B)` is handled the same way (`resolveDest` in `destinations.js`).
- Green Line eastbound at Ashland: separate `ASHL/63` and `CG GROVE` rows.
- Same destination on two lines (e.g. Brown and Purple `LOOP` at Merchandise Mart): two rows told apart by the color block only. Accepted.
- **Short-turn trains** (e.g. Blue Line to UIC-Halsted or Jefferson Park) get **their own row**. The layout follows the row count as these come and go.
- **Unknown destinations** (disruptions, reroutes): own row, name truncated to fit; the server logs them so they can be added to the map.
- **A comma drops the space after it** (Dec 19, 2026): `Loop, Midway` shows `LOOP,MIDWAY`. In Tom Thumb the comma and a word space left about 6px between the words.
- **No per-station default layout.** The layout follows the live destination count. Examples: Merchandise Mart shows 2 destinations off-peak (Brown) with the header and weather strip; rush-only Purple adds `LINDEN` and `LOOP`, the weather strip hides to fit 4 rows, and it returns when Purple stops. Belmont off-peak has 4 (Red and Brown, weather strip hidden); at rush, Purple makes 6 and it shows the four with the soonest trains. The **per-board destination filter** avoids those changes if unwanted; it's applied first, and the fit runs on the filtered list.

### Other states
- **Nothing departing at an end of the line** (Dec 19, 2026, owner): the trains ending their runs there, under an `ARRIVING FROM` label in the dim label grey (`#808080`) that takes the first row's place: one row per line and where they came from (`95TH`, `LINDEN`, `SKOKIE`; the line's name where that's two branches), soonest first, times in their usual live or scheduled colors. Rows only, never mixed with departures: the moment one departure is listed, the screen is departures again. The bars stay as set (one fewer row fits; with the header and weather strip both on, the label and two rows), and a board with a destination list shows only its lines' arriving trains. It was the no-trains screen, and late at night at Howard Train Tracker can list only trains ending their runs there. Not grey rows (considered): grey already means a scheduled time, and these are tracked trains; and `FROM <name>` on each row is cut beside two times for most names (`FROM LINDEN` is 41 px, a row has 36).
- **Overnight / no predictions: the owl** (CTA calls its overnight service Owl). A 13x15 pixel-art owl (`OWL` in `server/board/icons.js`) sits at x 2 on a solid `#4a4a4a` line across row 31 (row 25 with the weather strip on), feet on the line. The large **9x15 Bold** clock (`#cccccc`, 2x2 square colon) and the dim `NO TRAINS` label are centered in x 16–63 (clock top on row 5, or 3 with the weather strip). On the S3 the owl mostly sits still, blinks (150 ms) now and then and glances right once in its ~11 s cycle, on the icon clock; the board redraws only when its frame changes. No hard on/off rhythm, since a 1 s blink means a tornado warning. The owl is only for no service: with stale data it isn't drawn (see *Stale data*). Mockups of the alternatives: `docs/board/mockups/no-trains/`.
- **Stale data:** when the server has no Train Tracker data, or it's more than 3 minutes old (CTA failing), the transit and ticker screens show a red (the status red `#a01414`, §4) line along the top edge (row 0, which no screen draws on, with or without the header), and every time is drawn as schedule-only (grey; the ticker's schedule clock in place of the number), as Metra's are when its feed is stale, since nothing is tracking them. Bus rows beside the trains on two panels keep theirs (`stale` there is the trains'); on the buses view `stale` is Bus Tracker's and its times grey. Once none are left: no owl and no line, the big clock and `NO TIMES` centered on the panel (the weather strip stays). Decided Dec 1, 2026, after a usability review read the owl with `NO DATA` as night mode: the owl means no service, not a fault, and `NO DATA` differed from `NO TRAINS` by one word. Was the owl with `NO DATA`, and amber times under the red line.

---

## 6. Screen 2: CTA-style ticker (easter egg)

- **Header:** the transit header's: station and clock `#808080`, flush to the edges, no background. (No divider option: the rows start at row 7.)
- **Two 12px rows** with a 1px gap; dark grey index column `#2d2d2d` (neutral: a tinted dark color collapses to one saturated channel on the panel), **5px wide**, numbered 1–6 in Tom Thumb. The row fill starts right after it (no gap). **The time is digits, 1px and a lowercase `m`, right-aligned to the last column (63), and the destination starts 1px into the fill (x6)** (Dec 17, 2026): that leaves a name 41px, 2px clear of a two-digit time, which is what `Forest Pk` needs; `Ashl/63`, `Cg Grove`, `54/Crmk` and `Rosemont` fit whole too (`Cumberland` is still cut). Lowercase `m` after a number is the board's rule already (§3). Was: the destination 2px into the fill, minutes right-aligned to column 62 with a 2px gap before the `min` glyph, which left a name 32px (`Ashlan`, `54/Crm`); firmware from before still draws that, and the server cuts its names to the 32px (`Ashl/6`, `Cg Grov`) until it reports the `tkm` capability (contract, ticker `d`); the renderers have the one layout. With `m` alone the room is 39px, 2px short of `Forest Pk`; three ways to find the last 2px were mocked from a scratch copy of `draw.js` (not kept; as built: `mockups/rows-review/ticker-m-64.png`): a closed-up word space (reads `ForestPk`), 1px before the time (`Pk` nearly touches it), and using the row's two edge pixels, which the owner picked. The two-panel ticker keeps `min` and the full names.
- Row fill = line color at 55% (adjustable per board on the phone, 25–80%); **white** destination (X11 5x7 proportional, mixed case) + minutes (5x7 digits + `m`); `Due` within 60 s (minutes round up, like CTA; see contract countdown rules). Yellow rows also use white text.
- Destinations use the short-name map, so short-turns appear as `UIC` and `Jeff Pk`.
- **Schedule-based arrivals:** the **index number is replaced by a 5x5 clock** (`CLOCK` glyph: ring with hands up and right), drawn in the index number's color. If an arrival is both scheduled and on an alerted line, the alert circle wins.
- **CTA alerts:** on arrivals whose line has an active alert, the **index number is replaced by the 5x5 red alert circle** (white "!"), which fills the 5px column exactly. It sits on the dark index column, so it never collides with the destination or time. Static, no blinking.
- Pages of 2 hold **8 s**, then **slide up** (**1.2 s** ease) through the next **6 individual arrivals**. Network requests happen during the holds. Hold (5–15 s) and slide (0.8–2 s) are adjustable per board on the phone.
- **The list holds still for a cycle** (Dec 18, 2026; owner: more like the CTA's signs. Not seen on a panel yet). The board takes the list when page 1 starts and draws that copy through every page: a new payload can't reorder the rows under the reader, and a train that leaves keeps its row (reading `Due`) instead of shifting the rest up. Countdowns still tick (they come from the clock); the stale line and its schedule icons follow the newest payload. After the last page's hold the **rows fade out (125 ms), the newest list is taken, and page 1 fades in (125 ms)**, in place of a slide back to the top; the header stays lit. So a re-predicted time waits for the wrap: up to about 28 s at the default speeds, about 49 s at the slowest (longer once there are more pages, below). **One page** (two trains or fewer): at the end of each hold the newest list is taken quietly while its rows (line and destination, in order) are the same, and with the fade when they differ, so a quiet station doesn't pulse. An empty ticker takes trains as soon as there are some; a new station or switching to the ticker starts fresh, and so does a ticker that went undrawn for a page and more (the knob menu, a lost connection), so old trains never come back as current. Known: a departed train holding its row keeps the next train to the same destination at `2m` instead of `Due` until the wrap (bunched trains only). Dropped: freezing only the order and matching rows to the new payload for fresh times (ticker items carry no train id, so a wrong match shows one train's time on another's row). Reference: `createTickerPager()` in `draw.js`; `draw::TickerPager` in the firmware.
- **Buses and Metra (decided Nov 27, 2026; not built):** per-board options to include the board's buses and its Metra station, ordered by time with the trains. Bus rows use the bus grey band and the bus's label (`22 SB`). Metra rows put the **line name before the destination** (`UP-N Kenosha`): Metra's colors sit next to the 'L's (UP-N `#008000` beside the Green Line's `#009b3a`; UP-NW yellow, Rock Island red, MD-N orange likewise), so the band alone can't tell them apart. Not tracked yet: the clock icon, as for schedule-based trains. The 64 ticker leaves Metra out (decided Nov 28): `Kenosha` already overflows the room a name gets beside a two-digit time, before any line name. A late or canceled Metra train isn't designed for the ticker. Metra rows only within 60 minutes, the station screen's countdown rule (decided Nov 27), so One row per destination doesn't keep a rush-only destination in the loop at `840 min`.
- **One row per destination (decided Nov 27, 2026; not built):** a per-board option. On, each destination appears once, with its next arrival, sorted by time, so a frequent 'L' line can't push an infrequent bus or Metra train off the list. A destination is a color plus a name: each line's destination (Brown and Purple `Loop` are two), each bus set on the board, each Metra line's destination (all of one line's inbound trains are one). More destinations than six get **more pages** (a longer loop), never a cap. Off (proposed default): every arrival by time, as now.

---

## 7. Screen 3: Weather (radar while raining)

- **The view chosen, rain or not** (Nov 26, 2026): Conditions, 5-day and Hourly stay put while it rains; the Radar view is the loop. (Until then the radar took the other views over while rain was in the box: a count of colored pixels, with separate on/off thresholds so it doesn't flicker in and out.) The screen is `weather` (formerly `radar`); the payload's `radar` object, the radar frame endpoint, and the radar time settings keep their names since they're about the radar loop.
- **Weather layout** (WeatherAPI, forecasts from NWS; exact pixels in `contract.md`, Radar; redesigned Nov 1, 2026): the 5-day layout's top bar (icon, temperature, `↑63 ↓49`; a watch or warning takes over the high/low), then a readout with dot leaders, labels grey and values in color: `SKY` (the condition word, colored by kind), `FEELS` (on the temperature scale), `WIND` (`NW 12 MPH`), and `RAIN` (blue) only while there's a real chance: shown from 20 %, hidden again below 10 % (a buffer so it doesn't flicker). With three lines they take the 5-day's row rhythm. Mockups: `docs/board/mockups/weather/readout/` (`pick.png`). Preview: `docs/board/previews/mock-weather-screen.png`.
- **Radar view** (`wxView` `radar` on the phone, Nov 2, 2026): the radar loop all the time, the same screen as the rainy one; when dry it's the empty map (water, shoreline, location dot) with the clock stack. No rain bars.
- **Hourly layout** (`wxView` `hourly` on the phone): today's top bar, then the weather 2, 4, 6 and 8 hours ahead in four columns (time, icon, temperature). Preview: `docs/board/previews/mock-weather-hourly.png`.
- **Rain bars:** cut (Nov 5, 2026). They needed 15-minute precipitation, and no source gave it dependably; the radar loop covers rain nearby.
- **Top bar warnings** (5-day and hourly): the temperature shadow follows the board's setting, and an NWS watch or warning takes over the high/low line (glyph + `WATCH` / `WARN`; a tornado warning pulses); the layout below it stays.
- **5-day layout** (per board, `wxView` on the phone: Conditions or 5-day): today on top (icon, then the temperature in 5x7 white with a 1px shadow in its temperature color, the high and low right as `↑63 ↓49` with dim arrows), then the next five days in 13px columns split by thin vertical dividers: two-letter weekday, icon, and the high colored blue (cold) to red (hot). A watch or warning takes over the top bar's high/low, and the five days stay (see *Top bar warnings*; it used to switch back to the conditions layout). Preview: `docs/board/previews/mock-weather-5day.png`.
- **Configurable location**; crop centered on it (~1.5 mi/pixel).
- **Pipeline (server):** crop → palette index to dBZ → average linear reflectivity per LED block → levels (15/25/35/45/55 dBZ: dim green, green, yellow, orange, red) → despeckle (drop pixels with <2 colored neighbors) → small indexed image.
- **Snow (v1):** the whole frame switches to a 3-level snow palette (light blue, pale blue, white) when WeatherAPI reports snow (or thundersnow), or ≤ 32°F without freezing rain. Snow gets its own thresholds (provisional 10/15/20 dBZ, from the Feb 2, 2022 storm) because dry snow reflects much less than rain. A rain/snow line inside the box, and mixed precip, render as one type. Details in `contract.md`.
- **Loop:** 6 frames, 6 min apart (30 min end to end; the newest at most ~8 min old), 0.5 s each, **holds on the last frame** for 4 s. Network requests happen during the hold, except while the loop is still filling in on screen: then the missing frames are fetched back to back, newest first. Until every frame is on hand the screen holds on the newest one downloaded (so it never goes black or plays backward); the last frame to land restarts the loop from the oldest. The conditions screen shows until the first frame arrives. Frame step (0.3–1 s) and hold (2–8 s) are adjustable per board on the phone.
- **Water masked** (mask generated per location from coastline data). On the S3 (since Dec 6, 2026) the whole lake is filled very dark blue `#060e22`, no outline (the payload's `radar.lake`; per board, Radar → Lake: Filled, the default, or Outline for the shoreline on black), and the corner's dots and text sit straight on it with no black behind them.
- **Layout per station** (`server/board/locations/`, built by `scripts/build-locations.js` from Natural Earth's Lake Michigan outline): full width with the time over the lake when the time's area is all water (114 of 144 stations), otherwise the split layout (radar left 39 columns, a gray `#333333` line on the panel's left edge, time right 24). The time stack is **top-aligned** (rows 2–19) in both.
- **No frames yet** (rain in the box but nothing processed, e.g. right after a deploy): the weather layout.
- **Shoreline** is painted on the lake's edge pixels (inside the water), so rain never covers it. With the lake fill (S3) it draws in the lake color, so there's no visible outline; the shoreline color is what boards without the fill show.
- **Colors** (fills at 65%; the two greens at 70% of that, since light rain covers most of a loop and green reads brightest on the panel; the phone's radar brightness scales all precip): rain `#1f8f1f`, `#2ee02e`, `#ffe000`, `#ff8c00`, `#ff1a1a`; snow `#4f86ff`, `#a9c9ff`, `#ffffff`; marker white; frame indicator `#3a3a3a`, current frame amber.
- **Location marker:** white dot. The pixels around it keep their rain or snow (the earlier ring of 4 cleared pixels was dropped).
- **Time:** as on two panels since Dec 6, 2026: Tom Thumb in label white `#d8d8d8`, no AM/PM (it doesn't fit the 24 px box at 10:00–12:59), right-aligned in empty water on rows 2–6, steady colon (frame timestamp). **Frame indicator above it** on the panel's top row (one 1x1 dot per frame, 2 px apart, current frame amber; 2x2 segments before Nov 26, 2026). **The time is optional** (per-board `radarTime`, on by default): off replaces it with the **temperature** (Tom Thumb, label white `#d8d8d8`) right-aligned right under the frame indicator, its digits 2 rows below the dots as on two panels (Nov 26, 2026: no weather icon, the radar shows the rain). The warning tag then moves to the **bottom right of the screen**: icon + `WATCH` or `WARN` on a black backing (WATCH runs past the time box onto the radar; to revisit). 
- **Warning colors (every screen):** watches yellow, severe thunderstorm warnings orange, tornado warnings red and **pulsing** (30% to full and back over 2 s, never off) wherever they show. If the location has no usable water area, fall back to **split layout** (radar left, clock right).
- **Warnings:** always the bottom-right tag (icon + `WATCH`/`WARN`) since Dec 6, 2026, as with the time off. Steady, except a tornado warning, which pulses as on the weather strip (§2). No polygons, no scrolling text.

---

## 8. Screen 4: Baseball

The maker's own boards only: the MLB Stats API is for personal, non-commercial use, so boards set up for other people (with their own key) have no baseball screen, takeover, or settings (contract: "Board keys").

### Data
- **Source:** MLB Stats API (`statsapi.mlb.com`, free, no key, unofficial).
- **One request:** `/api/v1/schedule?sportId=1&startDate=<yesterday>&endDate=<today>&hydrate=linescore` (Chicago dates, so a late game survives midnight). The hydrated linescore carries everything the screen draws: runs, inning and half, inning state, balls/strikes/outs, runners (`offense.first/second/third`), and each team's `leagueRecord`. No per-game live feed.
- **Records:** `leagueRecord` is the regular-season W-L during the season and the **postseason** W-L in the postseason (e.g. 1-0 after an ALDS Game 1 win).
- **Teams:** the server keeps a map of MLB team ID → abbreviation (matching `/api/v1/teams` `abbreviation`: `CHC`, `CWS`, `ATH`, `AZ`, …) and block color.
- **Poller:** every 15 s while a qualifying game is live or within its pregame window, every 5 min otherwise. Keeps the last good response on failure.
- **Payload:** the combined update gets `mlb.games` (already filtered, in start order), ~100 bytes per game.

### When it shows
- **Only when chosen** (the Baseball screen on the phone, or a turn in the Cycle). Ballgames never take over another screen (the takeover and its team and window settings were retired Nov 2026).
- **Which games:** every Cubs and White Sox game (team IDs 112 and 145, any game type) and every postseason game (game types `F`, `D`, `L`, `W`) scheduled today; postponed and cancelled games are skipped. They show all day from midnight, and finals hold until 3 AM the next morning.
- **Live games take precedence:** while any shown game is live, only live games are shown (rotating one minute each if there are several). With nothing live, pregame and final games rotate one minute each. Picked by wall time (`floor(now / 60) % count` over that set), so the board keeps no rotation state. The minute is adjustable per board on the phone (30 s–2 min). Screen switches are natural gaps for network jobs (§2).
- Phone page and buttons can still switch screens (§10). Sports is hidden on the phone for now (shown only while chosen).

### Layout
- **Three layouts** (phone page, Baseball screen): **Classic** (below), **Logos**, and **Bands** (see *Logo and band layouts*). The status panel, divider, and bottom line are shared.
- **Team rows (Classic):** 3x6 team-color block at x0 and the abbreviation in X11 5x7 (label white) at x5; away on top (block rows 2–7), home below (rows 12–17).
- **Divider** on row 24 (`#333333`), full width, in every layout (moved down from the weather row's 22 so the logo bands get 12 rows each). **No series label** (e.g. `NLDS G2`) anywhere.
- **Bottom line** (Tom Thumb, baseline 31; one row above the transit weather strip, which moved to baseline 32) is right-aligned to x63 (`TODAY` at x0).
- **Score flash:** when a live score changes, that team's score turns amber for 30 s, then fades back to white over 5 s. The server stamps the change time (the board only draws it); a game first seen mid-game doesn't flash.

**Live**
- Scores: X11 5x7, right-aligned to **x30** (a two-digit score still clears the name), both lit white `#f0f0f0`.
- **Infield:** dim diamond outline (`#3a3a3a`, radius 5) centered at (51,7). Bases are 5x5 diamonds on its corners: 2nd (51,2), 3rd (46,7), 1st (56,7). **Occupied = amber `#ffb000`; empty = solid dark grey `#454545`.**
- **Inning:** `TOP 7` / `BOT 10`, and `MID 4` / `END 5` between halves (the API's `inningState` Middle/End), in Tom Thumb, label white, centered on x51, rows 15–19.
- **Bottom line:** count (`2-1`, label white), 5px gap, outs as text (`2 OUT`, grey).
- **Breaks** (`MID`/`END`): bases empty, and the bottom line is blank (no count or outs).

**Pregame**
- No scores. Each team's W-L (Tom Thumb, grey) sits 3px after the longer team name, on its team's row.
- `TODAY` (grey) bottom left, as in the logo and band layouts; first pitch time (label white) + `AM`/`PM` (grey) bottom right, where `FINAL` goes. The right panel is empty.

**Final**
- **Winner's name and score in amber `#ffb000`**; loser's name label white, loser's score darkened white `#6a6a6a`.
- Updated W-L for each team (Tom Thumb, grey) centered on x51, level with its team (rows 3 and 13).
- `FINAL` (label white) in the bottom line.

**Animation:** the arrival-time roll, reused: scores, and while live the inning, count, and outs, roll when they change. Same-shape texts roll only the changed characters (`TOP 7` → `BOT 7` rolls T/B and P/T); anything else rolls whole. No roll across a change of game or state. Nothing else animates.

### Logo and band layouts
- **Bands:** each team gets a 12-row band (away rows 0–11, home 12–23) from x0 to x37. **Logos:** the band is the logo tile's background color and the team's 24 x 12 logo crop sits at its left. **Bands:** the team's block color, with the abbreviation (X11 5x7, white or black on a light band) in the logo's place. Bands and logos are drawn at the **logo brightness** setting (default 90%), applied by the board.
- **Scores** (X11 5x7) are centered at x30 in the box between logo and band end: white, or black (unlit pixels) on a light band (drawn band luma above 140, e.g. Atlanta's light grey), so the text always contrasts. No drop shadow for now (`embossText` stays in `draw.js` for later). Amber for the score flash and the final's winner; the loser stays white.
- **Panel:** infield centered on row 8, inning on baseline 21; records (pregame and final) centered on x51 at each band's text row.
- **Pregame:** the abbreviation in each score box (Logos), records in the panel, **`TODAY`** (grey) bottom left, first pitch bottom right.
- **Logos** are the owner's 32px pixel art (a 5 x 6 sheet or one team at a time, uploaded from the phone page), never in the repo. The server only resizes (32 → 24px, area average) and crops 12 rows at each team's crop row; colors are untouched apart from a 64-color cap per logo for the board's palette. Without a logo, a team gets its block-color band and its abbreviation in the logo slot.

### Team colors
- One block color per team, from its primary color. Dark navies and maroons (Yankees, Tigers, Padres, Brewers, Twins, Astros, Mariners, Rays, Nationals…) are **boosted** so they read as color, not black, on the panel, like Brown/Purple on the transit screen. Mock values: Cubs `#2a5bd8`, Cardinals `#d62a2a`.

---

## 9. Power

| Screen | Rough draw |
|---|---|
| Transit board | ~0.3–0.6 A |
| Radar, widespread rain | ~0.5–1 A (lower with 65% fills) |
| Ticker | ~1 A with 55% fills (was ~2+ A at full brightness) |
| Baseball | ~0.3–0.5 A |

- Underpowering symptoms: flicker, colors shifting red, resets, WiFi drops.
- **Laptop USB is the trap:** develop with dim test colors or use the 2.4A supply.
- For a brighter build later: power the panel from a separate 5V 4A supply per Adafruit's wiring guidance.

---

## 10. Phone/web control

A small page on the fly.dev server, saved to the phone home screen. The server holds the board's state; the board reads it and draws what it's told.

Redesigned Nov 2026 ("Control Page Redesign Decisions"; mockups: the Board Control Redesign canvas, page "Round 3: native"): native iOS look, monochrome (color only from board renders and line badges), system light/dark. Home: the board menu and Board settings, a live preview with one status line, the Screen list (tap a row to show it, its gear for its settings; Undo after a switch), Brightness, Interruptions. Every screen page: its preview, Show on board (or On the board ✓), then settings that save as they change.

### Model: a chosen screen, plus night mode
- **No Auto.** The board shows one **chosen screen** until it's changed, from the phone or the knob: **Transit** (Rows or Ticker), **Weather**, **Clock** (S3 only; face per board, §14), **Announce** (S3 only, §15), or **Cycle** (Sports hidden for now). Older Auto settings load as the screen they showed, or as a Cycle of transit and the ticker.
- **Cycle:** an ordered list of 2–6 screens (any of them, Announce included), each for 30 s–10 min (default Transit, Weather, 1 min). Screens a board can't draw are skipped.
- **Night mode** (decided Nov 30, 2026; default off): every day from a start time to an end time (default 11 PM to 6 AM, Chicago time), the board shows a chosen **night screen** in place of its chosen screen: any screen choice, Cycle included, or **Off**, a dark panel. It is not tied to brightness: Auto keeps following sunrise and sunset, Fixed stays fixed, and Off only sends the panel dark for the window (a light sensor is ignored then). A screen chosen during the window, on the knob or the phone, stays until the window ends; the next night starts on the night screen again. On Off, the first knob turn or press wakes the board onto its chosen screen the same way. Not inside the Cycle: the Cycle is one of the screens to choose, and night mode decides which is chosen.
- **No interruptions** (Nov 30, 2026): Rain nearby, the last one, was removed as a confusing layer; the radar is the Weather screen's Radar view, or a Cycle turn. Ballgames don't interrupt anything (baseball shows only when chosen or as a Cycle turn, §8), and the NWS alert jump was dropped; watches and warnings show as tags where there is a place for one: the weather strip under transit rows, and the weather screen's views. Not on the ticker, nor on transit when the strip is dropped to fit destinations or has none (two panels split by direction). Accepted (owner, Dec 1, 2026): the board isn't a warning device, and warnings are secondary.
- **Baseball:** during live games show live games (default), Cubs/Sox first, or all games.
- **Lines & destinations** (in Transit): one switch per line at the station (the last one on stays on), and Hide other lines (reroutes of lines that don't serve it); then the destinations, all or picked and ordered.
- **Brightness:** Auto, fixed level, or Off. Off stays off (restarts included) until Auto or Fixed is picked, or the knob is turned (Auto). Auto is full by day and has a **Night** level (default 40%). On a board with the light sensor, Auto follows the room instead, from full in a bright room to the **Dark room** level (the same setting): linear in log lux between them, moving only once a change has lasted 5 s (a passing shadow doesn't dim it), then fading over 2 s. The phone's Fixed and Off still win. Health shows the sensor's reading, for tuning the lux end points in `light.h`.
- **Temperature unit:** °F (default) or °C, per board, for every weather display (weather strip, weather screen, radar corner). The server converts; temperature colors still follow the °F scale. Wind stays mph.
- **Station and destination filter:** per-board config, editable instead of hardcoded. Default station: Morse. The station's coordinates are also the board's location for weather, NWS alerts, and radar.
- **Destination filter UI:** "All destinations" on by default. Turned off, it lists every destination the station's lines can show (including rush-only ones not running now, so a filter set off-peak doesn't hide Purple at rush), with checkboxes and up/down ordering. Picking a new station resets the filter to all.
- **Live preview** of what the board is showing at the top of the page (refreshes every 10 s and after each change).
- **Header and weather strip:** independent on/off toggles per board (see §5 for how many rows each combination fits), and **divider lines** under the top bar and over the bottom one.
- **Header clock** (transit and ticker) on/off. Destination names in the line's color were an option until Dec 19, 2026 (owner: dropped; Brown and Purple read dim as text in their true colors, and an alerted Red or Orange name ran into the red alert words). Names are always the label white.
- **Board health:** last report, uptime, free memory (and lowest), skipped frames, failed fetches, reconnects, restarts, last error, WiFi signal. Sent by the board with the version check about once a minute, so problems show without a USB serial console.

### Behavior
- **Latency:** the board checks `/board/version` about every 10 s and fetches the full update right away when the version changes. Phone changes show up within ~10–15 s.
- **The chosen screen is permanent:** it stays until changed on the phone or the knob, including across board restarts; only night mode covers it for its window. Baseball chosen with no game on shows the clock and `NO GAMES`. On boot the board sends a boot flag on its first request; the server bumps the version. Screen, brightness, station, and filter config persist across restarts.
- **Persistence:** state lives in a small JSON file on a Fly volume, so deploys and server restarts don't wipe config.
- **Buttons vs. phone: last action wins.** A button press sets a local override and records the current server version. The local override holds until the server version changes (a phone change), then the board follows the server again.
- **Watchdog:** the board's hardware watchdog (16 s) resets it if the loop hangs. The loop feeds it every pass and before each request. A watchdog reset is not a cold boot, so it doesn't reset brightness.
- Possible optimization to test on the board: keep the HTTPS connection open between requests to avoid repeating the TLS handshake, which would make version checks nearly free.

### Knob (S3)
Decided Oct 25, 2026. An Adafruit 5880 I2C rotary encoder (seesaw, on the STEMMA QT port) is the board's physical control: the bar sleeve case covers the S3's UP/DOWN buttons. The buttons still work where they're reachable (wedge), and a board without the knob runs as before. First mockup: [`mockups/knob/sheet.png`](mockups/knob/sheet.png) (the old wheel, below; its script and `renderChooser` were removed Dec 6, 2026).

- **Ring:** categories, not screens: **TRANSIT · WEATHER · CLOCK · ANNOUNCE · CYCLE**, stopping at both ends (Nov 26, 2026; it wrapped before, and a quick flick could carry the choice round to the other end unseen). A turn past an end **bumps**: the underline goes 2 px on past its icon over 70 ms and eases back by 240 ms (`knobBump` in `draw.js`; on the wide strip the list pulls 2 px past its end instead); more clicks into the same end don't restart it while it's still going out, and after a flick it comes as the glide arrives. Hold-and-turn through the variants stops at their ends the same way (the lit dot goes a row past); a plain press still steps to the next variant, wrapping. (Nov 2, 2026: Sports moved to the phone only; AUTO renamed CYCLE, which opens the Cycle.) CLOCK and ANNOUNCE appear on boards that draw them. The server sends the ring (payload `knob`), so new categories need no firmware change.
- **Variants on the knob (peek chooser, Nov 2, 2026):** each category's variants are part of the knob: Transit `'L'` / bus / Metra / ticker (§5 *On the knob*); Weather conditions / 5-day / hourly / radar; Clock's faces (skyline, seventies, analog, day/night, gradient, those the board draws). **Twist** = category, **press** = next variant, **hold and turn** = step variants either way. A press on a live screen opens the chooser on the next variant. Each category opens on its last variant (`knob.sel`).
- **Look (peek; changed Nov 8, 2026):** while choosing, the screen the board was on stays, live, dimmed to 25% (it dims as the bar rises and comes back up as it drops); nothing behind the bar changes until the choice is made, then the chosen variant fades in (the screen fade, 125 ms out and 125 ms in), drawn from the payload (boards with `peek` get every section and `pv`, contract *Peek*, so the new screen is there at once). Before Nov 8 the chosen view itself filled the panel while choosing and slid in on every turn. Over rows 21–31, the **icon bar**: black band, one 7×7 icon per ring entry 12 px apart, centered (x 4, 16, 28, 40, 52 with five), rows 23–29; each in its **category color** (Transit Red Line red `#c60c30` at every station, Weather `#ffd040`, Clock `#f0e2c8`, Announce `#40e090`, Cycle `#3fd0e8`, the phone's cycle cyan), unchosen icons at 30%; a 7×1 underline in the chosen color on row 31; the chosen category's variants as 1 px dots in a column beside its icon (x + 8, 2 px apart, centered on row 26), the shown one in its color, the rest `#3a3a3a`. **More than five variants** (changed Nov 23, 2026; seven clock faces ran the column off the band): a window of five dots on rows 22–30 that scrolls to keep the shown one in the middle (it rests on the first or last slots at the ends of the list), and an end slot with more variants past it is dimmer, `#1c1c1c`; at night that end dot goes dark, leaving a plain window. Mockup: `mockups/knob/dots-window.png`, `dots-window-zoom.png` (`node scripts/mock-knob-dots.js`). Cycle's view is the phone's two-arrow symbol, anti-aliased in cyan. No text, no amber (amber means a live train). Mockups: the Knob Mode Chooser page (`scripts/mock-knob-modes/`).
- **Motion (ease-out cubic):** the bar moves, not the screen. A twist glides the underline along the icons (270 ms), each icon lighting as it passes, the variant dots coming back beside the new one when it's there; a press glides the lit dot along its column (300 ms). A turn mid-glide carries on from where the bar is. The bar rises as the chooser opens (240 ms) and drops away on a cancel (390 ms); a choice fades to the chosen screen instead. 1.5× the first mock's timing; tune on the panel.
- **Peek data on the board:** radar while raining shows the newest frame on hand, still; with none yet, an empty radar whose frame indicator fills in (loaded segments `#6a6a6a`) as frames land. The skyline uses the cloud strip on hand (fetched whenever skyline data arrives, not only on the Clock screen) and fades clouds in when it lands.
- **Twist and rest:** the first click opens the chooser on the screen the board is on; 1 s after the last click or press it commits. Resting back on the starting view closes it with no request (cancel).
- **Old wheel (before peek; removed Dec 6, 2026, every S3 build draws the peek chooser and a payload without `knob.vars` now leaves turns unanswered):** a blank panel with a sideways wheel across the top. The selection is 5x7 label white `#d8d8d8`, centered on baseline 7; its neighbors are Tom Thumb 38 px either side, fading to `#555555` with distance and clipped at the panel edges. Row 9 has one 3x1 pip per entry, 2 px apart, centered: the selection amber, the rest `#3a3a3a`; the commit turns the selection amber. It sat under the hand on the knob, which led to the peek chooser.
- **Writes through:** the commit is `POST /board/select` (with `v`, the variant), which sets the screen on the server as the phone would (it persists, the phone page shows it, and it ends any button override) and answers with the new screen's update, so a commit is one request.
- **Scheduling:** requests keep running while the peek chooser is open (the radar frames it shows may still be on their way); the commit goes out once nothing else is in flight. The encoder counts clicks itself, so turns made during a request arrive after it, not lost.
- **The knob's light (Nov 8, 2026):** the 5880's own NeoPixel shows the hovered category's color (the icon bar's color at a quarter brightness) while a chooser is open, so the hand on the knob sees the choice; it holds through the rest and the commit and goes out as the chooser closes. Dark otherwise, so it isn't a lamp at night. The firmware writes it only when the color changes (`Knob::light`, two short seesaw writes).
- **Settings:** `KNOB_REVERSE` in `secrets.h` flips the direction (saved to flash by a setup build; see *OTA updates*).
- **Open:** on the panel, the icons' legibility through the diffuser (train and speech bubble especially), the 30% icons and `#3a3a3a` dots at the night floor, the transition speed; confirm one count per detent and the direction on hardware.

### Knob menu (S3)
Decided Nov 25, 2026. The things worth doing at the board without a phone, off the main ring. Mockups: [`mockups/knob/menu.png`](mockups/knob/menu.png) (`node scripts/mock-knob-menu.js`, drawn by `renderMenu` in `draw.js`) and the Knob Control Menu page.

- **Getting in and out:** hold the knob down for **2 s** without turning it (`MENU_HOLD_MS`; the same length as the hold at power-on that opens WiFi setup). Nothing is drawn for the hold itself: the press opens the chooser as any press does, and at 2 s the menu takes its place over the whole panel, nothing chosen. Turning during the hold makes it hold and turn instead. Holding again closes the menu, and so does its EXIT item, or 15 s untouched (`MENU_REST_MS`). The release after a hold does nothing. Leaving fades back to the screen.
- **Items, in order:** SCREEN OFF · UNITS · WIFI SETUP · RESTART · EXIT. **Twist** moves along them, stopping at either end with the same bump as the ring (the underline 2 px past, back by 240 ms); **press** acts, on the release (so a hold can close the menu instead).
  - **SCREEN OFF:** the phone's Off (`bright: off`). The menu closes and the panel goes dark; any turn or press wakes it, as before.
  - **UNITS:** switches °F and °C (the board's `tempUnit`). The menu stays open and the icon follows.
  - **WIFI SETUP:** opens the board's setup network (below), keeping the saved networks. Asks first.
  - **RESTART:** shows `RESTARTING` and restarts. Asks first.
- **Asking first:** WiFi setup and restart need a second press. The first turns the item red with a question mark (`RESTART?`); a turn cancels it and stays on the item, and it lapses after 4 s (`MENU_CONFIRM_MS`).
- **Look:** five 9×9 icons low on the panel (rows 19–27, clear of the hand on the knob), 12 px apart and centered (x 3, 15, 27, 39, 51; on two panels 16 px apart from x 27, nothing else added); the chosen one in label white `#d8d8d8` with a 9×1 underline on row 30, the rest at 30%; its name above in 5x7, centered on baseline 15. The names say the item only; the units icon is the unit itself (`°F` or `°C`, drawn to fill the cell). Power ring, the ticker's tracked waves at 9 px with a corner dot for WiFi, a circular arrow, an X. White, not the chooser's category colors; no amber.
- **Settings write through:** SCREEN OFF and UNITS are `POST /board/set` (contract), the same as the phone changing them: they persist, the phone page shows them, and the answer is the update with the change in it. They need the server (weather doesn't work offline either); while one is on its way the knob waits. A server without `/board/set` (no `tu` in the payload) gets no menu.
- **Open:** on the panel, the one-pixel icons and the 30% ones through the diffuser and at the night level; whether 2 s with nothing drawn for it feels right; the knob's light during the menu (dark for now).

### OTA updates (S3)
Decided Oct 30, 2026, with more boards and other owners in mind: nobody should need the Arduino IDE after the first USB flash.

- **Settings in flash, not in the build.** WiFi networks, server, board ID, token, and panel tuning live in the board's NVS. A **setup build** (compiled with `secrets.h`, flashed over USB once) saves them; the **generic build** (no `secrets.h`) reads them, so one build runs on every board and carries no secrets. A board with no settings shows `NO SETUP`.
- **Pull from the server**, not a LAN push (ArduinoOTA): works wherever the board has WiFi, hotspot and work networks included, over the HTTPS and token it already uses. The server stores uploaded builds; `/board/version` offers a board the build it should run; the board downloads it into its unused app slot (the default TinyUF2 partitions have two 2 MB slots), checks its SHA-256, and restarts into it.
- **Channels:** `beta` and `stable`. Each board follows one, is pinned to a build, or is off (control page, Board tab). The owner's boards go on Beta; a build moves to Stable once it has run well there. Updates are automatic: owners who never open the control page still get fixes.
- **Install moment:** in an animation gap (or after waiting 2 min); the panel shows `UPDATING` and the percentage. It takes 10–30 s.
- **Trial and rollback:** the new build is kept once it has had a good update and run a minute; it rolls back to the previous slot if it can't reach the server within 5 min or restarts more than 3 times first, and isn't reinstalled until the control page's Try again. Rolling back is done by the firmware itself (the Arduino core marks every new build valid at boot, so the bootloader's own rollback never triggers).
- **Left alone:** boards running `dev` or `_dirty` builds (someone's test build); a board that reports no hardware.
- **Signed (Oct 31, 2026):** builds are signed with a key only the owner's computer and a main-only GitHub environment hold; the server and the board each check the signature, so a compromised server can't push firmware. CI signs and publishes each build of `main` to Beta with a deploy token that can do nothing else.
- **Later (some done since):** CI publishing straight to Beta (today CI builds the generic `.bin` as an artifact and the owner uploads it); a browser-based first install with WiFi entry (ESP Web Tools + Improv), so a new owner needs no IDE at all; per-board tokens before boards of different owners share one server (today every board shares `BOARD_TOKEN`).

### Boards for other people (keys and WiFi setup)
Decided Oct 31, 2026.

- **Own token, own link:** a board for someone else gets its own token (a buyer could read a shared token out of flash) and a control link, `/board/c/<link>/`, that controls only that board: no other boards, firmware builds, logos, or keys; updates Automatic or Off. The maker's boards keep the shared token. Issued from the control page (Board tab → Owner link), which writes the board's `secrets.h` block.
- **WiFi without USB:** the board opens its own network (WPA2 when it has a setup password) with a setup page every address leads to. **The panel shows it as a QR code** (Nov 25, 2026; boards go out without a label): `WIFI:T:WPA;S:…;P:…;;` at one LED per module, dark on a field of the secondary grey (dark on lit is what cameras expect, and the dimmer field keeps the diffuser's glow out of the dark modules), with the name and password beside it for typing: in the small font on up to two lines each on one panel, on the second panel in 5x7 under `SETUP WIFI` on two. The code is made on the board (`qr.h`: versions 1–3, 29 modules at most, what fits 32 rows); a name and password past its 53 bytes get the old `SETUP WIFI` and name. **Unverified: whether phones read it through the gridded diffuser.** Chosen over Improv/Web Bluetooth because iPhones can't do Web Bluetooth. Opens with no networks saved, after 10 min joining none, after a just-entered network fails, when the knob is held at power-on, from the knob menu's WIFI SETUP, or on a knob press at `NO WIFI`; closes after 15 min with no phone on it when it has networks to retry.

### Access
- **Secret URL, no login.** The control page lives at an unguessable path (e.g. `/board/<random>`), with the path stored as a Fly secret (`BOARD_CONTROL_PATH`). Anyone with the link has control; acceptable for a hobby board. Rotate the secret if the link leaks.

---

## 11. Connectivity

- WiFi is kept in the board's flash settings: written when the board is set up (the control page's Set up a board, `scripts/setup-board.js`, or a setup build's `secrets.h`), and changed later on the board's own setup network and page (`firmware-s3/README.md`). It cannot be changed from the phone page, since the board needs WiFi to reach the server.
- **Network list:** home, work (visitor), and **phone hotspot** can all be saved; the board tries each in order and moves on if a network is missing or portal-blocked. The hotspot is the last-resort fallback anywhere (data use is small: ~1 KB per 30 s plus radar frames).
- **Portal detection:** after connecting, the board requests `/board/ping`, which returns `{"ok":1}`. Anything else (HTML, redirect) means a captive portal.
- **Status screens** instead of silent failure: `WIFI OK`, `PORTAL` (with the board's MAC address shown, for IT), `NO WIFI`. On an S3 with a knob, `NO WIFI` has a third line, `PRESS FOR SETUP` (`PRESS THE KNOB FOR SETUP` on two panels): the board keeps retrying, and a press opens the setup network at once instead of after the 10 minutes (the knob is read during the waits between rounds, not while a join is being tried).
- **Status NeoPixel** (on the board, behind the panel, very dim): blue during each request, yellow/amber/red while connecting (joining, portal, no WiFi or server), dim red after a failed request, white at startup after a watchdog reset, red at startup after a crash. The `status_led` setting: 2 all, 1 no fetch light, 0 off. Colors in `firmware-s3/README.md`, "Status LED".
- **Work visitor WiFi:** assume a captive portal until verified. Fixes in order: phone hotspot (works immediately), ask IT to whitelist the MAC, use a portal-free network if one exists, or use a travel router that clears the portal and rebroadcasts WPA2.
- **Bluetooth:** considered and declined. The ESP32 can't run WiFi and BLE at once, and using the phone as the data source would need a native app and stall whenever iOS suspends it.

---

## 12. Open questions

- On-panel checks: yellow rows, `CG GROVE` (C and G are close at 3x5) and `ASHL/63` beside three wide times, dimming factors, dim-color floors, Tom Thumb `M`/`N` legibility (3px wide; may need widening like `W`), 3x5 bolt legibility.
- Whether the work visitor WiFi has a captive portal (check with a phone).
- On-panel check: lowercase `m` legibility (diffuser glow between the humps), and whether `4m` needs a 2px gap.
- Busy stations: whether rows swap too often at rush (if so, raise `SWAP_MARGIN` in `arrivals.js`).

### Sports screens beyond baseball (mockups, not built)
Same frame as the baseball Bands layout: 12-row team-color bands (abbreviation left, score centered at x30), divider row 24, bottom line on baseline 31, status panel right. Pregame: records in the panel, `TODAY` (or the day) bottom left, start time bottom right. Final: winner's score amber, records in the panel, `FINAL` bottom right.

- **NFL** ([mockup](mockups/nfl.png)): panel = quarter (`Q3`, Tom Thumb) over the game clock (5x7). Possession = small amber football inside the band between abbreviation and score. Bottom line = down and distance left (`2ND & 7`; amber in the red zone, e.g. `1ST & GOAL`), ball spot right (`GB 35`); the longest case still fits (35 + 17 px).
- **NBA** ([mockup](mockups/nba.png)): panel = quarter over the clock; under a minute the clock shows tenths (`38.4`, amber). `HALF` replaces both at halftime. Bottom line = a scoring run in amber (`CHI 8-0 RUN`) or timeouts left (`TO 2` ... `TO 1`). Three-digit scores fit the score box. Final shows `FINAL/OT` for overtime.
- **Data:** no free official API like MLB's; ESPN's unofficial scoreboard JSON is the usual source (free, undocumented, can change).

## 13. Parked ideas

Separate board location independent of the station · Cubs/Sox scores (16x16 logos from a sprite sheet, personal use) · trains + buses on one 64 screen (declined Nov 23, 2026; two panels showed both until Nov 27, when buses got their own screen there too, §5 *Buses*) · leave-by line · Divvy · Metra row (replaced Nov 27, 2026 by the Metra screen, §5 *Metra*) · approach track · custom clock digit styles (Chunky, Outline) · timeline strips · merging short-turns into their direction's row with a marker · tap-to-switch via onboard accelerometer · I2C rotary encoder · big-number bus layout (route number left, name + times right; tried and declined in favor of the standard rows) · first-train time under the overnight clock (needs CTA GTFS schedule) · CTA alert headline scroll (cut to minimize animation) · full-screen CTA alert text screen (cut; indicators only) · CTA-style alert circle after the destination name on the ticker (declined: collides with long names and two-digit times) · blinking/alternating clock colon (cut to minimize animation) · transit row scrolling/paging for 6–7 destination stations (post-v1) · Bluetooth WiFi provisioning from the phone · run numbers in line color on chronological rows (declined: the color block scans faster, and Brown/Purple read dim as thin strokes) · `MIN` suffix on chronological rows (declined in favor of lowercase `m`) · per-pixel rain/snow from MRMS `PrecipFlag` (GRIB2; replaces the v1 temperature heuristic if the decoder fits in memory) · animated weather icons (built for the S3 and removed Nov 1, 2026: rain falling, clouds drifting, rays and stars twinkling, a flickering bolt; none of them looked right on the panel, so weather icons are always static).

---

## 14. Clock screen: skyline face

Designed Oct 17, 2026; revised for the S3 Oct 31, 2026. An ambient clock face: the skyline seen from the lake across Navy Pier, with the Centennial Wheel front and center (on the two-panel board the scene sits on the left panel, with a lighthouse on the right: wide-spec §6), drawn for the current weather and time of day. Mockups: [`mockups/weather/lake/`](mockups/weather/lake/sheet.png) (`sheet.png` has every state, `night-motion.png` the animation), made by `node scripts/mock-weather-lake.js`. The mock is the pixel reference for the scene; where it differs from this section (text at the top, Auto text mode, reflections, the fixed sunset spot), this section wins. Drawn by `draw.js` `renderSkyline`.

**Clock screen.** A new screen, `clock`, added beside Transit, Ticker, Weather and Baseball (no v2 screen framework needed). Its look is a per-board **clock face** option (`clockFace` on the phone): `skyline` was the first; the faces built since are in §16–§20 and wide-spec. The knob ring gets CLOCK, which opens the chosen face. It's chosen directly, from the phone or the knob, or takes a turn in the Cycle (§10). The skyline face still shows the weather (state and temperature); it just lives under Clock rather than Weather.

**Needs the `skyline` capability.** The phone page doesn't offer Clock for a board whose firmware doesn't report it (`hk`), and the server never sends `clock` to one (it falls back to Transit).

### View
- The viewer is on the lake on Navy Pier's axis (41.8917, -87.590), facing west. Each landmark's x is its real bearing at 1.3 px per degree (pier axis = x 32). Heights are real angular heights at 2.4 rows per degree, about 1.8× vertical exaggeration.
- Rows 0–25 are sky and city (the shore is row 25); rows 26–31 are the lake. Row 26 is a row of open water between the skyline and the text (rows 27–31), so the two never touch.
- Left to right: Willis (far left; drawn tall for legibility rather than to scale), Aon, St. Regis (the closest supertall, so it looks tallest, as in photos from the lake), Trump, Lake Point Tower (directly behind the wheel; its top shows 2 rows above the rim, rows 9–10, a short black block that frames the wheel), Hancock. Background mass fills the gaps: the Loop on the left, Streeterville on the right. Only Willis and Hancock are drawn to be recognized; the rest are plain slabs, to keep the focal points few.
- **Willis** is a staircase stepping down to the right, not to scale: 21 / 17 / 13 / 9 rows, 3 / 2 / 2 / 2 px wide, with twin antennas (4 and 3 rows) on its top step (decided Nov 27; the realistic 4 km version, 15 rows, didn't read).
- **Hancock** has symmetric 4-6-8 px steps around x 53 and twin antennas of equal height, at full height (the text no longer sits above them).

### Buildings and lights
- Every building, background included, and every antenna mast is unlit (black) day and night. By day they're a silhouette against the sky; at night only the windows draw the city.
- **Night windows:** 45% of window slots (even columns, odd rows) are lit, 30% of those bright amber `#ffb050`, the rest `#8a5c20`, from a fixed seed so the pattern never changes. Background mass gets windows only right of the wheel. No windows around the pier (x 19–44, rows 19 and below) or behind the wheel, so the pier's string lights are the only amber there, and none on the shore row (25), so no light sits right on the water.
- **Hancock beacons:** red, night only, pulsing together: a smooth 4 s cosine between dark red `#401010` and bright red `#ff2020`, never off. Not a hard blink, which read as a tornado warning before its pulse (§2); the warning pulses faster (2 s) and never as dark.

### Centennial Wheel and Navy Pier
- **Wheel:** a 12 px hard-edged rim (rows 11–22) centered on the x 32 pixel boundary, a 2×2 hub, A-frame legs from the hub to the pier (feet 5 px either side of center), and a crossbar on row 24. No spokes and no gondolas: the rim on its A-frame is what reads as the wheel. Hard edges throughout.
- **By day** the rim is white and the frame (legs, hub, crossbar) a darker grey, so the two read apart: rim `#dce0e6` with frame `#565c68` on blue, dark or mid-grey skies; rim `#eef0f4` with frame `#4a505c` on mid greys; all `#262a32` on bright skies (fog, snow). Clouds drift, so the server picks the color once per cloud strip from the strip's average over the rim rows; it doesn't change as clouds pass.
- **At night** the rim is rainbow LEDs, soft and slow: soft hues (saturation 70%, value 90%) turning around it once every 30 s, smoothly (the panel redraws the skyline 20 times a second); legs and hub dim `#4a4a66`. The rim, beacons and pier bulbs switch on when the sun drops below 0.5° (the real wheel lights at dusk).
- **Pier:** a flat deck 8 px either side of the wheel's axis (x 24–39): a lit top row on row 25 (`#6a6460` by day, `#2a2834` at night) and a darker face on row 26. At night, string-light bulbs every 3 px (x 24, 27 … 39) in `#c09050`.
- Also tried and declined: flags on the pier, the Grand Ballroom dome, a pier running toward the viewer in perspective, gondolas, 6 or 8 spokes, a soft-edged rim.

### Sky
- **Sun (day):** a 7 px soft-edged disc `#ffd040` at x 38–44, rows 2–8.
- **Sun (sunset):** drawn behind the city, low on the skyline, at the day's sunset bearing. Real bearings run from about 238° (December) to 302° (June), which at the skyline's 1.3 px per degree would put the sun off the panel at both ends, so the sun has its own scale: x = 32 + (bearing − 270) × 0.8, which spans x 6–58 over the year. Left of the wheel in winter, right in summer.
- **Moon:** the day sun's spot and size, `#a89c70` (kept dimmer than the text), at its real phase, with soft edges. Shown all night whenever at least 3% is lit; it ignores moonrise and moonset (a deliberate simplification).
- **Stars:** 14, about half twinkling (4, 6 or 12 s cycles). They stay off the buildings and the moon, out from between the Hancock antennas (a star there blurred what they were), at least 3.5 px clear of the wheel's rim (a star beside the rim read as part of the wheel), and never touching another star, corner to corner included. Bright ones are a soft `#a8aebc`, not white; dim ones `#5a6070`.

### Water
- **One solid color per scene** (decided Dec 5, 2026; was a two-color gradient with ripple dashes sliding opposite ways on alternate rows, which read as lines on the panel and, at night, as black with blue spots). Day, sunset and the weather looks keep their own hue, flattened to one color. **Every night look is the same navy** `#06123c`, pure blue at panel level 6 on the night curve (the old night water was below the panel's lowest level, so only the dashes showed).
- **Highlights fade in place:** each water row is cut into cells (8, 10 or 12 px) drifting slowly one way, nearer rows faster; a cell shows at most one highlight (60% of fade cycles), 2–4 px long, fading up and down at a new spot each cycle (from the integer hash, so `draw.js` and `draw.cpp` agree), in the scene's highlight color (`wat[2]`, a lighter shade; night `#141664`, level 22). Under a low sun the highlights in the glitter path take its color.
- **Wind** (Dec 6, 2026): at 15 mph or more the water is choppier: the highlights run one speed step faster than the board's Ripple setting (1000 → 500 → 250 → 180 ms) and 35% lighter. Ripple set to off stays still. Server only (`rip` and `wat`), so it reaches every firmware.
- **Glints:** single water pixels under the sun (day, sunset) or the moon (night) brighten for 200 ms, 1–3 at a time, in a band 5 px either side of the sun's or moon's x (sunset: the glitter path, `#ffd080`; day: `#c8d8f0`; moon: `#a89c70`, scaled by the lit fraction). Positions and timing come from a hash of the tick, so `draw.js` and `draw.cpp` agree.
- Highlights and the glitter path stay out of the text boxes plus 1 px, so nothing moves beside the digits. A winter sunset (sun at x 6) puts the glitter path under the temperature, where it's hidden; accepted.
- Reflections: dropped for now (they'd sit under the text). Mocked in `options.png` if revisited.

### Temperature and clock
- Always at the bottom, over the water (baseline 32, rows 27–31), in lit white `#d8d8d8`, Tom Thumb. Temperature from x 0; clock flush to x 63. No drop shadows, no AM/PM (as on the other clock faces).
- Widest cases, measured with `fonts.js`: `-12°` / `100°` 14 px (x 0–13), `12:59` 17 px (x 46–63). The pier sits on rows 25–26, above the text.
- The clock is always on: this is a clock face. Temperature is always on too.
- **Watches and warnings** replace the temperature (the clock stays): the glyph (bolt for severe thunderstorm, funnel for tornado), 3 px, then `WATCH` or `WARNING`, in the warning colors (watch yellow `#ffd800`, severe warning orange `#ff8000`, tornado warning red `#ff2020`, pulsing as everywhere, §2). The widest, the funnel + `WARNING`, is 36 px (x 0–35), still 10 px clear of the widest clock. Mockup: [`warnings.png`](mockups/weather/lake/warnings.png).

### Choosing the state
The server picks the state; the board never interprets weather codes. Without weather (no key, or WeatherAPI down) the sky is drawn as clear for the time of day (Dec 6, 2026; it was a fixed night sky).

**Time of day** comes from the sun's elevation, computed on the server (NOAA low-precision solar position, no dependencies; prototype `sunPos` in `scripts/mock-skyline-dusk.js`). The sky doesn't snap between looks: the server blends keyframe skies by the exact elevation on every update (~30 s), so dusk deepens gradually. Mockup: [`dusk.png`](mockups/weather/lake/dusk.png) (Oct 31, 2026, 5:00–6:50 PM), the reference for these colors.

| Sun elevation | Keyframe (clear) | Sky, top → horizon |
|---|---|---|
| 12° and up | day | `#08245a` → `#1a4a8e` (row 18) → `#3a6eb0` |
| 6° | golden hour | `#14347a` → `#3a62a0` (14) → `#b89880` (22) → `#f0b868` |
| 1° | sunset | `#1a1440` → `#5a2a5a` (9) → `#c0503a` (17) → `#f08a30` (23) → `#ffb848` |
| −3° | dusk | `#0e1040` → `#30285e` (12) → `#80406a` (20) → `#c86a50` |
| −6° | end of civil twilight | `#06103a` → `#22306a` (18) → `#4a4a88` |
| −10° and below | night | `#000006` → `#0c1430` |

- Between keyframes each row's color is mixed linearly by elevation; water colors blend the same way (values in `skyline.js` `KEYS`; solid since Dec 5, 2026).
- **Mornings** use the same keyframes in reverse, except the sunrise sun isn't drawn (it rises behind the viewer, over the lake).
- **City lights follow the sky:** the lights are on all along; the darkening sky is what shows them. All of the 45% fade up together from black between 1° and −6° (full at −6°); stars appear between −4° and −9° (0 → 14).
- **Sun height:** at the skyline's real 2.4 rows per degree (center row 21 at the horizon, hidden by the buildings). Above ~8° it would leave the panel, so between 8° and 14° it slides to the day spot (x 38–44, rows 2–8). In late fall and winter it sets behind the Loop towers (on Oct 31 it's hidden behind Aon and St. Regis from about 5:15 PM), so the glow carries the sunset; in summer it sets right of the wheel over lower buildings.

**Weather** comes from the current condition code and cloud cover (WeatherAPI's `current.cloud`, which the forecast request already returns), first match wins:

| Condition | State |
|---|---|
| code 95–99 | Thunderstorm |
| code 51–67, 80–82 (drizzle, rain, freezing rain, showers) | Rain |
| code 71–77, 85–86 | Snow |
| code 45, 48 | Fog |
| cloud cover over 85% | Overcast |
| 50–85% | Mostly cloudy |
| 20–50% | Partly cloudy |
| under 20% | Clear |

- Codes 0–3 (clear through overcast) are ignored; cloud cover sets the cloud state instead, since WMO codes have no "mostly cloudy".
- The dusk keyframes apply to Clear, Partly and Mostly cloudy. Overcast, Rain, Snow, Fog and Thunderstorm blend their own day and night variants across 1° to −6°.
- Precipitation intensity (light / moderate / heavy) comes from the code: 51/53/55, 61/63/65, 71/73/75, 80/81/82, with 56/57/66/67 and 77/85/86 as light / heavy pairs.

### Weather states

| State | Look |
|---|---|
| Clear day | blue gradient, sun |
| Partly cloudy | wisps over the blue: noise stretched ~10× wider than tall, cut into two flat white tints (35% and 70%), down to row 16 |
| Mostly cloudy | denser wisps down to row 20, blue still showing (not overcast) |
| Overcast | a full textured deck: noise, lighter where thin, darker where thick, lighter toward the horizon |
| Rain | a darker deck, 2 px slanted blue streaks |
| Snow | grey sky, flakes, snow on every roof edge and on the pier |
| Fog | the city fades into the fog with height, the antennas with it (Dec 5, 2026: they were drawn black over the fog); tower tops disappear |
| Sunrise | pastel blue to peach; no sun (it rises behind the viewer, over the lake) |
| Sunset | purple to orange, sun setting behind the buildings, lit cloud bands, glitter path |
| Twilight | deep blue, city lit, a few stars |
| Clear night | stars, moon, city lit |
| Partly cloudy night | city-lit wisps (`#4a4048`) across the moon |
| Overcast night | warm grey deck (the city's glow on the clouds) |
| Rain night | dim streaks over the lit city |
| Snow night | pink-orange sky (streetlight glow on snow clouds), flakes, grey roof edges |
| Fog night | windows and wheel through the fog, beacons on top |
| Thunderstorm | dark deck, rain, and quiet lightning: a soft glow in the cloud deck with a faint pixel-art bolt inside it (below) |

Also tried for clouds: puffy cumulus (soft-edged, then pixel art with three flat tones; both declined), broken cirrus streaks (declined: they read as dashed lines), and soft-edged wisps (the alternative to the two flat tints).

### Rendering: who draws what
The scene is drawn in layers, back to front. The server renders what's expensive and changes rarely; the board draws only what moves.

| Layer | Drawn by | Notes |
|---|---|---|
| Sky gradient | board | from 2–4 color stops in the payload |
| Sun, moon | board | position, phase from the payload |
| Cloud strip | server | scrolls on the board (below) |
| City silhouette, windows, wheel frame, pier | board | fixed geometry: generated into `assets.h` by `build-firmware-assets.js` from one JS definition that `draw.js` also uses |
| Fog, snow on roofs | board | from the state |
| Rain, snow, lightning | board | |
| Wheel rim, beacons, stars, string lights | board | |
| Water, ripples, glitter path | board | |
| Temperature, clock | board | |

**Cloud strip:**
- The server renders the clouds as a strip 128 px wide and 27 rows tall (rows 0–26) that tiles seamlessly (the noise wraps at 128), indexed at 4 bits per pixel (transparent plus up to 15 shades, enough for the overcast deck's texture): about 1.7 KB.
- The strip has nothing to do with radar: its shape comes from the weather kind (cloud cover and code from WeatherAPI), generated on the server (`clouds.js`). The board downloads it once by id (`GET /board/sky/<id>`, 1664 bytes) and keeps it; the payload carries the id and each index's color and opacity, so dusk recolors the same strip without a new download. A new id comes only with a new kind of sky.
- The board draws it at x offset `floor(now / 4) % 128` (1 px every 4 s, from wall-clock time so every renderer agrees), behind the city, so clouds pass behind the buildings.
- Night wisps and decks use the same strip with a night palette.

**Payload** (`skyline` object; exact fields in `contract.md`): drawing parameters, not a state name. The server turns the state into: sky stops, water colors, wheel day color, lights on/off, window and star levels, sun x/y and visibility, moon phase, cloud strip id and palette, fog level, roof snow color, precipitation kind and intensity, lightning on/off, boats allowed, temperature text. The board has no per-state branches: it draws the layers from these values, so `draw.cpp` stays small and a new look needs only a server change.

**Determinism:** every random element (twinkle phases, rain and snow positions, lightning timing) comes from a hash of the tick and a fixed seed, never a running random generator, so `draw.js`, `draw.cpp` and the parity test agree pixel for pixel.

### Animation
Ambient and slow, on a 100 ms tick:

| Element | Motion |
|---|---|
| Wheel rim (night) | soft rainbow (saturation 70%, value 90%) turns once every 30 s; per board `wheelSpeed`: still, 60 s, 30 s, 15 s |
| Beacons (night) | `#401010` ↔ `#ff2020`, smooth 4 s cosine |
| Stars (night) | twinkle, 4–12 s cycles; per board `twinkle` off holds them steady |
| Water | highlights fade in place over rip × 6.4–9.2 ms and drift one way at rip × (10 − row) ms a pixel (rip 500 by default: about 3–5 s a fade, 2.5–5 s a pixel), sub-pixel; per board `rippleSpeed` sets rip: still (highlights held), 1000, 500, 250 ms |
| Glitter path | at sunset, the highlights under the sun take its color; only while the sun shows over the buildings (no sparkles: they were distracting) |
| Clouds | strip glides 1 px every 16 s by default, sub-pixel like the ripples (each pixel mixes its two strip columns by the fraction of the step); per board `cloudDrift`: off (still), slow (16 s), normal (4 s) |
| Rain | 2 px streaks gliding 1 px every 200 ms along their own line (sub-pixel: the head fades in, the tail out), straight down, or 45° with a cross wind of 8 mph or more; each streak falls past the shore to its own row of water (26–31), skipping the text boxes, so nothing ends along the waterline; 8 / 16 / 26 streaks for light / moderate / heavy (slowed and thinned so the storm stays in the background). Per board `rainSpeed`: 400, 200, 100 ms |
| Snow | 1 px down every 700 ms (3.5× the rain step), into the water like the rain, a 1 px sideways step about every 2 s per flake; 6 / 12 / 20 flakes |
| Lightning | a strike every 20–40 s (from the hash): the whole sky flashes toward `#8a80b0` (peak 35%), brightest in a patch of the cloud deck (about 22 × 8 px, peak 80%), with the bolt (1 px core, flat violet edges, one branch, ending above the Trump roof; a touch of lavender `#b8b0e8`, peak 80%) inside it. Rises over 0.15 s, fades over 1.2 s: a quick flash that still eases in and out (the first version, 45% / 35% over 3 s, was too subtle). Mockup: [`storm.png`](mockups/weather/lake/storm.png), row BOTH |
| Weather changes | a new skyline crossfades in over 4 s (eased), once its cloud strip is on hand (no bare-sky gap) and any running fade has ended; a strip arriving for the sky on screen fades its clouds in. Off the clock screen a new skyline is taken at once. Reference: `createSkylineFader()` in `draw.js`, `draw::SkylineFader` |
| Boats | by day the sailboat on :00 and :30 and the speedboat round trip on :15 and :45; from sunset to midnight the sailboat alone, under lights (below) |

- This screen is the exception to Minimal animation (§2): it has no times to protect, apart from the clock, which only changes at the minute.
- Fetches still go in the scheduler's gaps, and the scene holds still while one runs. How long a fetch stalls the S3's loop needs measuring on hardware.

### Boats
A boat crosses the lake **at every quarter hour** by day, alternating: the sailboat on :00 and :30, the speedboat on :15 and :45. In the evening the sailboat keeps crossing alone, under lights (below). Mockups: [`boat.png`](mockups/weather/lake/boat.png), [`speedboat.png`](mockups/weather/lake/speedboat.png).

- **Sailboat:** a white sail `#e8ecf0` on rows 21–24 (mast on the leading side), in front of the city; a hull on rows 25–26 (6 px deck row, 4 px keel row) whose color changes with the crossing (Dec 6, 2026): red `#c02828` / `#7a1818`, green `#2aa05a` / `#1a6038`, yellow `#e8b020` / `#8a6814`, orange `#e8701c` / `#8a4010`, picked from the quarter hour's index. No blue (it blends with the water) and no white or grey (it blends with the sail). The owner prefers the sailboats: a tall ship, a tour boat and a dinner cruise were mocked and dropped. Starts off-panel at the quarter hour and moves 1 px every 800 ms (about 56 s edge to edge). Left on :00, right on :30.
- **Speedboat** (loosely the Seadog tour boat): three rows: blue and white passengers (row 24), a 14 px yellow deck `#ffc020` with the bow raked forward (row 25) and a white bottom (row 26), with a white spray plume trailing behind (9 / 6 / 3 px on rows 26 / 25 / 24, fading out). No helm or windshield. Fast: 1 px every 150 ms, about 13 s across including the plume. It runs out left, **turns around off-panel**, waits about 4 s, and comes back heading right; one round trip of about 30 s.
- Both sit entirely above the text rows, so they never hide behind it; they pass in front of the pier and wheel and are drawn from the board's clock, so no fetch is needed.
- **When:** sun above 0°, no rain, snow, fog or thunderstorm, and 40°F or warmer. The server sends `boats` true or false.
- **At night** (Dec 6, 2026): from sunset up to midnight on the local clock, under the same weather and temperature rules, the sailboat keeps crossing on :00 and :30 and the speedboat stays home. It dims with the window level (the sail to a faint `#2c2e3a`, the hull to 35%) and, once the scene's lights are on, shows a white masthead light `#f0f0e0` on the top of its sail and a side light on its bow pixel: red `#ff3030` heading left, green `#30d060` heading right, as a boat shows them. The server sends `nb` for it; `boats` stays daytime, so older firmware draws nothing after dark. Still to see on a panel: whether the dim sail shows at all, and whether the side light reads beside the amber windows.
- On the two-panel board the boats pass behind the lighthouse (wide-spec §6).

### Board requirements (S3)
- Memory is not a constraint on the S3 (2 MB PSRAM): the cloud strip (1.7 KB), the city layer and the scene buffers can all stay resident.
- **No dim-color floor on this screen** (found on the panel, Nov 1): the floor (§4) lifts any pixel too dark for the panel to its brightest channel at the bottom step. On the skyline that turned the whole night sky and water into one flat blue and night clouds into a patchwork of pure red, blue and tan. Skyline frames opt out (`Frame::floor = false`, `color.cpp` `levels(..., floor)`): pixels too dark for the panel go black (the night sky is black on the panel), and channels just under the bottom step round to it instead of truncating, so a dim near-grey cloud stays grey while a dim red (the beacon) stays red. Everything brighter is unchanged; other screens keep the floor.
- **Full-depth color at every brightness** (also seen on the panel): the S3 uses its "CircuitPython look" curve (gamma 2.2 with 565 / 6-bit truncation, to match the old board) only at 100% and its night curve (gamma 2.6, full depth) below. At 100% the truncation collapsed the skyline's dark gradients into a few flat colors while dimmed it looked right. Skyline frames always use the night curve (`device.cpp` `scene_pipe_`), so they look the same at every brightness.
- On the panel's CircuitPython-look curve the bottom step is a channel value of about 53 (gamma 2.2 level 8): night colors below it vanish (sky, water, thin clouds), colors at it show at the step.
- Built: server parameters (`skyline.js`, `sun.js`), cloud strips (`clouds.js`, `GET /board/sky/<id>`), the reference renderer (`draw.js` `renderSkyline`), and the S3 port (`draw.cpp` `render_skyline`, pixel-identical over the `skyline *` scenarios). The S3 fetches the strip only on the clock screen, redraws twenty times a second there, lets fetches run any time (no times to protect), and reports `hk=skyline`. The buttons' screen cycle includes Clock on the S3.

### Open
- On the panel: the near-floor colors above, and whether the moon is dim enough. (Glints read as noise on the panel and were removed.) The night snow sky was raised to levels 5–15 after the old one (0–5) banded into black, magenta and red.
- Moon crescents: a plain sliver, earthshine (the unlit part as a faint disc, likely lost to overnight dimming), or a brightened sliver.
- Sunset sun height: how much of the disc shows above the skyline at the low and high ends of its x range (it crosses different buildings through the year).
- Reference: `draw.js` `renderSkyline` (previews: `node scripts/preview-skyline.js` → `previews/skyline-*.png`; live in the simulator's Clock panel). The mock scripts are design history; where they differ, `draw.js` wins.

---

## 15. Announce screen (four styles built)

Designed Nov 1, 2026 as the Message screen; built Nov 1, 2026 as **Announce** (the name the knob and phone use). The owner puts a short note on their own board: "Dinner at 7", "Welcome home!". Mockups of all nine styles: [`mockups/messages/sheet.png`](mockups/messages/sheet.png), made by `node scripts/mock-messages.js`. Payload and pixels: contract, *Announce*.

### Mode
- **A screen, `announce`**, chosen from the phone or the knob (ANNOUNCE, 39 px in 5x7, after CLOCK on the ring), or one of the Cycle's turns (§10), or the night screen.
- **Owner only:** set on the board's own control page (an owner link or the board's control link). No send links for other people.
- **One message per board.** A new one replaces it. **No expiry:** it stays until replaced, and persists across restarts like the rest of the board's state. Choosing another screen keeps it for next time.
- **Presets:** up to 8 per board, kept on the page; tap one to load it into the message.
- **No message set:** the screen says `SET A MESSAGE` / `ON YOUR PHONE`.
- **S3 only**, like Clock (§14): firmware reports `announce` in `hk`; the server never sends the screen to other boards (they get Transit) and leaves ANNOUNCE off their ring.

### Text
- **One screen:** the text must fit the chosen style without paging (the credits roll scrolls, so it takes up to 16 lines). The server rejects text that doesn't fit (400); the phone page disables styles it doesn't fit ("too long").
- Characters: printable ASCII, Latin-1 and the punctuation phones substitute (curly quotes, dashes, ellipsis, bullet, euro). Anything else (emoji) is dropped. Line breaks force a new line. Up to 160 characters.
- The server lays the text out (`messageLayout()` in `draw.js`, shared with the phone page) and sends the lines; the board only draws them.

### Styles
Picked per message; each style fixes its own colors. Built:

1. **Note:** 5x7 text, wrapped and centered, up to 3 lines; when it doesn't fit, uppercase Tom Thumb up to 5 lines.
2. **Typewriter:** 5x7 amber from the left edge, typed out once when the message appears (90 ms a character), then a blinking block cursor.
3. **Big word:** 5x7 at 2x (about 5 characters), shaded pink to amber.
4. **Credits roll** (built Nov 1, 2026): 5x7 lines, centered, 10 px apart, rise from below the panel 1 px every 150 ms (about 7 px/s, a new line every 1.5 s) until the last one leaves the top, then 1.5 s blank, looping. The top and bottom 3 rows fade the text in and out. Whole-pixel steps at a steady pace: sub-pixel blending smears 5x7 text on the panel. The mockup's sender line isn't built (there's no sender field).

**Split-flap** (10 × 3 small flaps) was built and removed the same day (Nov 1, 2026): it didn't look good on the panel, with or without a gap at the split. Saved split-flap messages load as notes.

Not built yet, in order: **icon + text** (13 px icon with a 2-frame idle loop: heart, cake, house, coffee; each its own style), **speech bubble** (a pigeon), **marquee** (chasing bulbs), **crawl**. Also from the mockups, not built: the big word's sparkle and countdown variants, the typewriter's green phosphor.

This screen is an exception to Minimal animation (§2), like the skyline face: it has no times to protect. The typewriter's intro, and the credits roll's pass, start over when the screen is shown and when a new message arrives, not on every update.

### Phone page
- An **Announce** tab: a preview of the draft drawn by the board's renderer (tap to replay its intro), the text field, a fit line ("Fits Note · 2 of 3 lines"), the four styles as tiles drawn with the draft (or a sample when it doesn't fit), **Show on board** (sets the message and the screen; "On the board ✓" when it's already up), **Save as preset**, and the presets list.
- While Announce is on the board, edits go up about a second after typing stops.
- Announce is also in the Screen picker (now two rows of four).

### Open
- Which icons ship first, beyond heart, cake, house and coffee.
- What the countdown variant counts down to, if it isn't just text.
- On the panel: the marquee's 1 px bulbs through the diffuser, white on Pink and Yellow crawl bands.

## 16. Clock screen: seventies face

Built Nov 1, 2026: the clock screen's second face (phone page, Clock: Face **Seventies**), S3 only. Picked from the round 3 clock mockups (`scripts/mock-clock/`).

- **Time:** `h:mm` (12-hour, no AM/PM) in the VCR digits (§3), centered in columns 0-52, digits on rows 5-15. Each lit pixel takes its row's color: sunflower `#ffc23a` (rows 5-8), orange `#ff7414` (9-11), rust `#d2361a` (12-15), so the bands stay put while digits roll through them.
- **Stripes:** three 2 px stripes in the same colors, sunflower inside, run along the bottom (rows 23-24, 26-27, 29-30) and turn up the right edge (columns 56-57, 59-60, 62-63) on quarter circles around (54, 21). Exact pixels: contract, *Seventies*.
- **Motion:** the minute roll only (`svt.clock`, the same per-digit roll as every clock).
- **Fallback:** a board whose firmware doesn't report `seventies` gets the skyline face.
- **Power:** the stripes are about 330 lit pixels at full color; more than the transit screen, well under the ticker.

## 17. Clock screen: analog face

Built Nov 1, 2026 from the Oct 17 mockup A1 (§14 *Clock faces*), S3 only.

- **Dial:** 31 px on the left (a dim `#333333` circle, hour ticks with 12, 3, 6 and 9 longer). Hands from a 60-entry endpoint table drawn as aliased lines, so they step in whole pixels: hour (7 px) and minute (11 px) in `#cccccc`, a ticking amber seconds hand (13 px).
- **Right column:** weekday (Tom Thumb; Wednesday shortens to WED, the only name wider than 31 px), date in 5x7 (`NOV 1`), and the current weather icon and temperature (board unit). Without weather the bottom line stays empty.
- **Motion:** the seconds hand, once a second.

## 18. Clock screen: day/night map face

Built Nov 1, 2026, after Tidbyt's day/night map, S3 only.

- **Map:** the world at 5.625° a pixel (64 x 26: 84° N to 62° S, Antarctica left off), land from Natural Earth 110m (`scripts/build-world.js`) colored from NASA's Blue Marble (lifted for the panel, snow capped at a soft grey-white, 24 colors). Blue sea (`#1e4f80`; darkened Nov 8, 2026, since the panel showed the first blues as cyan), black on the night side (Dec 2, 2026; was `#0c2440`). The night side keeps the land visible, dimmed and shifted toward blue; twilight fades over the 12° below the horizon.
- **Here:** a white dot on the board's station (Chicago is x 16, y 7). No sun marker (removed Nov 1: it read as a speck of land).
- **Bottom rows:** the time (rolling) with AM/PM, and the date (`WED DEC 2`) at the right. When fewer than two blank columns would separate them (10-12 o'clock beside a Wednesday with a two-digit day), the date drops its weekday (`JAN 10`; Dec 2, 2026).
- **Math:** whole degrees and a sine table, all integer, so the S3 matches `draw.js` pixel for pixel. The server sends the sun's position with each update; the board moves it on with the clock in between.
- **Motion:** the terminator moves one pixel about every 22 minutes.

## 19. Clock screen: gradient face

Built Nov 1, 2026, S3 only. A full-panel diagonal gradient with the time cut out of it in giant digits.

- **Colors:** a ring of ten hues (marigold, tangerine, rose, magenta, violet, indigo, azure, aqua, lime, lemon); about three neighbors span the panel at once, so every blend stays clean (no muddy midpoints between opposite hues).
- **Motion:** the ring slides one color every 6 minutes, an hour around: the change is felt rather than seen. The time rolls at each minute.
- **Time:** square 3 x 5 block digits (blockier than Tom Thumb: full-width tops and bottoms) blown up 4 x 6 (12 x 30 px, the colon 4 px wide), knocked out (unlit), 4 px apart (2 px either side of the colon); `12:59` fills the 64 px exactly. No date. Mostly black, a lot less light than a full gradient.
- **Inverted** (phone: Lit digits on black, per board): the same digits carry the gradient on a black panel; the least light of any face.

---

## 20. Clock screen: big digits and day/date faces

Built Nov 5, 2026, S3 only, from the round 4–8 clock mockups (`scripts/mock-clock/` on branch `claude/clock-faces-r4`). Two plain faces in the style of popular LED clocks (Tidbyt's Big Clock and Date Time Clock), drawn in a bitmap font chosen after rounds of outline and bitmap candidates.

- **Fonts:** the two faces differ (changed Nov 14). Both are tabular: each digit centered in a slot as wide as the widest digit, 2 px apart, so nothing shifts as the minutes change.
  - **Big digits:** rounded square digits drawn for the board (`r17`, 17 rows, 11 px slot, 2 px strokes; `r23` at 128). Seven-segment skeletons with joined strokes: the outer pixel of each turning corner off (two more along the strokes at 23 rows), the inside corner filled; the 1 a flagged stem, the 3's middle bar short of the left side. Chosen over t0 Regular, seven-segment, square and square heavy mockups.
  - **Day & date:** digits from Uwe Waldmann's UW ttyp0 Bold (u8g2's `t0-22b`), 13 rows (`d13`; `d23` from `t0-40b` at 128). The license (MIT-style) asks that changed fonts be renamed without "UW": these are `BoardD13` / `BoardD23`, with the notice kept in the BDFs.
- **Colon:** centered on the digits. Big digits: two 3 x 3 squares (r17), two 4 px round dots (r23). Day & date: redrawn from ttyp0's (which sits low, like two periods) as two 3 x 3 squares at 13 rows, where a cornerless dot would read as a plus sign; 5 px round dots at 23.
- **Big digits** (`digits`): the time alone, centered, rows 7-23, `#e6e6e6`. The minute changes at once (no roll; changed Nov 14). The colon pulses: a second at full color, a second at 60% of it. Phone: Shadow (per board, on by default) adds a 1 px drop shadow down and right in the digit color's partner, a deeper, cooler neighbor so it reads as depth rather than a fringe: white/slate, amber/rust, coral/wine, pink/plum, violet/indigo, blue/midnight, cyan/navy, mint/teal, lime/forest (chosen Nov 14 over free digit and shadow pickers, own-shade shadows and a colored colon). Phone: Blinking colon (per board, on by default) keeps it full when off.
- **Day & date** (`daydate`): the weekday in full (Tom Thumb, grey), the time in 13-row digits with AM/PM small and grey (`#8f8f8f`, as on the other faces) beside it, and the date (`NOV 4`, 5x7, grey), each line centered.
- Day & date rolls at the minute like the other clocks, and stops rolling with Board → Display → Animate clock digits off.
- **Not built:** the dark red night color from the round 4 mockups. (The 128-wide versions are built: wide-spec.)
