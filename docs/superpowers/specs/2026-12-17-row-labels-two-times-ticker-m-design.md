# Destination labels, two times a row, the 64 ticker's `m`, a darker alert circle (Dec 17, 2026)

Status: approaches picked by the owner in chat, Dec 17, 2026. The mocks were
drawn from scratch copies of `draw.js` outside the repo and have not been seen
on a panel. Not built when this was written.

## Why
On the rows screen `FOREST` and `COTTAGE` read as generic nouns, not places
(owner). Longer labels need room, so a row gives up its third time. The same
names should reach the 64 ticker, which has no room beside `min`. The alert
circle is too bright (owner).

## Goals
- Rows: `FOREST PK`, `ASHL/63`, `CG GROVE` in place of `FOREST`, `ASHLAND`,
  `COTTAGE`.
- A 64 board's destination rows show at most two times.
- The 64 ticker shows `Forest Pk`, `Ashl/63`, `Cg Grove` whole.
- The alert circle is a darker red.

## Not goals
- Two panels: the ticker and full-width rows keep the full names; nothing in
  their layout changes. The halves take the new short names and keep their
  own rule (up to three times, a time dropped to keep a name whole).
- The frozen M4 and S3 builds from before this change keep `min`, today's
  ticker names and today's red.
- The stale-data line, Metra's late times, the two-panel alert words and the
  knob menu's confirm keep `#ff2020`.

## Approaches
**Rows: how far two times goes.**
- A. Two times on every 64 row. One rule and an even screen; every row loses
  its third time. **Picked** (the owner's first ask; with `CG GROVE` at 29 px
  two of the three new names need the room, so B is patchy).
- B. Two only where the name needs it (the Dec 6 alert rule, widened). Keeps
  the most times; a Green Line station shows rows of three and of two.

**Ticker: where `Forest Pk`'s last 2 px come from** (41 px against the 39 px
that `m` leaves).
- 1. A closed-up word space. Reads close to `ForestPk`; needs a new glyph.
- 2. Use the edges: the name starts 1 px earlier, the time runs to the last
  column. Every ticker row loses its 1 px margins. **Picked.**
- 3. Time to the last column and 1 px before it. `Pk` and a two-digit time
  nearly touch.

## Design
**Rows (server only).**
- `MAX_TIMES` for a 64 board's destination rows is 2. Label room beside the
  widest two times is 36 px (27 px beside three): `FOREST PK` 33, `ASHL/63`
  27, `CG GROVE` 29.
- An alerted row: the name and circle have 37 px. `FOREST PK` (40 px with the
  circle) is cut to `FOREST‥`, the existing rule; nothing drops to one time.
- The short-name table changes (`destinations.js`), so row keys do too:
  saved filters are renamed on load (`BL:Forest` → `BL:Forest Pk`,
  `GR:Ashland` and the older `GR:63rd` → `GR:Ashl/63`, `GR:Cottage` →
  `GR:Cg Grove`).
- The ticker keeps today's names for a board that draws `min`
  (`Forest`, `Ashland`, `Cottage`), from a small table of the old names.

**64 ticker and the alert circle (S3 firmware).**
- A new build reports a capability; for such a 64 board the payload carries a
  flag and the ticker's names are fitted to 41 px. With the flag the board
  draws the name from x6 (was x7) and the time right-aligned to column 63
  (was 62): digits, 1 px, a lowercase `m` (5 px); `Due` at column 63. A
  two-digit time starts at column 49, so a 41 px name has 2 px clear.
- Without the flag everything draws as today, so the M4 and older S3 builds
  are untouched and their parity scenarios stay as they are.
- The alert circle's red layer is `#a01414` on rows and both tickers (my
  call on the shade; the owner judges it on the panel).

## Calls made here, not by the owner
- `CG GROVE` over `C GROVE` (the owner's proposal; C and G are close at 3x5).
- The shade `#a01414`.
- The halves take the short names, not the full ones.
- The third-time-dimmer setting no longer does anything on a 64 board's rows.

## Delivery
Two PRs: the rows (server only, live on merge), then the ticker and the red
(needs an S3 build and a look at the panel).
