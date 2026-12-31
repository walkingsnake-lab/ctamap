# Metra: live results, destination first (Dec 31, 2026)

Status: the look was picked by the owner in chat, Dec 30–31, 2026. This
write-up awaits his approval. Nothing is built, nothing has been seen on a
panel, and there is no Metra API key yet.

Mockups: `docs/board/mockups/metra-live/` (`node scripts/mock-metra-live.js`):
`sheet-options.png`, the options; `sheet.png`, the chosen look on every layout
and its hardest rows. Times are from Metra's schedule for Jan 5, 2027; delays
and cancellations are made up.

## Why
The Metra screen shows only the schedule. Its live states (late, canceled,
feed down) were drawn in November, but dropping the countdown from the halves
and the 64 on Dec 6 also dropped the only sign that a train is live. And a late
5:25 drawn as a red `5:37` doesn't say it's the 5:25.

## Goals
- Live, late, canceled and skipped trains read at a glance on every layout.
- Rows read like the 'L' rows: destination, then the time at the right edge.
- Works the day a key arrives; until then boards show the schedule as now.

## Not goals
- Metra in the ticker, Metra's alerts feed, train positions, Metra as a
  board's home station, track numbers (not in the feed).
- Metra on sold boards (its paid-use answer is still pending).
- The ticker's live icon. The owner prefers mock 1D's 5 x 5 one; kept for later.

## Anti-goals
- A time on the screen that could be taken for a departure and isn't one.
- A late train vanishing while it is still coming.

## Approaches
**A live train, in the halves and on a 64.** A: as built, no sign. B: its time
in amber, **picked**. C: scheduled times grey, which dims most rows most of the
day. D: a signal icon, which takes 6 px from the name.

**A late train.** A: the expected time in red, as built. B: that and a red
`+12`, **picked**. C: the scheduled time and `+12`, which leaves the adding to
the reader.

**Row order.** Time first, as built, or destination first, **picked**: it
matches the 'L' rows, closes the gap beside the line block, and keeps yellow
and gold blocks away from amber times.

**The current time.** Bottom right, as built; top right; or none, **picked**
(owner: "it looks like a time listing"). The halves and the 64 then have
neither a clock nor a countdown: they say when a train leaves, not how soon.

**Reading the feed** (protobuf; my call). A: a small reader by hand for the
few fields used, **picked**, as with `zip.js` and the GRIB2 headers. B:
`gtfs-realtime-bindings`, which brings in protobufjs. C: a third-party relay,
which adds a party between Metra and us.

**When to build** (my call). Now, against a made-up feed, rather than waiting
for the key: the format is a published standard, and what Metra does with it is
listed under *To check with a key*.

## Design: the screen
Every row reads the same way, leaving out what its layout lacks:

    [block or line name] destination [+N or day] departure [ARR arrival] [countdown]

| Layout | Left | Destination | Departure ends | Then |
|---|---|---|---|---|
| Halves (0–61, 66–127) | block at x0, only with several lines | x0, or x0 + 5 | the half's right edge | |
| 64, one direction | the same | 0, or 5 | 63 | |
| Terminus, two panels | line name at 0 | 23 | 108 | countdown to 127 |
| Terminus to a home stop, two panels | block at 0 | 5 | 75 | `ARR` at 79, arrival to 108, countdown to 127 |
| Terminus to a home stop, 64 | | none | starts at 0, `+N` or day 3 px after | `ARR` and arrival to 63 |

- Row tops stay 8, 14, 20 (and 26 on two-panel terminus rows).
- **No current time** on any of these. The station line and the terminus
  header stay. `NO TRAINS` and `NO TIMES` keep their big clock.
- **Halves:** the 'L' split's line, x63, `#333333`, rows 0–25, always.
- **Departure color** in the halves and on a 64: amber when tracked, white when
  scheduled, red from six minutes late. On two-panel terminus rows it is white
  or red, and the countdown carries live (amber) or scheduled (grey), as built.
  A home stop's arrival takes the departure's color.
- **`+N`:** red, 3 px left of the departure, on every layout, from six minutes.
- **Day** (`MON`, over 12 hours off): grey, in the `+N` spot in the halves and
  on a 64; in the countdown's place on two-panel terminus rows, as built.
- **Canceled:** `CANCELED` in the destination's place, both it and the time in
  `#6a6a6a`, nothing else on the row. On a 64 to a home stop it follows the
  departure.
- **Not stopping here:** the same, with `NO STOP`. Also for a train that skips
  the chosen home stop.
- **Names:** one form per layout, the same on every row. A name that doesn't fit
  is cut with the two-dot glyph (`CHICAGO UNION‥`), never swapped for a shorter
  one: a late row reading `CHICAGO` above `CHICAGO UNION STA` looks like another
  train (owner, Dec 31). 1 px clear of a time, 2 px clear of `+N` or a day. The
  two-panel terminus keeps the long names; its home-stop rows take the short
  ones, as the halves and the 64 do. `LIBERTYVL` joins the short names.

Checked against every train at every station on Jan 5 and Jan 9: no name is cut
while its train is on time. If every train were 10 or more minutes late, 6–7% of
rows would be cut on boards without blocks, 40–45% with them, and 15% on the
two-panel terminus.

## Design: live rules (server)
- **Expected time:** Metra's time for this stop; else the scheduled time plus
  the delay at the nearest earlier stop it lists; else plus the trip's own
  delay. None of these: the train is scheduled, not tracked.
- **Never earlier than the schedule.** An early prediction shows the scheduled
  time.
- **`late`** is the expected minute less the scheduled minute, so the time on
  the row less `+N` is always the timetable's. Computed here, not taken from the
  feed's delay field, which can be missing.
- **Order:** by expected time.
- **When a row leaves:** a tracked train 60 s after its expected time, so it
  doesn't blink out between two updates; a scheduled or canceled one at its
  scheduled time, as now. The server looks back 4 hours for trains still coming.
  Today `departures()` drops every train at its scheduled time.
- **Canceled rows leave room** (my call): at most two of a half's or a 64's
  three rows, and three of a terminus's four, so the next running train always
  shows.
- **Extra trains** the schedule lacks show when the feed gives a time for the
  station. Destination: the last stop listed.
- **Feed older than 3 minutes** (`stale`): the red line on row 0, no amber, no
  red times, no `+N`. The last known times stay, each until it passes. Canceled
  rows stay.
- **No key**, or nothing fetched in the first 3 minutes: the schedule, in
  white, with no red line.

## Design: the parts
- **`server/board/gtfs-rt.js`** (new): bytes to plain objects, for trip updates
  only. Skips unknown fields, checks bounds, throws on anything malformed.
- **`server/board/metra-live.js`** (new): one request every 30 s for the whole
  system (`gtfspublic.metrarr.com/gtfs/public/tripupdates`, the key in the
  `Authorization` header, never in a URL), while a board with a Metra station
  and firmware that draws it has checked in within 2 minutes. Backoff, a
  timeout and a size limit as the other pollers have. A bad answer keeps the
  last good one. Off without `METRA_KEY`.
- **Matching** a live train to the schedule: trip ID and service date; failing
  that, line, train number (`UN354` in `UP-N_UN354_V9_AA`) and service date.
  Metra has announced new trip IDs for both feeds. If fewer than half the
  trains match on three polls running, the schedule downloads again whatever
  `published.txt` says, at most once an hour.
- **`metra-schedule.js`**: `departures()` takes the live data and applies the
  rules above. **`metra.js`** sets the row fields and passes `rt` as `live`,
  `stale` or `nokey`. `index.js` stops passing a fixed `nokey`, both for the
  screen and for the knob's preview (`pv.mt`).
- **`draw.js`**, then **`draw.cpp`**, pixel for pixel.
- **`GET /board/<secret>/api/raw/metra`** (owner only): the feed's raw bytes,
  for recording fixtures.
- **Control page:** the Metra page's footer adds when the live data was last
  updated (Metra's license); `api/metra/stops` gains `live`, that time. The
  tile art and the site's Metra screens are generated again.

**Contract** (additive). Rows: `t` becomes the expected departure, the scheduled
one when not tracked; `s` 0 when tracked; `late`, `x` as documented; new `sk` 1,
not stopping here, always sent with `x` 1.

**Older firmware** (any build that draws Metra) keeps time first and the clock.
It shows expected times, red from six minutes, and `CANCELED` for `sk` rows too.
The server keeps leaving room for its clock when it fits station
names.

## Pull requests
1. **The screen:** `draw.js`, `draw.cpp`, parity scenarios, name lists, spec and
   contract. Useful without a key. Needs new firmware.
2. **The feed:** the two new files, the live rules, the endpoint, the footer.
   Server only, and off until `METRA_KEY` is set.
3. **With a key:** recorded fixtures in place of the made-up ones, and whatever
   the checks below turn up.

## Tests
- `gtfs-rt.js`: every field used, unknown fields, negative delays, truncated and
  oversized input.
- Live rules, one test each, on the made-up schedule with a made-up feed written
  by a test helper: a delay carried from an earlier stop, a time with no delay
  field, an early train, a late one past its scheduled time, canceled, skipped
  here, skipped at the home stop, an extra train, after midnight, three
  cancellations in a row, both matching paths, and stale.
- Router: no key, live, stale, the knob's preview, the raw endpoint refused to
  control links.
- Parity scenarios for every layout in `sheet.png`, the hardest rows included.
- The key never appears in a log line, an error or a recorded fixture.

## To check with a key
1. When a train becomes tracked. Assumed: when it leaves its first station. On
   the Jan 5 schedule that makes a through station's next train live a bit over
   half the time, the second about 10%, and none at the downtown terminals.
2. A train held at its terminal. If the feed says nothing, its row leaves at the
   scheduled time while the train is still there.
3. Whether every stop is listed, with times, delays or both.
4. How cancellations and skipped stops arrive, and how early.
5. Whether trip IDs match the schedule's, before and after Metra's change.
6. How often the feed is late or empty.

## To check on a panel
- The late red (`#a01414`), the dimmest of the colors that matter, at the night
  level.
- Canceled rows at the night level.
- Heritage Corridor beside Milwaukee North on a 64 at Union Station.
