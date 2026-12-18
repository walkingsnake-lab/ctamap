# Destination labels, the 64 ticker's `m`, a darker red (Dec 17, 2026)

Status: approaches picked by the owner in chat, Dec 17, 2026 (revised the same day: three times kept for shorter names, one red, no dim steps). The mocks were
drawn from scratch copies of `draw.js` outside the repo and have not been seen
on a panel. Not built when this was written.

## Why
On the rows screen `FOREST` and `COTTAGE` read as generic nouns, not places
(owner). Longer labels need room, so a row with a long name gives up its third
time. The same names should reach the 64 ticker, which has no room beside
`min`. The alert circle is too bright (owner), and the board's other status
reds follow it.

## Goals
- Rows: `FOREST PK`, `ASHL/63`, `CG GROVE` in place of `FOREST`, `ASHLAND`,
  `COTTAGE`.
- A 64 row keeps three times when its name fits beside them and shows two
  when it doesn't; the name is never cut to keep a third time.
- The 64 ticker shows `Forest Pk`, `Ashl/63`, `Cg Grove` whole.
- The alert circle and the board's other status reds are one darker red.
- The "Dim later times step by step" setting is removed.

## Not goals
- Two panels: the ticker and full-width rows keep the full names; nothing in
  their layout changes. The halves take the new short names and keep their
  own rule (up to three times, a time dropped to keep a name whole).
- The frozen M4 and S3 builds from before this change keep `min` and today's
  red; their ticker shows the new names cut to 32 px (`Ashl/6`, `Cg Grov`).
- Line colors, the weather warning colors and the clock faces' art (the
  skyline's beacons and hulls) keep their reds.

## Approaches
**Rows: how far two times goes.**
- A. Two times on every 64 row. One rule and an even screen; every row loses
  its third time.
- B. Two only where the name needs it (the Dec 6 alert rule, widened). Keeps
  the most times; a Green Line station shows rows of three and of two.
  **Picked** by the owner after seeing both ("keep 3 times for shorter
  names").

**Ticker: where `Forest Pk`'s last 2 px come from** (41 px against the 39 px
that `m` leaves).
- 1. A closed-up word space. Reads close to `ForestPk`; needs a new glyph.
- 2. Use the edges: the name starts 1 px earlier, the time runs to the last
  column. Every ticker row loses its 1 px margins. **Picked.**
- 3. Time to the last column and 1 px before it. `Pk` and a two-digit time
  nearly touch.

## Design
**Rows (server only).**
- A name is fitted against the **widest** its row's times can get (the first
  `DUE`, the rest two digits, 2 px apart), so a row's count depends on its
  name and never changes as the times count down. Room is 27 px beside three
  times and 36 px beside two: `ASHL/63` (27) and the short names keep three;
  `CG GROVE` (29), `FOREST PK` (33) and `ROSEMONT` (31, cut until now) show
  two. Only the third time is given up: a name too long beside two is cut as
  today (`CUMBERLAND`).
- An alerted row keeps its rule (the name and circle fitted the same way).
  `FOREST PK` with the circle (40 px against 37) is cut to `FOREST‥` and
  keeps two times.
- "Dim later times step by step" (`timeSteps`, payload `ts`) goes: the
  control, the saved setting, and the payload field (retired, as `key` was).
- The short-name table changes (`destinations.js`), so row keys do too:
  saved filters are renamed on load (`BL:Forest` → `BL:Forest Pk`,
  `GR:Ashland` and the older `GR:63rd` → `GR:Ashl/63`, `GR:Cottage` →
  `GR:Cg Grove`).

**64 ticker and the red (S3 firmware).**
- Simplified the same evening (owner: "new firmware always draws m at 64";
  the M4 is being dropped, though not in this project). The renderers have
  one 64 ticker layout: the name from x6 (was x7) and the time
  right-aligned to column 63 (was 62) as digits, 1 px and a lowercase `m`
  (5 px); `Due` at column 63. A two-digit time starts at column 49, so a
  41 px name has 2 px clear. No payload flag and no table of old names.
- One check stays on the server: a build reports the `tkm` capability and
  gets its ticker names fitted to 41 px; a build from before still draws
  `min`, so its names are cut to 32 px (`Ashl/6`) rather than run into the
  time. It can go once no board runs an older build.
- The M4's parity run skips every 64 ticker scenario (`s3only`).
- The status red (`C.red`) becomes `#a01414` everywhere it is used: the alert
  circle, the two-panel alert words, the stale-data line, Metra's late times
  and the knob menu's confirm (the owner: "use that color for the other reds
  on the board too"; the shade is my call, to judge on the panel). Thin red
  text (late times, alert words) gets dimmer with it.
- The renderers' third-time dim step and its scenarios are removed.

## Calls made here, not by the owner
- `CG GROVE` over `C GROVE` (the owner's proposal; C and G are close at 3x5).
- The shade `#a01414`.
- The halves take the short names, not the full ones.
- "The other reds" read as the status red only, not line colors, warning
  colors or clock-face art.

## Delivery
Two PRs: the rows and the removed setting (server only, live on merge), then the ticker and the red
(needs an S3 build and a look at the panel).
