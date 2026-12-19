# Ticker: the list holds still for a cycle (Dec 18, 2026)

Status: design approved by the owner in chat, Dec 18, 2026. Not seen on a
panel.

## Why
The ticker draws the newest payload on every frame, so a fetch that lands
mid-cycle reorders the rows under the reader, and a train that drops off
shifts every row up. The CTA's platform signs show their pages in a fixed
order, then change the list between cycles (owner: "more like how the real
one handles it").

## Goals
- The order of the ticker's rows never changes while its pages are showing.
- After the last page, the rows fade out, the newest list is taken, and
  page 1 fades in.

## Not goals
- No payload, contract, setting or server change.
- The slides between pages, the hold and slide speeds, and the row layout
  stay as they are.
- The transit rows screen and the peek chooser's still ticker view are
  untouched.

## Anti-goal
- A board at a quiet station that pulses every hold for no reason.

## Approaches
- A. Freeze the order only and keep each row's time fresh by matching rows
  to the new payload. Ticker items carry no train id (`ln`, `d`, `t`, `s`,
  `a`), so the match would be a guess by line, destination and position;
  a wrong guess shows one train's time on another's row. Dropped.
- B. Freeze the whole list for the cycle. **Picked** (owner). Countdowns
  still tick, because they come from the clock. A re-prediction waits for
  the wrap: up to about 28 s at the default speeds (three pages of 8 s and
  two 1.2 s slides, plus the fade), about 49 s at the slowest.

## Design
- **The snapshot.** The pager keeps a copy of the ticker's shown items,
  taken when page 1 starts. The renderer draws the copy as it is: a train
  that leaves mid-cycle keeps its row, reading `Due`, until the wrap.
  `stale` (the red line, schedule-only icons) still follows the newest
  payload.
- **The wrap.** After the last page's hold the rows (rows 7–31) fade to
  black over 125 ms; then the newest list is taken, the page is 1, and the
  rows fade in over 125 ms. The header and the stale line stay lit. The
  page's hold counts from the moment the list is taken. This replaces the
  slide from the last page to the first.
- **One page** (two trains or fewer): the last page is the only page. At
  the end of each hold the newest list is compared with the one showing,
  by line and destination in order. The same: it is taken silently (times
  and icons update in place) and the hold restarts. Different: the fade.
- **Nothing showing:** an empty list takes the newest one as soon as it has
  trains (fading in), without waiting out a hold.
- **Fresh starts** (the newest list at page 1, no fade): the first payload,
  a station change, and switching to the ticker screen.
- **Not drawn for a while** (added after review, Dec 18): the knob menu, a
  lost connection's status screens or a blocked loop can leave the pager
  unstepped. A step that arrives a whole page late on an earlier page
  (the hold, the slide and another hold), or past the whole fade-out on
  the last page without any of it drawn, starts fresh from the newest
  list with no fade, so the board never shows minutes-old trains as
  current or fades in from a black it never faded to. A step that is only
  late (a slow request on a board without its network task) carries on.
- **The hold made longer mid-fade:** back to holding at full level.
- **Where.** `draw.js` first: `renderTicker` takes `items` (the frozen
  list) and `rowFade` (0–1), and `createTickerPager()` is the reference for
  the paging; `sim.html` uses it. `draw.cpp` and `player.cpp` mirror them.
  Parity scenarios cover `items` and `rowFade`; `draw.test.js` covers the
  pager and `app_test.cpp` the firmware's.

## Calls made here, not by the owner
- The fade's speed: 125 ms out, 125 ms in, the screen change's.
- A departed train keeps its row until the wrap (it is nearly always on
  page 1, which has passed by then).
- An empty ticker doesn't wait out a hold.
- `busy` is true only inside the fade windows (bounded by time), so an OTA
  install can't be held off by a ticker that isn't being drawn.

## Known and left (review, Dec 18)
- A departed train holding its row is still its destination's soonest, so
  the next train to the same place reads `2m`, not `Due`, until the wrap
  (bunched trains only; the 30 s drop grace already did this for 30 s).
  Follows from freezing the list; the owner's call.
- Without the network task (the fallback), a request can block the loop
  mid-fade and leave the rows dim for its length.

## Delivery
One PR. Needs an S3 build and a look at the panel: the fade's speed, and
whether the wrap reads as a refresh.
