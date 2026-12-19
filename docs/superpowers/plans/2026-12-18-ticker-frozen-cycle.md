# Ticker Frozen Cycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The ticker's rows keep their order for a whole cycle of pages; after the last page the rows fade out, the newest list is taken, and page 1 fades in.

**Architecture:** `draw.js` is the reference: `renderTicker` learns to draw a given list (`items`) at a given level (`rowFade`), and `createTickerPager()` owns the paging (snapshot, hold, slide, fade). `sim.html` uses the pager. `draw.cpp` mirrors both (`render_ticker`, `draw::TickerPager`) and `player.cpp` drives the pager in place of its own page arithmetic.

**Tech Stack:** plain JS (`node:test`), C++17 (native tests through `firmware-s3/tests/parity.test.js`).

**Spec:** `docs/superpowers/specs/2026-12-18-ticker-frozen-cycle-design.md`

## Global Constraints

- No payload, contract, setting or server change.
- `draw.cpp` stays pixel-identical to `draw.js`; change `draw.js` first.
- Fade: `TICKER_FADE_MS = 125` out, 125 in, linear, rows 7–31 only (each channel `Math.round(v * k)`).
- Run tests under a timeout: `timeout -k 5 120 node --test <file>`, `timeout -k 5 300 npm test`.
- Not built or flashed here; the PR says what is unseen on a panel.

## Review Focus

- A payload lands during the 125 ms fade-out: the fade completes and takes that newest list (no flicker back).
- The board draws nothing for a while (chooser, another screen, a blocked loop) and comes back long after the hold ended: the newest list at page 1, no stuck `busy`.
- The list shrinks from three pages to one (or to none) at the wrap: page 1, no out-of-range page.
- Every train on the frozen list has left before the wrap: the rows stay (reading `Due`) until the wrap, then the screen shows the new list or none.
- `stale` turns on mid-cycle: the red line and the schedule icons show at once on the frozen rows.

Each has a test in Task 2 (pager) or Task 1 (`stale` on `items`).

---

### Task 1: `renderTicker` draws a given list at a given level

**Files:**
- Modify: `server/board/draw.js` (`renderTicker`)
- Test: `server/board/draw.test.js`

**Interfaces:**
- Produces: `renderTicker(p, { items, rowFade, page, slide, now })`. `items`: an array of ticker items drawn as given (no drop filter; `p.stale` still marks each schedule-only); absent: `liveTicker(p, now)` as today. `rowFade`: 0–1, default 1; below 1 every pixel in rows 7–31 is scaled after the rows are drawn. `draw.liveTicker(p, now)` exported from `create()`'s return.

- [x] Tests: `items` replaces the payload's list (a payload with other trains draws the given ones, in the given order; an item 5 minutes past still draws, reading `Due`); `items` with `p.stale` draws the clock icon; `rowFade: 0` leaves rows 7–31 black and the header lit; `rowFade: 0.5` halves a row's fill color; `rowFade` absent equals today's frame.
- [x] Run, see them fail; implement; run, pass; commit.

### Task 2: `createTickerPager()` and the simulator

**Files:**
- Modify: `server/board/draw.js`, `server/board/sim.html`
- Test: `server/board/draw.test.js`

**Interfaces:**
- Consumes: Task 1.
- Produces: `createTickerPager()` → `{ step(p, now, t), busy(p, t), due(p, t), reset() }`, and `TICKER_FADE_MS`.
  - `step` returns `{ items, page, pages, slide, rowFade }`, ready to spread into `renderTicker`'s opts.
  - `busy(p, t)`: a slide, the fade-out window (`hold <= since < hold + TICKER_FADE_MS` on the last page) or the fade-in is running. A function of time only.
  - `due(p, t)`: the last page's hold has ended (a still frame must be redrawn so `step` runs).
  - `reset()`: the next `step` takes the newest list at page 1 with no fade.

Rules for `step` (state: `items` or null, `page`, `start`, `inAt` or null, `leaving`):

```
if items is null: take(t), no fade-in
else if items is empty and live(p, now) isn't: take(t), fade in
pages = max(1, ceil(items.length / 2)); since = t - start; last = page == pages - 1
if not last: since >= hold + slide -> page++, start = t
else if since >= hold:
  if !leaving and pages == 1 and sameRows(live, items): items = live, start = t   (silent)
  else leaving = true; since >= hold + TICKER_FADE_MS -> take(t), fade in
slide = !last && since > hold ? (since - hold) / slide : 0
rowFade = leaving ? max(0, 1 - (since - hold) / FADE) : inAt != null && t - inAt < FADE ? (t - inAt) / FADE : 1
take(t): items = live(p, now); page = 0; start = t; leaving = false
sameRows: same length and the same `ln` and `d` at every index
```

- [x] Tests (three pages, `pageHold` 8000, `slide` 1200, driving `step` in 25 ms steps): a payload with a new order set mid-cycle doesn't change `items` until the wrap; pages go 0, 1, 2 with slides between and no slide after page 2; at the wrap `rowFade` falls to 0, `items` becomes the new list, `page` is 0, `rowFade` rises to 1; a payload landing mid fade-out is the one taken; one page with the same rows: no `rowFade` below 1 across three holds, and a changed time shows after the hold; one page with a changed destination: a fade; three pages shrinking to one item: page 0; a frozen list whose trains have all left keeps its length until the wrap; `step` not called for 60 s past the hold: the next call returns the new list at page 0 and `busy` is false after `TICKER_FADE_MS`; empty then trains: taken at once; `reset()`: the newest list, `rowFade` 1.
- [x] Run, fail; implement; pass.
- [x] `sim.html`: replace `page` / `pageStart` with a pager (`reset()` in `resetAnimation`), keep the `page N of M` caption.
- [x] Commit.

### Task 3: `draw.cpp` mirrors the renderer and the pager

**Files:**
- Modify: `firmware-s3/ctaboard/src/draw.h`, `draw.cpp`, `firmware-s3/tests/parity.cpp`, `firmware-s3/tests/scenarios.js`

**Interfaces:**
- Produces: `RenderOpts::ticker_items` (`const Value *`, a JSON array; null: the payload's), `RenderOpts::row_fade` (`double`, 1); `draw::live_ticker_items(p, now)` → `Value` (array of copies); `draw::TICKER_FADE_MS`; `class draw::TickerPager { struct Out { int page, pages; double slide, row_fade; }; Out step(const Value &p, double now, double t); bool busy(const Value &p, double t) const; bool due(const Value &p, double t) const; void reset(); const Value &items() const; }`.
- `parity.cpp` reads `items` and `rowFade` from a scenario's frame opts.

- [x] Scenarios: `ticker frozen list` (64 and wide): `items` given, at `rowFade` 1, 0.5, 0.2, 0; with `stale`; `items` whose first train is past (`Due`); page 1 of `items`.
- [x] Run parity, see it fail; implement; pass; commit.

### Task 4: `player.cpp` uses the pager

**Files:**
- Modify: `firmware-s3/ctaboard/src/player.h`, `player.cpp`
- Test: `firmware-s3/tests/app_test.cpp`

**Interfaces:**
- Consumes: Task 3. `Player::ticker` (a `draw::TickerPager`) replaces `page` / `page_start`; reset on a station change and in `set_screen`. `frame_key` uses `ticker.due`; `screen_busy` uses `ticker.busy`.

- [x] Tests on a `player::Player` (no rig): a reordered payload mid-cycle draws the same frame as before it landed (same `now`); after the wrap the frame equals a fresh player's on the new payload; `busy` is true during the fade and false 300 ms after it; a station change shows the new list at once; one page, same rows: `busy` never true across two holds.
- [x] Run, fail; implement; pass; `timeout -k 5 300 npm test`; commit.

### Task 5: Docs and the PR

- [x] `docs/board/design-spec.md`: §2 *Minimal animation* (the ticker line) and §6 (the paging bullet). `firmware-s3/README.md` if it describes ticker paging.
- [x] Render the wrap (fade steps) to a PNG strip from `draw.js` and look at it.
- [x] Push; open the PR; check the firmware CI run.

### After review (Dec 18)

An independent review found one regression and some hardening; all in this PR:

- [x] A long gap on an earlier page showed the old list for one or two more pages. Both pagers now start fresh when a step arrives a whole page late (`since >= 2 * pageHold + slide`), and when the fade-out was never drawn on the last page (no fade in from black). Tests: `draw.test.js`, `app_test.cpp`.
- [x] `rowFade` left 0–1 when the hold was made longer mid-fade: back to holding.
- [x] A pager parity scenario (`tickerSteps` in `scenarios.js`, `parity.cpp`): the same script through both pagers.
- [x] A main-loop test (`Board::step`): the wrap reaches the panel as dim, black, dim, full, and nothing stays dim. A `set_screen` away-and-back test.
- [x] Tests compare frames of their own (a reused frame hid a mutation).
- [x] `draw::ticker_pages` removed (no callers); `followups.md` corrected.
