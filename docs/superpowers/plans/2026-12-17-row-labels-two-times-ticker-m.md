# Destination labels, two times a row, the 64 ticker's `m`, a darker alert circle: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 64 board's rows show `FOREST PK`, `ASHL/63` and `CG GROVE` beside at most two times; a 64 ticker on new S3 firmware shows the same names beside a lowercase `m`; the alert circle is `#a01414`.

**Architecture:** Two PRs. PR 1 is server only: the short-name table and the row formatter change, saved row keys are renamed on load, and the 64 ticker keeps its old names through a small legacy table. PR 2 adds a firmware capability (`tkm`); for a 64 board that reports it the server sends a payload flag and fits ticker names to the wider room, and `draw.js` / `draw.cpp` draw the ticker with `m` only when the flag is set, so the frozen M4 and older S3 builds are untouched.

**Tech Stack:** Node (no framework), `node:test`, C++17 firmware checked by the pixel-parity suite (`npm test`, needs g++).

**Spec:** `docs/superpowers/specs/2026-12-17-row-labels-two-times-ticker-m-design.md`

## Global Constraints

- Server changes stay additive for the frozen M4: no payload field renamed, removed or changed in meaning.
- `draw.js` first, then `draw.cpp` pixel-identical; a scenario in `firmware/tests/scenarios.js` for each new case; scenarios the M4 can't draw get `s3only`.
- Widths come from `measure()` in `server/board/fonts.js`, never from character counts.
- `docs/board/contract.md` and `docs/board/design-spec.md` change in the same PR as the behavior.
- Run tests as `timeout -k 5 300 npm test`.
- Exact values: labels `Forest Pk`, `Ashl/63`, `Cg Grove`; two times; ticker name from x6, time right edge column 63, 1 px between digits and `m`, name room 41 px; alert circle `#a01414`; capability and payload flag both named `tkm`.
- Nothing here is seen on a panel: say so in each PR.

## Review Focus

- A saved filter with an old key (`BL:Forest`, `GR:Ashland`, `GR:63rd`, `GR:Cottage`): the board keeps showing that destination after the rename. (Task 2)
- A Blue Line major alert: `FOREST PK` is cut to `FOREST‥` and keeps two times; it never drops to one. (Task 1)
- A 64 board on old firmware (no `tkm`): its ticker shows `Forest`, `Ashlan`, `Cottage` exactly as before, with no flag in the payload. (Tasks 1, 4)
- A 128 board that reports `tkm`: no flag, and its ticker keeps `min` and the full names. (Task 4)
- The 64 ticker's second train within a minute (`2m`, not `Due`) and `Due` itself sit at column 63 with the flag. (Task 5)

---

## PR 1: rows (branch `claude/row-labels-two-times-7Kd2x`)

### Task 1: Short names and two times a row

**Files:**
- Modify: `server/board/destinations.js`, `server/board/arrivals.js`
- Test: `server/board/arrivals.test.js`, `server/board/demo-arrivals.test.js`, `server/board/index-simulator.test.js`

**Interfaces:**
- Produces: `legacyTickerDest(name: string): string` exported from `destinations.js` (`'Forest Pk'` → `'Forest'`, `'Ashl/63'` → `'Ashland'`, `'Cg Grove'` → `'Cottage'`, anything else unchanged). `arrivals.js` constants `MAX_TIMES = 2` (64 destination rows) and `HALF_TIMES = 3` (`halfRow`).

- [ ] **Step 1: Write the failing tests** in `arrivals.test.js`:

```js
test('64 rows show at most two times, with the longer names whole', () => {
  const a = (ln, dest, dir, mins) => mins.map((m, i) => ({ ln, dest, known: true, dir, t: now + m * 60, s: 0, rn: `${ln}${dir}${i}` }));
  const { rows } = format([...a('BL', "O'Hare", 1, [2, 9, 17]), ...a('BL', 'Forest Pk', 5, [10, 22, 31]), ...a('GR', 'Ashl/63', 5, [11, 23, 33]), ...a('GR', 'Cg Grove', 5, [12, 24, 35])], base, { now });
  assert.deepEqual(rows.map((r) => [r.lbl, r.t.length]), [["O'HARE", 2], ['FOREST PK', 2], ['ASHL/63', 2], ['CG GROVE', 2]]);
});
test('an alerted Forest Park row is cut and keeps two times', () => {
  const items = [10, 22, 31].map((m, i) => ({ ln: 'BL', dest: 'Forest Pk', known: true, dir: 5, t: now + m * 60, s: 0, rn: String(i) }));
  const [row] = format(items, base, { now, alerts: new Set(['BL']) }).rows;
  assert.equal(row.al, 'FOREST' + String.fromCodePoint(G.CUT));
  assert.equal(row.t.length, 2);
});
test('Train Tracker names map to the new short names; the 64 ticker keeps the old ones', () => {
  assert.equal(shortDest('Forest Park').name, 'Forest Pk');
  assert.equal(shortDest('63rd Street').name, 'Ashl/63');
  assert.equal(shortDest('Ashland/63rd').name, 'Ashl/63');
  assert.equal(shortDest('Cottage Grove').name, 'Cg Grove');
  const t = (dest) => format([{ ln: 'GR', dest, known: true, dir: 5, t: now + 300, s: 0 }], base, { now }).ticker[0].d;
  assert.equal(t('Forest Pk'), 'Forest');
  assert.equal(t('Ashl/63'), 'Ashlan');
  assert.equal(t('Cg Grove'), ligatures('Cottage'));
});
```

(`base`, `now`, `G`, `ligatures` as the file already defines or imports them; add imports it lacks.)

- [ ] **Step 2: Run** `timeout -k 5 120 node --test server/board/arrivals.test.js`. Expected: the three new tests fail.
- [ ] **Step 3: Implement.** `destinations.js`: `SHORT_DEST` values `'Forest Pk'`, `'Ashl/63'` (both `Ashland/63rd` and `63rd Street`; keep the comment on why not 63rd alone), `'Cg Grove'`; add and export `legacyTickerDest`. `arrivals.js`: `MAX_TIMES = 2`, `HALF_TIMES = 3` used by `halfRow`; drop `ALERT_MIN_TIMES` and the branch that gave up the third time (two is now the most); the 64 branch of `tickerOf` fits `ligatures(legacyTickerDest(a.dest))`.
- [ ] **Step 4: Update the existing expectations** these changes move, in `arrivals.test.js`, `demo-arrivals.test.js` and `index-simulator.test.js`: old labels and keys (`FOREST`, `ASHLAND`, `COTTAGE`, `BL:Forest`, `GR:Ashland`, `GR:Cottage`) and every 64-row assertion of three times. Halves and wide rows keep their counts; if one changes, the code is wrong, not the test.
- [ ] **Step 5: Run** `timeout -k 5 300 npm test`. Expected: all pass (parity included: scenarios built from fixtures now carry two times and both renderers draw them).
- [ ] **Step 6: Commit** `Rows: Forest Pk, Ashl/63, Cg Grove; two times on a 64 row`.

### Task 2: Rename saved row keys

**Files:**
- Modify: `server/board/state.js` (the `RENAMED` map in `load()`)
- Test: `server/board/state.test.js`

- [ ] **Step 1: Extend the existing rename test** (the one writing `PK:54th`): saved `rows: ['PK:54th', 'BL:Forest', 'GR:63rd', 'GR:Ashland', 'GR:Cottage']` loads as `['PK:54/Crmk', 'BL:Forest Pk', 'GR:Ashl/63', 'GR:Cg Grove']` (the two old names for Ashland/63rd become one row).
- [ ] **Step 2: Run** `node --test server/board/state.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement:** `RENAMED` gains `'BL:Forest': 'BL:Forest Pk'`, `'GR:Ashland': 'GR:Ashl/63'`, `'GR:Cottage': 'GR:Cg Grove'`, and `'GR:63rd'` now maps straight to `'GR:Ashl/63'`. Drop duplicates the rename produces (keep the first).
- [ ] **Step 4:** Run, expect PASS. Check any other `rows` fixture in `state.test.js` / `index*.test.js` still validates against `stationDestinations`.
- [ ] **Step 5: Commit** `State: rename saved rows to the new short names`.

### Task 3: Control page, docs, mockup

**Files:**
- Modify: `server/board/control.html` (the `timeSteps` row), `docs/board/design-spec.md` (§5 Rows, CTA alerts *Fitting*, Destination labels table, Busy stations), `docs/board/contract.md` (Row `t`, `al`, field `ts`), `docs/board/wide-spec.md` where it names the 64 short names
- Create: `docs/board/mockups/rows-review/labels-two-times-64.png` (the round-2 sheet from the design chat)

- [ ] **Step 1:** Show the `timeSteps` control only for a two-panel board (a 64 row has no third time); follow how `wideRow` is shown and hidden.
- [ ] **Step 2:** Rewrite the spec and contract passages to the new rule, dated Dec 17, 2026, keeping the history lines (what it was, why it changed: the owner's "generic nouns"). The contract's `t`: up to 2 on a 64 board's destination rows, up to 3 in a half, up to 5 full-width.
- [ ] **Step 3:** Render one Blue and one Green fixture through `format` + `render()` to PNG and look at them.
- [ ] **Step 4: Run** `timeout -k 5 300 npm test`; commit `Docs and control page for two times a row`; push; open PR 1.

---

## PR 2: ticker `m` and the alert circle (branch `claude/ticker-m-alert-red-7Kd2x`, on top of PR 1)

### Task 4: Server: the `tkm` capability and flag

**Files:**
- Modify: `server/board/arrivals.js`, `server/board/index.js`, `docs/board/contract.md`
- Test: `server/board/arrivals.test.js`, `server/board/index.test.js`

**Interfaces:**
- Produces: `format(arrivals, cfg, { ..., tickerM: boolean })`: with `tickerM` on a 64 board each ticker `d` is `fit('5x7', ligatures(a.dest), TICKER_M_DEST_PX)`; exported `TICKER_M_DEST_PX` (41, computed from `measure`). Payload field `tkm: true` for a board with `caps.tkm` and `cols !== 128`; absent otherwise.

- [ ] **Step 1: Failing tests.** `arrivals.test.js`: `TICKER_M_DEST_PX === 41`; with `tickerM: true` the ticker's `d` for `Forest Pk`, `Ashl/63`, `Cg Grove`, `54/Crmk`, `Rosemont` is each name whole, and `Cumberland` is still cut; with `cols: 128` and `tickerM: true` the ticker is unchanged. `index.test.js`: `/board/update?...&hk=tkm` on a 64 board has `tkm === true` and a whole `Forest Pk`; without `hk` no `tkm` key and `Forest`; `&hk=tkm&w=128` no `tkm` key.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** `capsOf` gains `tkm: capOk(id, q, 'tkm')`; `update()` passes `tickerM: caps.tkm && board.cols !== 128` to `format` and adds `tkm: true` to the payload on the same condition. Contract: the `tkm` field, the capability, the ticker item's `d`.
- [ ] **Step 4: Run** `npm test`, expect PASS. **Commit** `Server: tkm capability, wider 64 ticker names`.

### Task 5: Renderers: `m` on the 64 ticker, `#a01414` alert circle

**Files:**
- Modify: `server/board/draw.js` (`drawTickerItem`, palette `C`), `firmware-s3/ctaboard/src/draw.cpp` (`draw_ticker_item`, `C::`), `firmware-s3/ctaboard/src/app.h` (`CAPS` gains `:tkm`), `firmware/tests/scenarios.js`
- Test: `server/board/draw.test.js`, parity via `npm test`

**Interfaces:**
- Consumes: payload `tkm` (Task 4).
- Produces: `C.alert = '#a01414'`, used by the three `ALERT_DISC` draws only (rows, 64 ticker, wide ticker). `drawTickerItem(..., m)` where `m` is `p.tkm === true`.

- [ ] **Step 1: Failing tests** in `draw.test.js`, by pixel: with `tkm: true` and an item 12 minutes out, the name's first lit column is 6 or 7 (x6 origin), column 63 is lit on the text rows, columns 47–48 are band-colored for a 41 px name (`Forest Pk`), and the `m` occupies columns 59–63; the same payload without `tkm` draws as today: the `min` glyph in columns 52–62 and column 63 band-colored. An alerted row's circle is `#a01414`; the stale line stays `#ff2020`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: `draw.js`.** With `m`: name at x6; `Due` right-aligned to 63; otherwise `m` at `63 - 5 + 1`, digits right-aligned to `63 - 5 - 1` (the bunched `2` likewise). Without `m`: today's code path, unchanged. `C.alert` for the three discs.
- [ ] **Step 4: Scenarios** (all `s3only`): `ticker m` (two pages, a slide at 0.5), `ticker m due and bunched`, `ticker m alert and scheduled`; alert-circle scenarios already exist and are already `s3only`.
- [ ] **Step 5: `draw.cpp`** mirrors Step 3 line for line; `CAPS` gains `:tkm`. **Run** `timeout -k 5 300 npm test`. Expected: parity passes for the S3 and, untouched, for the M4.
- [ ] **Step 6: Commit** `Ticker: m on a 64 with tkm; alert circle #a01414`.

### Task 6: Docs, mockups, PR

**Files:**
- Modify: `docs/board/design-spec.md` (§3 `min` glyph note, §4 color table, §6 ticker), `docs/board/contract.md` if Task 5 changed anything Task 4 didn't cover
- Create: `docs/board/mockups/rows-review/ticker-m-64.png`, `alert-red.png` (from the design chat's sheets, re-rendered from the real `draw.js`)

- [ ] **Step 1:** Spec text, dated Dec 17, 2026: the 64 ticker's `m` layout and its 41 px; the wide ticker keeps `min`; the alert circle's color with "to judge on the panel"; the three options for `Forest Pk` and which was picked.
- [ ] **Step 2:** Re-render both sheets from the repo's `render()` and look at them.
- [ ] **Step 3:** `npm test`; commit; push; open PR 2 against PR 1's branch; check the firmware CI compile on the PR. The PR says: needs an S3 build, unseen on a panel, and which serial or photo check to send back.
