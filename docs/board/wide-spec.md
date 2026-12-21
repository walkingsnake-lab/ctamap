# CTA LED Board: Wide Board (128 × 32) Screen Plan

**Status: built (Nov 5, 2026); not yet checked on hardware.** How each screen looks on a board of two 64 × 32 panels chained (128 × 32). Every screen below has its 128 layout, and so do the board's own status screens (§11); a screen without one would draw at 64 on both panels (contract: "Width"). §10 lists what's still open. Anything this plan doesn't mention works as in [`design-spec.md`](design-spec.md) (fonts, colors, row anatomy, animations, fitting rules).

Mockups: `docs/board/mockups/w128/`, rendered by `scripts/mock-128-screens.js` and `mock-128-worldmap.js` with the board's fonts and LED preview. Decisions from the review of Nov 4, 2026; each section says whether it's **decided**, **liked**, a **first pass**, or **open**.

---

## 1. Hardware

| Item | Notes |
|---|---|
| Panels | Two 64 × 32 P4 panels chained: 512 × 128 mm, twice the length of the current bar case. |
| Driver | The S3's ESP32-HUB75-MatrixPanel-DMA driver chains panels (chain length 2). The frame buffer and the power at full white double. |
| Board | Matrix Portal S3. |

## 2. Principles

- **One screen, not two.** Use the width; don't put two existing 64-wide screens side by side. The exceptions are splits whose halves mean something (northbound | southbound) and designed side panels (the day/night sun panel, the analog calendar).
- **Same type, colors and rows as 64.** Tom Thumb, 5x7, the clock digits; 5 px text rows at the 64 layouts' pitches (6 px with a header, 8 px for three rows); the same header, amber/dim times, line blocks and glyphs. Text runs to the edges (x0 and x127).
- **Where the width goes:** full names, more times per row, more destinations, more forecast slots, and words spelled out where 64 uses a glyph or a cut name.
- **Units after a number are lowercase:** `h` and `m` (`4m`, `10h 24m`, `1h30`), as in the 64 chronological view. In Tom Thumb the capitals H and M are both 3 × 5 boxes that differ only in the middle, and `3M` reads as millions; lowercase `h` has an ascender and `m` is short and 5 px wide. Words stay uppercase (`RAIN IN 25 MIN`, `NEXT 2 HRS`); the ticker keeps its `min` glyph.
- **Halves** (splits, two-column lists): columns 0–61 and 65/66–127, a 3–4 px gutter between them.

---

## 3. Transit

### Destination rows (decided; built)
- Same anatomy and row geometry as 64 (§5): header on rows 0–6 (station `#808080` left, clock right; the station's full name, `stations.json` `wide`, up to 106px, Nov 8), rows at 8, 14, 20, 26 with four rows, 1, 7, 13, 19, 25 with five and no header.
- **Full CTA names** (`95TH/DAN RYAN`, `FOREST PARK`), **up to 5 times** per row, right-aligned as a group as now. A time is dropped when it would come within 3 px of the name.
- **No weather in the header** (station and clock only). The weather strip stays an option as at 64.

### Inbound | outbound split (decided Nov 5 as northbound | southbound; inbound | outbound first since Dec 19, 2026; built, the wide default)
- Two halves, a direction label on rows 1–5 of each (`INBOUND`, `OUTBOUND`; or `NORTHBOUND`, `SOUTHBOUND` / `WESTBOUND`, `EASTBOUND`; or `DEPARTING TO`, `ARRIVING FROM`) in `#808080`, and the rows below them set as under a header (the 64's row tops with the header on and no weather strip: one row at 16; two at 10, 19; three at 9, 17, 25; with divider lines 18; 12, 21; 10, 18, 26). Up to **3 rows a half**. **No station line** (Dec 19, 2026, Jake: the labels are the screen's header; it was the station and clock on rows 27–31 in `#555555`, rows at 14; 10, 18; 8, 14, 20). **The weather strip** when it's on (Dec 19, 2026, Jake; it had no room beside the station line, so it showed only on the overnight screen): rows as under a header with the strip (14; 10, 18; 8, 14, 20; 15; 11, 19; 8, 14, 20 with divider lines). The divider lines setting draws a line under the labels (row 7) and over the strip (row 25). A half with none says `NO TRAINS` (`#6c6c6c`), centred where one row would sit.
- **A line between the halves** (Dec 19, 2026, Jake): the two-column list's 1 px `#333333` at x63, from the top (between the labels) to the bottom, or to row 25 over the weather strip (24 meeting its divider), always, beside a `NO TRAINS` half too, as the forecast screens' column dividers. It was left out on Dec 6 because the halves are labelled; Jake wants every two-column screen to read the same, and a line only as tall as the rows read as a stray glyph. Not seen on a panel.
- A row follows the 64 row's rule (design spec §5, *Rows*; Dec 17, 2026): its short name is fitted against the widest its times can get, and a name that doesn't fit beside three shows two; only the third time is given up, and a name too long beside two is cut. A half is 2 px narrower than the 64 board (25 px beside three times, 34 px beside two), so `O'HARE` and `HOWARD` keep three and `KIMBALL`, `CG GROVE`, `CUMBERLD` and `FOREST PK` show two, alerted or not, and the count holds as the times count down. Was (Nov 8 to Dec 17): fitted against the times as they stood, dropping the third and then the second, so with the longer names a `FOREST PK` half went between two and three times every headway and fell to one with an alert (found in review).
- **More than 3 destinations in a half** (Dec 19, 2026, Jake: "3 soonest is smart"): the half shows its three with the soonest trains, by the 64 board's busy-station rule (a shown destination holds against one up to a minute sooner), so the station still reads by direction. The same for an end of the line's departures. Was: the split gave way to two columns, which put both directions in one column under the same line (Logan Square with four outbound destinations; found in review).
- A per-board layout choice (`wideLayout`: split, the default, or rows). Halves come from each train's direction code (`trDr` in Train Tracker) and which way that direction heads at the station.
- **Inbound | outbound** (Dec 19, 2026, Jake: Chicago says inbound and outbound, toward the Loop and away): wherever every line at the station reaches the Loop (`station-dirs.json` `in`: the trDr whose trains reach the Loop first along the track) and none ends there. Inbound on the left. 116 stations. It was the fallback from Nov 8 (14 stations: diagonal track and mixed axes), after the compass.
- **By compass** where inbound means nothing: the subway stops inside the Loop (Red: Lake, Monroe, Jackson; Blue: Clark/Lake, Washington, Monroe, Jackson, LaSalle; every train there is already downtown; Clark/Lake splits only when Blue alone has trains) and Yellow (Oakton-Skokie), which never reaches the Loop: northbound | southbound or westbound | eastbound where every line runs along one axis there (within 35° of north-south or east-west; Red and Purple count as north-south everywhere off the Loop). North or west on the left. 8 stations.
- **Departing to | arriving from** at an end of the line (decided Nov 8): departures left, trains ending their runs there right, by where they came from. 12 stations, Howard included. **Shown whenever either half has trains** (Dec 19, 2026, Jake): it needed a departure, and Train Tracker lists only a few at Howard (schedule-based, about 15 minutes ahead), so late at night Howard showed `NO TRAINS` beside a dozen arriving trains. An empty departing half says `NO TRAINS`. On the rows layout, the arriving trains as rows under an `ARRIVING FROM` label (`arr`, contract), as on the 64.
- **Elsewhere** (the 8 Loop elevated stations): full-width destination rows while they fit, then two columns, then two columns of the destinations with the soonest trains. Never a mix of the two (Dec 19, 2026).

### Busy stations, replacing the chronological view (built)
The chronological view is the weakest transit screen. For stations with 4–5 lines (Clark/Lake), three layouts were mocked:
1. **One row per line** (built Nov 5, **dropped Dec 19, 2026**): up to 5 lines; a line's second destination started at column 66 (`O'HARE 3 10 18 | FOREST PK 6 21`), a line with one destination ran across the whole row. Dropped by Jake: it mixed halves and full-width rows on one screen and put a line's two directions side by side. **A layout is all full-width rows or all halves**, and outside the split nothing is halved by direction.
2. **Two columns of four under the header:** up to 8 destinations, short names, three times each. **A line between the columns** (Dec 6, 2026): 1 px `#333333` at x63 whenever both columns have rows (trains \| buses in two columns included); **full height since Dec 19** (Jake: as tall as the rows it read as a stray glyph): from under the header (row 7, 8 under its divider, 0 with no header) to the bottom, or to 25 over the weather strip (24 meeting its divider). The list runs down the left column and on down the right, while one row per line read across; an independent review read both the same way and split Green across the gutter at Roosevelt. The line marks the list as two columns; one row per line got none, and the split none until Dec 19, 2026 (above). Owner's choice A of `mockups/rows-review/wide-reading-order.png`; also mocked there and not taken: a line with three destinations taking two rows of the per-line layout (B), and breaking the list between lines (C, costs the header). Not seen on a panel.
3. **Five rows, no header:** full names; only for five destinations or fewer.

**Fitting order:** destination rows (as many as fit) → two columns (≤ 8, or 10 without the header) → two columns of the destinations with the soonest trains as the last resort (design spec §5, *Busy stations*; Nov 23, replacing the chronological list). Re-checked on every update. **Was (Nov 5 to Dec 19, 2026):** rows → one row per line → two columns → chronological, then soonest.

### Key layout (retired Nov 8)
Built Nov 5 (`trains to` / `minutes` on the top row, no station or clock); cut with the 64 key layout to keep one bar layout.

### Alerts (first pass; built)
The full destination, the red alert circle, then the alert's **words in red** (`MAJOR DELAYS`), then the times, sent per row as `aw`. **The board's own words** (Dec 19, 2026, Jake), chosen by the major alert's CTA `Impact` (`alertWordChoices` in `cta-alerts.js`): `MAJOR DELAYS` for Major Delays, or `DELAYS` where that doesn't fit; `DELAYS` for any other delay (Significant, Minor); **no words** for anything else (planned work, reroutes, closures, service changes): the circle alone. CTA publishes no list of Impact values, and its own wording rarely fit (`SIGNIFICANT DELAYS` is 69 px). `NO SERVICE` was considered and left out: CTA has no such Impact (it would be read from the headline's free text), and a row exists only while trains are predicted, so it would sit beside live times. A row with words shows **three times** (Jake: "3 is the baseline"; the words take the fourth and fifth) and the words end at least **4 px** before the times (they ran 2 px from `DUE` and read `MAJOR DELAYSDUE`); where none fits, no words, and the row keeps the times its name allows (it used to give up its fourth and fifth times for words it then didn't show). `MAJOR DELAYS` (45 px) fits beside `HOWARD`, `O'HARE`, `KIMBALL`, `LOOP`, `LINDEN`, `MIDWAY` and `ROSEMONT`; `DELAYS` (23 px) beside every destination CTA normally uses but `DEMPSTER-SKOKIE`.

### Overnight, no data, stale (built; changed Nov 5)
Just the owl, big clock and NO TRAINS (stale: the clock and NO TIMES, no owl; Dec 1, 2026), the 64 composition 32 px in with the line across the width. The current-and-tomorrow panel was tried and dropped. Stale keeps its red line across the top.

### Ticker (decided; built)
After the CTA's platform signs:
- Bands at rows 7–18 and 20–31; the grey index column (0–4) with the **row number**; the band in the line color at 55 % from column 5 to 127.
- **Full destination** in 5x7 at x7 (`95th/Dan Ryan`); a line with a major alert has the **red alert circle after the name**, 3 px on, as the CTA's signs do (Nov 8; the 64 ticker keeps it in the index column for room).
- **Time at the far right** (`Due`, `3 min`, the min glyph as now), 3 px clear of the status icon.
- **Status icon** at the right edge, on the text's baseline: three waves (6 × 6) for a live train, the 5 × 5 clock for a schedule-based one (`isSch`) (Nov 8; they were 7 × 7).
- Pages of two, as now.

### Metra, buses and the ticker (decided Nov 27, 2026; not built)
Design spec §5 *Metra*, *Buses*, *On the knob* and §6 hold the detail; mockups in `docs/board/mockups/metra/`.
- **Metra station screen:** inbound | outbound halves, one train per row (time and destination; the countdown dropped Dec 6, 2026, so the destination gets the room), the station line at the bottom; a **terminus screen** of full-width rows where every train leaves the same way.
- **Buses get their own screen** on two panels, replacing `TRAINS | BUSES` beside the trains (which cost a split station its halves and a busy station its destinations); up to six buses, laid out by how many are set: full-width rows with the stop name for one to four, two columns of three for five or six (design spec §5 *Buses*). Buses join the Cycle.
- **Ticker:** options to include buses and Metra by time, Metra rows with the line name before the destination (`UP-N Kenosha`), and *One row per destination* with more pages when they don't fit.

### Warnings on the weather strip (first pass; built)
Spelled out: glyph, `TORNADO WARNING` and `UNTIL 7:45 PM` in a dimmer red, the temperature at left. The end comes from the NWS alert (`warn.until`, wide boards only); when it doesn't all fit, `SEVERE` goes first, then `UNTIL`, then the time. Blinking as now.

---

## 4. Weather

### Top bar (decided: optional; built)
The current-conditions bar (icon, temperature, condition, ↑high ↓low) becomes a **per-board setting**. Off, its eight rows go to the layout below; on, layouts give something up (below).

### 7-day forecast (built)
Seven 18-px columns split by dim dividers: weekday, icon, high (temperature color), low (60 %). With the top bar on, the lows drop out. Today first (NWS gives today and six more days, not seven after today); without NWS, a **3-day layout** (decided and built Dec 6, 2026): WeatherAPI's today and two more in three 42 px columns, each the 16 × 16 icon, the full day name (`TODAY` first; three letters with the top bar), the high in 5x7 and the low under it. No rain chance (Jake). It showed the 64 layout on both panels before. The knob strip calls it `3-DAY`.

### Hourly, 24 hours (built)
Eight 16-px columns, 3 hours apart, on the hours divisible by 3 (3P, 6P, …): time, icon, temperature. With the top bar off, a fourth line shows each slot's rain chance (blue from 20 %, dim below, grey at 0). From the NWS hourly feed; without it, WeatherAPI's own hours (Dec 6, 2026; it showed the 64 layout on both panels).

### Current conditions (first pass; built as mocked)
A 2× icon (16 × 16) and the temperature in the clock digits, high/low and date under them on the left; the readout on the right (columns 58–127) with dot leaders: `SKY`, `FEELS`, `WIND`, `RAIN` (`SNOW` or `MIX` when that's what's falling, Dec 6, 2026), then the next `SUNRISE` or `SUNSET`. A negative temperature keeps its minus (the clock digits' 5 × 2 bar; it was dropped before Dec 6, 2026).

### Rain bars (cut)
Cut from the board altogether (Nov 5): no dependable 15-minute precipitation source.

---

## 5. Radar (decided; built)

- **Map across all 128 columns, no panel.** 1.5 mi per LED as at 64, the station at x69 (about 100 mi west, where weather comes from; the lake and part of Michigan east), rows centered on it as now. Water masked, per station at 128 wide (`build-locations.js`): filled very dark blue `#060e22` with no outline, or with the board's Lake set to Outline, black with the shoreline (since Dec 6, 2026; black with the shoreline before). Frames are 128 × 32 (4 KB).
- **Time chip** in the bottom-right corner: an 18 × 6 black backing (columns 110–127, rows 26–31: 1 px of black above the text, decided Nov 5) with the time in Tom Thumb (label white), right-aligned to column 127. No AM/PM since Dec 6, 2026 (it was `#8f8f8f`, 2 px after the time, on a 27-wide chip from column 101). The chip has its own backing, so unlike the 64 layout it needs no open water: one layout for every station.
- **Frame indicator:** six 1-px dots, 1 px apart, the frame on screen amber and the rest `#4a4a4a`, with **the gaps between them black**, nothing beyond the dots (decided Nov 5, after trying them straight on the map and in a box). Right-aligned on row 25 just above the time chip, whatever the corner shows, so they never move (since Dec 6, 2026; before, from the left edge on row 31, or on row 25 above a left chip).
- **Left chip** at the bottom left, same height: a watch or warning (glyph + `WATCH`/`WARNING`, the full word at this width, in place of the temperature, decided Nov 5), else (optional, per board, the radar's conditions setting) the temperature in Tom Thumb (label white).

**Why:** at 64 the time sits over open water or the map splits; at 128 a fixed spot over the lake fails at 56 of 144 stations (checked against `stations.json` and the lake outline: the Loop and South Side reach the Indiana shore). Also mocked, not chosen (`radar-p*.png`, `radar-s*.png`): a split map with a time panel and five panel variants (big time, loop position, color key, conditions first), one fixed Chicago map for every board, a full-width map with a status bar, local and regional zooms side by side, and a nearest-rain panel (`17 MI SW`, computed from the frame).

---

## 6. Clock faces

### Day/night map (decided, built)
- The map at true shape on all 32 rows: **80 × 32 at 4.5° per pixel**, 84° N to 60° S, built like the 64 map (`build-world.js`: Natural Earth land, Blue Marble colors). No bottom time bar.
- **Sun panel** on columns 83–127: the time in 5x7 with AM/PM; a divider; sunrise and sunset, each as a **sun icon** in the time's color, then the up or down arrow, then the time; then day length (`DAY 10h 24m`). Sunrise and sunset from WeatherAPI's astronomy data, which the server already fetches for auto brightness; without weather the server works them out from the sun (Dec 6, 2026; the panel was empty). While the clock rolls (12:59 → 1:00) AM/PM sits after the wider of the two times.
- **Sun icon** (decided): 7 × 5, the same height as the text: two rows of a 3-wide sun on a `#555555` horizon line, with five one-pixel rays (top, the two upper diagonals just outside the sun's corners, and one each side level with the sun's lower row). Rejected: the plain half sun, an arrow through an open dome, and a rising/sinking pair without arrows (`map-sun-*.png`).

### Seventies (decided, built)
The three stripes run along the bottom, climb at columns 62–69, and run along the top to the right edge; the top turn on the same 2 px band as the climb and the runs. The time in the VCR digits on the left, banded as at 64; under the top run, the **weekday in full** (`TUESDAY`), then `NOV 3` and the temperature.

### Analog + calendar (built)
The analog face (columns 0–33) and the month in seven 13-px columns: five week rows at a 6 px pitch (a four-week month 3 px lower, centered), no weekday header, weekends dimmer, today on a block in the accent at 40%. The calendar replaces the face's date and temperature. A sixth week's days go in the first row's empty cells. **Accent** (decided Nov 5): one of eight colors (amber, coral, pink, violet, blue, cyan, mint, lime) for the second hand and today's block.

### Word clock (built, wide only)
Every word on the grid stays faintly lit (`#2a2a2a`); the words that tell the time light amber, rounded to five minutes (`IT IS TWENTY MINUTES TO TEN IN THE EVENING`). Built with `MORNING`, `AFTERNOON` and `EVENING` on the last row (the mockup had only `EVENING`), and the hours in reading order across rows 2–4. A 64-wide version is possible: 16 × 5 run-together letters with shared letters (`SEVENINEIGHTWO`), no `IT IS`/`MINUTES`, AM/PM in the spare cells, and W drawn 3 px wide (Tom Thumb's is 5).

### Gradient (built)
The same block digits widened to 7 × 6 blocks (21 × 30), so the time fills the width as at 64 (`12:58` is 108 px); the gradient spans all 128 columns.

### Big digits (decided Nov 5, built)
The time alone in 23-row digits (`r23`, the rounded digits of the 64 face), centered; the colon pulses as at 64. Mocked, not chosen: seconds in the 13-row digits after the time, a small AM/PM, a row of 60 dots filling through the minute.

### Day/date (decided Nov 5, built)
The weekday over the date (5x7) on the left, a divider, the time in the 23-row digits with AM/PM on the right. The widest case (`WEDNESDAY`, `12:58 PM`) uses every column. Mocked, not chosen: the date spelled out over the time, the time with a weekday/date/temperature panel, a tear-off calendar page.

### Skyline (redone Dec 6, 2026; built, not yet seen on a panel)
Design and the mocks' history: [`docs/superpowers/specs/2026-12-06-wide-skyline-lighthouse-design.md`](../superpowers/specs/2026-12-06-wide-skyline-lighthouse-design.md). Previews: `previews/skyline-wide-states.png`, `skyline-wide-sunsets.png`, `skyline-wide-beam.png`.

**Why it changed.** The first layout (Nov 5) put the 64 scene in the middle, which centred the wheel exactly on the 63|64 column boundary: the diffuser seam on the P2.5 and P3 pairs. The 128 P4 and P5 cases have their seams at 43|44 and 83|84. No focal object may sit on any of the three.

**Layout.** The 64 scene is drawn on the left panel, unchanged up to column 61 (wheel centre on 31|32, pier deck on 24–39); the seam tower replaces its 7-row mass on columns 62–63. Columns 62–127 are generic towers (plain slabs, no antennas), with a tower 16 rows tall across 63|64 and another across 83|84, so those seams cross lit sky only above a roof; the rest is mostly low mass, so a low sun shows about as often as on the 64. The 43|44 boundary falls on the 64 scene's 11-row mass. Stars, rain and snow double; clouds and boats run the whole width; the lightning stays with the scene.

**Lighthouse** (loosely the Chicago Harbor Light, which really stands off the end of Navy Pier): a light grey tower between two low red-roofed wings, 9 px wide and 9 tall on columns 92–100, rows 19–27, its lamp under a red cap, on a 15 px breakwater on row 28 in the pier deck's colours. It is the right panel's one subject. By day the tower is light grey (`#a4a8b0`), the roofs `#b03028` and the lamp's row white (`#f2f4f8`: the owner's choice, Dec 6; it was a white tower with grey glass); at night the tower dims to `#30323c` and the roofs to `#3a1410`, with the window level. No window is lit within 7 columns of it from row 16 down, so its lamp is the only light there. Fog fades it by row like the buildings; roof snow lies on its cap, its wings and the breakwater. It is drawn over the boats, which pass behind it. Liberties taken: the real light lies left (south) of the pier, and here the water left of the wheel belongs to the temperature and warning text; the real lamp is red, and the owner wanted white.

**Lamp.** Lit with the wheel's lights (sun below 0.5°). One turn every 6 s, as a beam swinging past: a faint trail attached to the lamp on the left, lit out to 3 px, comes up over 0.9 s (a quarter-second fade read as a flash) and goes dark from its far end inward, the lamp starting to brighten about a second after the trail shows (it was 1.7 s; the owner wanted the lamp sooner); as the beam faces the viewer all three lamp pixels go full (`#eef3ff`) with the strongest glow either side (0.6 / 0.35 / 0.15 at 2, 3 and 4 px); then the same trail on the right (0.32 / 0.22 / 0.12, always weaker than the flare). The lamp rests at 20% for about half of each turn; while the sky is still light it rests at its day white instead, darkening with the window level, so no dark band cuts the tower as it comes on at dusk. A reflection 1 px tall and 3 px wide follows it on row 29. `beamAt` in `draw.js`; no trigonometry, so `draw.cpp` matches it.

**Sun and moon.** On the right panel: everything the 64 scene places for them moves 64 px (the day sun and the moon on columns 102–108, between the lighthouse and the clock). The sunset keeps its bearing scale, so over the year it sets between columns 68 and 122: left of the lighthouse in December, behind it at the equinoxes, toward the clock in June. The disc never rests on a seam: where its column would put it across 63|64 or 83|84 (winter afternoons, and its slide down from the day spot) the server moves it to the nearest column that clears both (68, 79 or 88; `offSeams` in `skyline.js`), so it steps across the 83|84 tower in one crossfade instead of sliding over it. The server decides the glitter path against this outline for a 128 board (`toSkyline`'s `wide`); the lighthouse and breakwater are drawn over the sun and its path.

**Tried and dropped** (Dec 6, mocks in the planning chat and the "Skyline Lighthouse Lamp Mocks" artifact): Navy Pier side-on, running out into the lake, at several lengths, with a headhouse, sheds and the ballroom, in silhouette and in brick, and with the wheel squeezed to look turned (the owner: the pier facing the screen "just makes more sense"); the landmarks spread across both panels; a long breakwater (it read as a stray line by day and vanished at night); a red lamp, a slow pulse and a 5 s flash; a beam drawn as a spot travelling in from the side. Still rejected from Nov 5: the big-clock layout.

**To check on the panel:** the wheel, sun, moon and lighthouse against the real seam; the lamp at the overnight brightness level (whether the rest level and the trails survive, and whether 6 s a turn feels right); the dim tower at night and the breakwater line by day; draw time with the beam running.

## 7. Announce (built)

- **Note, typewriter:** about 21 characters a line in 5x7 (10 at 64), the same line bases; the note's Tom Thumb fallback up to 5 lines as wide as both panels.
- **Big word:** 3× instead of 2× (18-px capitals, rows 7–24) for up to about 7 characters; longer words drop to 2× (about 10).
- **Credits roll:** unchanged apart from the longer lines.
- The server lays the message out for the board's width and checks it fits that width; the phone's preview and style tiles draw it 128 wide (built Nov 5).

## 8. Baseball

- **Line score (first pass, built Nov 5):** innings 1–9 (the last nine in extras), R H E, then the inning, count, outs and bases on the bottom row. The innings come from the linescore the server already fetches (`rs`, `h`, `e`, wide boards only); the pitch count isn't in it, so it's left out. Every layout draws the line score for now (no logos). Pregame: names and records, first pitch on the bottom row; finals: `X` for an unneeded home half, `FINAL` bottom left.
- Logos at 128 and a richer pregame aren't planned yet.

## 9. Knob chooser (variant strip; built)

The interaction stays as at 64 (twist = category, press = next variant, hold and turn = step variants, rest 1 s commits; the screen behind stays, dimmed, and the choice fades in, Nov 8). The bar changes:

- **Variant strip** on rows 21–31 (black band): the chosen category's 7 × 7 icon at x2 (rows 23–29) in its color with the underline on row 31, then **all its variants as words** in Tom Thumb on baseline 29 from x14: the chosen one white, the rest `#4a4a4a`. The strip shows what a press will do.
- **Spacing:** 5 px between words, closer when a category needs it to stay within columns 14–123.
- **Names:** Transit `ROWS TICKER` (becoming `'L' BUS METRA TICKER`, decided Nov 27, not built: BUS and METRA only on boards with them set; the built strip word for buses is `BUSES`, to become `BUS`); Weather `NOW 7-DAY HOURLY RADAR`; Clock `SKY 70S DIAL MAP GRAD BIG DATE WORDS` (short names). Eight clock faces don't fit columns 14–123 even 3 px apart, so the strip keeps 5 px gaps and shifts left by whole words until the chosen one shows whole (built Nov 5).
- **Categories without variants** (Announce, Cycle): the category's name in its color takes the strip.
- **Ring position:** five 1-px dots in a column at x126 (rows 22–30, 2 px apart), each in its category's color, the chosen one full and the rest at 30 %.
- Twisting scrolls the strip up or down the band, like a list, while the lit ring dot glides; pressing passes the white along the words as the strip shifts (Nov 8; before, the views slid behind the bar).

Also mocked (`dial-*.png`): icons in place with the chosen one named, a centered wheel, a chip with no bar, and two rows of icons and words.

---

## 10. Open questions

- **Hardware check:** none of the 128 layouts has run on the two-panel board yet. Draw time per frame (the serial report's `last_ms` / `max_ms`) during digit rolls, the credits roll and screen slides, and free memory with 128-wide radar frames.
- **Direction labels at Loop stations:** settled by not splitting there; the Loop falls back to rows. Since Dec 19, 2026 inbound | outbound wherever every line reaches the Loop, the compass at the subway stops inside it and on Yellow, ends of the line departing to | arriving from (§3).
- **Baseball beyond the line score:** logos at 128, a fuller pregame.

## 11. What the software needs (done)

- **The board's width.** `cols` (64 or 128) in the S3's flash sets the chain length; the board sends `w=128` with each `/board/update` and `/board/select`, the server keeps it as the board's `cols` and sends `cols: 128` in its payloads. A 64 board gets exactly what it got before. Frames are 128 wide; slides and fades run across all 128 columns (contract: "Width").
- **Server layouts by width.** `arrivals.js` (rows, the split, the busy-station chain, alert words), weather (7 days, 24 hours, wide conditions), radar crop width and masks, sun times, warning expiries, the announce layout and its validation, and the baseball line score: chosen per board width.
- **`draw.js` and `draw.cpp`.** Every screen has a 128 layout behind the width, with parity scenarios at both widths (`firmware-s3/tests/scenarios.js`, the `wide …` ones).
- **Assets.** New glyphs and the 80 × 32 world map, generated as before.
- **Firmware.** Radar frame buffers for 128-wide frames (`pk=4`, 2 KB a frame packed). The status screens (WiFi, setup, portal, no server, updating, no setup) are drawn across both panels, centered on 128, with room for twice the detail (a whole network name, the MAC on one line): `render_status(f, kind, detail, cols)`, the width from the panel (`Display::cols()`). Memory (review, Nov 6): the frame-sized buffers kept for the board's life (the panel's frame, the transition copies, the peek and skyline scratch frames: eight of 12 KB) come from PSRAM (`draw::big_alloc`, set by `device::use_psram`), leaving internal RAM to TLS and the HUB75 DMA buffers, which double with two panels; if the driver can't double buffer it starts with one buffer, and if it can't start at all frames go nowhere instead of to a half-made driver. The serial log and `hl` show the largest internal-RAM block. First hardware run (Nov 8): with the core's 16 KB PSRAM threshold, everything smaller (the payload's JSON tree, strings, TLS) stayed internal and a two-panel board went online with 4 KB free; `use_psram` now sends allocations of 64 bytes and up to PSRAM first.
- **Control page.** Renders, previews and the picker tiles are 4:1 on a wide board: `tiles.json` carries a 128 × 32 tile (`w:<tile>`) for each picker option, which the page uses on a wide board.
