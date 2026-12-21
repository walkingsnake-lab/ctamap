'use strict';
// Train Tracker arrivals -> the `rows` and `ticker` parts of /board/update.
// Rules: docs/board/design-spec.md §5–6 and docs/board/contract.md.

const { parseCtaTime, wallSeconds } = require('./time');
const { lineCode, shortDest, fullDest, resolveDest, endsHere, originOf, LINE_ORDER, LINE_DESTS, DEST_MAPID } = require('./destinations');
const { measure, fit, ligatures } = require('./fonts');
const G = require('./glyphs');
const { alertWordChoices } = require('./cta-alerts');

// Transit row geometry (x positions on the 64px panel).
const LABEL_X = 5;       // after the 3px color block + 2px gap
const CHRONO_LABEL_X = 9; // chronological rows: digit, 1px gap, 3px block, 2px gap
const RIGHT_X = 63;      // times are right-aligned to the last column
const LABEL_GAP = 3;     // min px between label and times
// Times are 3px apart, tightening to 2px when a row is full (draw.js does the
// same), so labels are fitted against the 2px spacing.
const MIN_TIME_GAP = 2;
const MAX_TIMES = 3;
// A 64 board's row gives up its third time for a name that doesn't fit
// beside three (design spec §5, Rows), no more: a name still too long
// beside two is cut.
const MIN_TIMES = 2;

// Ticker geometry: destination starts 2px into the fill (x=7); minutes and
// the 11px "min" glyph are right-aligned to column 62.
const TICKER_DEST_PX = 32;
const TICKER_COUNT = 6;
// A 64 board whose firmware draws the time with a lowercase m (capability
// `tkm`; draw.js drawTickerItem): the name from x6, 2 px clear of the widest
// time ("99", 1 px, "m", right-aligned at 63). Room for the short names the
// rows use (`Forest Pk` is 41 px). Firmware from before draws `min` and gets
// its names fitted to TICKER_DEST_PX.
const TICKER_M_X = 6;
const TICKER_M_DEST_PX = 63 - (measure('5x7', '99') + 1 + measure('5x7', 'm')) - 2 - TICKER_M_X + 1;
// Wide board (draw.js drawTickerItemWide): the full name from x7, 3 px
// clear of the widest time ("99" and the min glyph, right-aligned at 116).
const WIDE_TICKER_DEST_PX = 116 - (measure('5x7', '99') + 2 + measure('5x7', String.fromCodePoint(G.MIN))) - 3 - 7 + 1;
// Wide ticker, a line with a major alert: the circle follows the name, as
// on the CTA's platform signs, WIDE_TICKER_ALERT_GAP px after it; the name
// gives up that room.
const WIDE_TICKER_ALERT_GAP = 3;

// Drop an arrival once it's this far past its time (contract countdown rules).
const DROP_GRACE = 30;

// Chronological view (design spec §5): one train per row. Sent with a couple
// of extra trains so the board can bring the next one in between updates.
const CHRONO_EXTRA = 2;
// Back to destination rows only after they've fit this long. 0 = switch
// back as soon as they fit; raise it if the view flips too often.
const CHRONO_HOLD = 0;
// Wide boards (formatWide): several layouts, so more thresholds to cross as
// destinations come and go; back to a sparser one only after it has fit
// this long (s). The split and destination rows rank alike.
const WIDE_VIEW_HOLD = 60;
const WIDE_RANK = { split: 0, dest: 0, cols2: 2, chrono: 3, soonest: 3 };
const WIDE_VIEWS = ['split', 'dest', 'cols2', 'chrono'];  // wideBuilders' order (`soonest` takes chrono's place)
// Chrono labels are fitted against the widest single time ("99m" or "DUE").
const CHRONO_TIME_PX = Math.max(measure('small', '99m'), measure('small', 'DUE'));

// Alerted rows (design spec §5, CTA alerts): the label, then the 5x5 alert
// circle 2px after it, at least 2px clear of the times. The label (`al`) is
// fitted against the widest times this row's count can reach, so it doesn't
// change length as the times count down. The name stays whole and the row
// shows fewer times instead (format: the third only, MIN_TIMES; halfRow and
// wideRow: down to one); a name still too long is cut and ends with the
// two-dot CUT glyph.
const ALERT_ICON_PX = 5;
const ALERT_ICON_GAP = 2;  // blank px between the label and the circle
const ALERT_TIME_GAP = 2;  // blank px between the circle and the times
const CUT = String.fromCodePoint(G.CUT);

// Widest `n` times can be: the first may read DUE (later ones can't: one DUE
// per destination), the rest two digits, at the tight 2px spacing.
function widestTimesWidth(n, gap = MIN_TIME_GAP) {
  if (!n) return 0;
  return Math.max(measure('small', 'DUE'), measure('small', '99'))
    + (n - 1) * (measure('small', '99') + gap);
}

// name: the full uppercase label. px: room from the label's x to the end of
// the alert circle.
function alertLabel(name, px) {
  const room = px - ALERT_ICON_GAP - ALERT_ICON_PX;
  const full = fit('small', name, Infinity);
  if (measure('small', full) <= room) return full;
  const chars = [...full];
  while (chars.length && measure('small', chars.join('').trimEnd() + CUT) > room) chars.pop();
  const cut = chars.join('').trimEnd();
  return cut ? cut + CUT : '';
}

// The header and weather strip are the most the board shows. When the live
// destinations don't fit as rows, the weather strip goes first, then the
// header, so up to 5 destinations stay as rows. Past 5:
//   - rowsFirst (a 64 board's rows, since Dec 6, 2026): the header stays
//     off, so the five soonest destinations show. Six destinations never
//     show fewer rows than five did.
//   - otherwise (two panels' layouts, the old chronological list): the
//     header comes back if it's on, the weather strip stays off.
// Re-evaluated on every update, so a station like Merchandise Mart gains
// and loses the weather strip as rush-only Purple service comes and goes.
// Returns the bars to show and which were hidden.
function fitBars(n, showHeader, showWeather, rowsFirst = false) {
  const hidden = [];
  let h = showHeader, w = showWeather;
  if (n > maxRows(h, w)) {
    if (w) { w = false; hidden.push('weather'); }
    if (n > maxRows(h, w) && (rowsFirst || n <= maxRows(false, false)) && h) { h = false; hidden.push('header'); }
  }
  return { showHeader: h, showWeather: w, hidden };
}

// Destination rows, or the chronological list when they don't fit.
// prev: the last result for this board ({view, fitSince}), or null.
function chooseView(destCount, max, prev, now, hold = CHRONO_HOLD) {
  if (destCount > max) return { view: 'chrono', fitSince: null };
  if (!prev || prev.view !== 'chrono') return { view: 'dest', fitSince: null };
  const fitSince = prev.fitSince != null ? prev.fitSince : now;
  return now - fitSince >= hold ? { view: 'dest', fitSince: null } : { view: 'chrono', fitSince };
}

// Busy stations (design spec §5, "Busy stations"): more destinations than
// rows. The rows are the destinations with the soonest next trains, in the
// usual row order, each a normal row. A shown row keeps its place while its
// next train is the same one, unless a hidden destination's next train is
// more than SWAP_MARGIN sooner: predictions wobbling by a minute don't swap
// rows back and forth. Once its train leaves it competes like the rest.
// prev: the last pick's `soon` ({key: {rn, t}}: each shown row's next train),
// or null. Returns the groups to show and the new `soon` (null when all fit).
const SWAP_MARGIN = 60;
const SAME_TRAIN_S = 90;  // without run numbers: the same train if its time moved less than this
function soonest(ordered, max, prev) {
  if (ordered.length <= max) return { groups: ordered, soon: null };
  const held = (g) => {
    const a = g.items[0], was = prev && prev[g.key];
    return !!was && (a.rn != null && was.rn != null ? String(a.rn) === String(was.rn) : Math.abs(a.t - was.t) <= SAME_TRAIN_S);
  };
  // A held row counts as SWAP_MARGIN sooner, and wins a tie.
  const ranked = ordered.map((g, i) => { const h = held(g); return { key: g.key, i, h, s: g.items[0].t - (h ? SWAP_MARGIN : 0) }; })
    .sort((x, y) => x.s - y.s || y.h - x.h || x.i - y.i);
  const keep = new Set(ranked.slice(0, max).map((x) => x.key));
  const groups = ordered.filter((g) => keep.has(g.key));
  const soon = {};
  for (const g of groups) soon[g.key] = { rn: g.items[0].rn != null ? String(g.items[0].rn) : null, t: g.items[0].t };
  return { groups, soon };
}

// Max transit rows by the header and weather toggles (design spec §5
// table): each takes one row.
function maxRows(showHeader, showWeather) {
  return 5 - (showHeader ? 1 : 0) - (showWeather ? 1 : 0);
}

// What the board will draw for a time (contract countdown rules: minutes
// rounded up, DUE within 60 s).
const { timeText } = require('./draw');

// Widest the times group can get before the next update: digits only shrink
// as times count down, but the first time may turn into DUE. Only the first
// reads DUE; a later train that close is drawn as 2 (draw.js layoutCells).
function worstTimesWidth(times, now, horizon = 60, gap = MIN_TIME_GAP) {
  let w = 0;
  times.forEach((t, i) => {
    let txt = timeText(t, now, i === 0);
    if (i === 0 && timeText(t, now + horizon) === 'DUE') txt = 'DUE';
    w += measure('small', txt) + (i ? gap : 0);
  });
  return w;
}

// Raw Train Tracker JSON -> normalized arrivals for this station.
// Arrival times are taken relative to the response's timestamp (tmst) on
// CTA's wall clock and added to `now` (the fetch time; tmst when not given),
// so DST changes can't shift them (see wallSeconds).
function normalize(json, { log = console, unknown = new Set(), now } = {}) {
  const c = json && json.ctatt;
  if (!c) throw new Error('not a Train Tracker response');
  const tmstWall = wallSeconds(c.tmst);
  const anchor = now != null ? now : parseCtaTime(c.tmst);
  const arrival = (arrT) => {
    const w = wallSeconds(arrT);
    if (w == null) return null;
    if (tmstWall == null || anchor == null) return parseCtaTime(arrT);
    return Math.round(anchor + w - tmstWall);
  };
  let etas = c.eta || [];
  if (!Array.isArray(etas)) etas = [etas];
  const out = [];
  for (const e of etas) {
    const ln = lineCode(e.rt);
    const t = arrival(e.arrT);
    if (!ln || t == null) continue;
    // Trains ending at this station (Terminal Arrival at Howard, "63rd Street"
    // trains at Ashland/63rd): no one boards them, so they're kept apart
    // (`arr`), for a wide board's arriving half at an end of the line. `dest`
    // is where they came from (originOf), or the line's name.
    if (endsHere(e)) {
      const from = originOf(ln, e.trDr);
      out.push({ ln, arr: 1, dest: from ? shortDest(from).name : null, full: from, dir: Number(e.trDr) || 0, t, s: e.isSch === '1' ? 1 : 0, rn: e.rn });
      continue;
    }
    const resolved = resolveDest(e.destNm, e.staId);
    const dest = shortDest(resolved);
    if (!dest.known && !unknown.has(e.destNm)) {
      unknown.add(e.destNm);
      log.warn(`[board] unknown destination "${e.destNm}" (${e.rt}); add it to server/board/destinations.js`);
    }
    out.push({ ln, dest: dest.name, full: fullDest(resolved), known: dest.known, dir: Number(e.trDr) || 0, t, s: e.isSch === '1' ? 1 : 0, rn: e.rn });
  }
  return out;
}

// Times only count down. CTA predictions are whole minutes from when they're
// made, so a fresh prediction often comes back up to a minute later than
// what the board has counted down to (often "2 min" for a train already
// showing DUE), and the board would jump back up. For a run (line + run
// number) seen in the previous fetch, a new prediction later than the
// previous one keeps the previous time when:
// - the previous one is DUE within DUE_LEAD of this fetch (a fetch reaches
//   the board up to DUE_LEAD later: tracker poll + board poll) and the new
//   one is within DUE_LATCH_MAX; one already DUE is held at the DUE edge
//   (now + 60 s);
// - otherwise, it's less than SLIP_S later.
// Bigger slips are real delays and show.
const DUE_S = 60;
const DUE_LEAD = 60;
const DUE_LATCH_MAX = 180;
const SLIP_S = 60;

function latchDue(prev, next, now) {
  if (!prev || !prev.length) return next;
  const before = new Map();
  for (const a of prev) if (a.rn != null) before.set(`${a.ln}:${a.rn}`, a.t);
  return next.map((a) => {
    const old = a.rn != null ? before.get(`${a.ln}:${a.rn}`) : undefined;
    if (old == null || a.t <= old) return a;
    if (old - DUE_S <= now + DUE_LEAD) {
      if (a.t <= now + DUE_S || a.t > now + DUE_LATCH_MAX) return a; // DUE anyway, or a real delay
      return { ...a, t: Math.max(old, now + DUE_S) };
    }
    return a.t - old < SLIP_S ? { ...a, t: old } : a;
  });
}

// cfg: the board's state (rows filter, showHeader, showWeather).
// alerts: Set of line codes with an active service alert.
// prevView: this board's last view state (see chooseView); the new one is
// returned as viewState for the caller to keep.
// busRows: a wide board's bus rows (bus.js busHalfRows, the right half).
// tickerM: a 64 board's firmware draws the ticker's time with a lowercase m
// (capability `tkm`), which leaves its names more room.
function format(arrivals, cfg, { now, alerts = new Set(), alertWords = new Map(), prevView = null, busRows = null, tickerM = false } = {}) {
  // Lines & destinations: lines turned off here, and (otherLines false)
  // lines that don't serve the station (cfg.lines: the station's lines).
  const off = new Set(cfg.hideLines || []);
  const serves = cfg.otherLines === false && Array.isArray(cfg.lines) ? new Set(cfg.lines) : null;
  const current = (a) => a.t >= now - DROP_GRACE && !off.has(a.ln) && (!serves || serves.has(a.ln));
  const live = arrivals.filter((a) => !a.arr && current(a)).sort((a, b) => a.t - b.t);
  // Trains ending their runs here (normalize's `arr`): a wide board's
  // arriving half at an end of the line, nothing else.
  // With a destination list, only its lines' (review: a Howard board set to
  // Skokie showed Red trains arriving).
  const listLines = cfg.rows && cfg.rows.length ? new Set(cfg.rows.map((k) => String(k).split(':')[0])) : null;
  const ending = arrivals.filter((a) => a.arr && current(a) && (!listLines || listLines.has(a.ln))).sort((a, b) => a.t - b.t);

  // Group into rows by line + short destination.
  const groups = new Map();
  for (const a of live) {
    const key = `${a.ln}:${a.dest}`;
    if (!groups.has(key)) groups.set(key, { key, ln: a.ln, dest: a.dest, full: a.full || a.dest, known: a.known, dir: a.dir, items: [] });
    groups.get(key).items.push(a);
  }

  // Order: the board's configured list (which is also the filter), with
  // destinations CTA doesn't normally use appended; or, with no list, line
  // order, then direction, then name.
  let ordered;
  const want = cfg.rows || [];
  if (want.length) {
    const listed = want.map((k) => groups.get(k)).filter(Boolean);
    const extra = [...groups.values()].filter((g) => !want.includes(g.key) && !g.known);
    ordered = [...listed, ...extra];
  } else {
    ordered = [...groups.values()].sort((a, b) =>
      LINE_ORDER.indexOf(a.ln) - LINE_ORDER.indexOf(b.ln) || a.dir - b.dir || a.dest.localeCompare(b.dest));
  }
  const shownKeys = new Set(ordered.map((g) => g.key));
  if (cfg.cols === 128) {
    const shownWide = live.filter((a) => shownKeys.has(`${a.ln}:${a.dest}`));
    // With buses (their rows, laid out for the right half): trains | buses.
    if (busRows && busRows.length) return { ...formatWideBus(ordered, cfg, now, alerts, prevView, busRows), ticker: tickerOf(shownWide, alerts, true) };
    return { ...formatWide(ordered, shownWide, cfg, now, alerts, alertWords, prevView, WIDE_VIEW_HOLD, ending), ticker: tickerOf(shownWide, alerts, true) };
  }
  const bars = cfg.autoFit === false
    ? { showHeader: cfg.showHeader, showWeather: cfg.showWeather, hidden: [] }
    : fitBars(ordered.length, cfg.showHeader, cfg.showWeather, cfg.busyView !== 'chrono');
  const max = maxRows(bars.showHeader, bars.showWeather);
  // More destinations than rows: the soonest ones as rows (soonest()), or
  // with cfg.busyView 'chrono' the old one-train-per-row list (no board is
  // set to it; the parity scenarios keep the renderers' chrono view checked).
  const legacy = cfg.busyView === 'chrono';
  const pick = legacy ? { groups: ordered.slice(0, max), soon: null } : soonest(ordered, max, prevView && prevView.soon);
  const viewState = legacy ? chooseView(ordered.length, max, prevView, now) : { view: 'dest', fitSince: null, ...(pick.soon ? { soon: pick.soon } : {}) };
  const shown = live.filter((a) => shownKeys.has(`${a.ln}:${a.dest}`));

  const chronoLabelPx = RIGHT_X - LABEL_GAP - CHRONO_TIME_PX - CHRONO_LABEL_X + 1;
  const chronoAlertPx = RIGHT_X - ALERT_TIME_GAP - CHRONO_TIME_PX - CHRONO_LABEL_X + 1;
  // A destination row: the name, up to MAX_TIMES times.
  const row64 = (g) => {
    const alerted = alerts.has(g.ln);
    const name = g.dest.toUpperCase();
    // Room from the label's x to where the name (and an alerted line's
    // circle) must end, beside the widest the first k times can get: the
    // first `DUE`, the rest two digits. So a row's count follows its name
    // and never changes as the times count down.
    const timesW = (k) => Math.max(widestTimesWidth(k), worstTimesWidth(g.items.slice(0, k).map((a) => a.t), now));
    const room = (k) => RIGHT_X - (alerted ? ALERT_TIME_GAP : LABEL_GAP) - timesW(k) - LABEL_X + 1;
    // The name stays whole and the third time drops instead (design spec §5,
    // Rows; an alerted line's circle counts with the name). Only the third:
    // a name still too long beside two is cut (fit, alertLabel).
    const nameW = measure('small', fit('small', name, Infinity)) + (alerted ? ALERT_ICON_GAP + ALERT_ICON_PX : 0);
    let k = Math.min(MAX_TIMES, g.items.length);
    if (k > MIN_TIMES && nameW > room(k)) k = MIN_TIMES;
    const items = g.items.slice(0, k);
    const row = {
      ln: g.ln,
      lbl: fit('small', name, RIGHT_X - LABEL_GAP - timesW(k) - LABEL_X + 1),  // without the circle (the row's key; `al` is what an alerted row draws)
      t: items.map((a) => a.t),
      s: items.map((a) => a.s),
      a: alerted ? 1 : 0,
    };
    if (alerted) row.al = alertLabel(name, room(k));
    return row;
  };
  // Nothing departing, trains ending their runs here (an end of the line,
  // Howard late at night): those, as rows under an ARRIVING FROM label that
  // takes the first row's place (`arr`, Dec 19, 2026; it was the no-trains
  // screen). `rows` stays empty, so builds from before still show that. The
  // bars stay as set (not hidden to fit: that took the weather strip off
  // the older builds' no-trains screen too), so one fewer row fits.
  if (!ordered.length && ending.length) {
    const n = maxRows(bars.showHeader, bars.showWeather) - 1;
    return { view: 'dest', viewState: { view: 'dest', fitSince: null }, rows: [], arr: endingGroups(ending).slice(0, n).map(row64), ticker: tickerOf([], alerts, false, tickerM), bars };
  }
  const rows = viewState.view === 'chrono' ? shown.slice(0, max + CHRONO_EXTRA).map((a) => {
    const alerted = alerts.has(a.ln);
    return {
      ln: a.ln,
      lbl: fit('small', a.dest.toUpperCase(), chronoLabelPx),
      t: [a.t],
      s: [a.s],
      a: alerted ? 1 : 0,
      ...(alerted ? { al: alertLabel(a.dest.toUpperCase(), chronoAlertPx) } : {}),
      rn: a.rn != null ? String(a.rn) : undefined,
    };
  }) : pick.groups.map(row64);

  return { view: viewState.view, viewState, rows, ticker: tickerOf(shown, alerts, false, tickerM), bars };
}

// Ticker: the next individual arrivals among the shown destinations. A
// wide board shows the full names; a 64 board the short names beside a
// lowercase m (`m`), or cut to the room beside `min` on firmware from before.
function tickerOf(shown, alerts, wide = false, m = false) {
  return shown.slice(0, TICKER_COUNT).map((a) => ({
    ln: a.ln,
    d: wide
      ? fit('5x7', ligatures(a.full || a.dest), WIDE_TICKER_DEST_PX - (alerts.has(a.ln) ? WIDE_TICKER_ALERT_GAP + ALERT_ICON_PX : 0))
      : fit('5x7', ligatures(a.dest), m ? TICKER_M_DEST_PX : TICKER_DEST_PX),
    t: a.t,
    s: a.s,
    a: alerts.has(a.ln) ? 1 : 0,
  }));
}

// ---- wide board (cfg.cols 128: two panels, 128 x 32; wide-spec §3) ----
// The same row anatomy as 64, the right edge at column 127:
//   - destination rows (wideLayout 'rows'): full CTA names (FOREST PARK),
//     up to WIDE_TIMES times, dropping a time rather than cutting the name
//     (a time goes when it would come within LABEL_GAP of it);
//   - halves (wideLayout 'split', the default): inbound | outbound (toward
//     the Loop or away) where every line at the station reaches it; else
//     northbound | southbound or westbound | eastbound where every line
//     runs along that axis (station-dirs.json; the subway stops inside the
//     Loop, Yellow); at an end of the line, departing to | arriving from
//     (trains ending their runs here, by where they came from, or the line
//     where that's two branches). The soonest SPLIT_ROWS destinations a
//     half, 64-style rows (short names, 3 times) in columns 0-61 and
//     66-127, the labels on top; no station line;
//   - otherwise, and for the rows layout: full-width rows while they fit,
//     then two columns (`cols2`) of 64-style rows under the header, then
//     the chronological list, labels full width.
// Rows of the halves and columns carry `h` (0 left, 1 right).
const WIDE_RIGHT = 127;
const WIDE_TIMES = 5;
const HALVES = [[0, 61], [66, 127]];
const SPLIT_ROWS = 3;
// The halves' labels per axis: north and west on the left, as on a map;
// inbound (toward the Loop) and departing to on the left.
const SPLIT_LABELS = { ns: ['NORTHBOUND', 'SOUTHBOUND'], ew: ['WESTBOUND', 'EASTBOUND'], io: ['INBOUND', 'OUTBOUND'], end: ['DEPARTING TO', 'ARRIVING FROM'], bus: ['TRAINS', 'BUSES'] };
const STATION_DIRS = require('./station-dirs.json');
const LINE_NAMES = { RD: 'Red', BL: 'Blue', BR: 'Brown', GR: 'Green', OR: 'Orange', PR: 'Purple', PK: 'Pink', YL: 'Yellow' };
const AXIS = { N: 'ns', S: 'ns', E: 'ew', W: 'ew' };
const LEFT = { N: true, W: true, S: false, E: false };

// Lines at the station (station-dirs.json) and whether any ends here: its
// track ends here (`ends`), or its trDr 1 end is here (O'Hare's track runs
// on past the platform). Short-turn destinations (Jefferson Park,
// UIC-Halsted) aren't: trains go both ways.
const dirLines = (dirs) => Object.keys(dirs).filter((k) => k !== 'ends' && k !== 'in');
const endsFor = (mapid, ln) => ((STATION_DIRS[mapid] || {}).ends || []).includes(ln) || DEST_MAPID[(LINE_DESTS[ln] || [])[0]] === mapid;
const terminalHere = (mapid) => !!STATION_DIRS[mapid] && dirLines(STATION_DIRS[mapid]).some((ln) => endsFor(mapid, ln));

// Trains ending their runs here (normalize's `arr`), one group a line and
// where they came from (or the line's name, where that's two branches), in
// the order of their first train (soonest first).
function endingGroups(ending) {
  const from = new Map();
  for (const a of ending) {
    const key = `${a.ln}:${a.dest || ''}`;
    const name = a.dest || LINE_NAMES[a.ln];
    if (!from.has(key)) from.set(key, { key, ln: a.ln, dest: name, full: a.full || name, items: [] });
    from.get(key).items.push(a);
  }
  return [...from.values()];
}

// The split's axis at the station (Dec 19, 2026: inbound | outbound first,
// the way Chicago talks about the 'L'): 'io' where every line there reaches
// the Loop (station-dirs.json `in`, the trDr toward it), except at the
// subway stops inside the Loop (DOWNTOWN), where every train is already
// downtown; else 'ns' or 'ew' where every line runs along that axis there
// (Yellow at Oakton, the subway stops); null on the Loop's elevated, at an
// end of the line (see terminalHere), or for a line the table lacks there.
// Before Dec 19 the compass came first and 'io' only where it gave none.
// Red: Lake, Monroe, Jackson; Blue: Clark/Lake, Washington, Monroe, Jackson,
// LaSalle. (Clark/Lake splits only with Blue alone: late at night, or a board
// set to Blue; its other lines are on the Loop's elevated.)
const DOWNTOWN = new Set(['41660', '41090', '40560', '40380', '40370', '40790', '40070', '41340']);
function splitAxis(mapid, lines) {
  const dirs = STATION_DIRS[mapid];
  if (!dirs || !lines || !lines.length) return null;
  if (lines.some((ln) => !dirs[ln] || dirs[ln] === 'loop' || endsFor(mapid, ln))) return null;
  const inb = dirs.in || {};
  if (!DOWNTOWN.has(mapid) && lines.every((ln) => inb[ln] === 1 || inb[ln] === 5)) return 'io';
  const axes = new Set(lines.map((ln) => AXIS[dirs[ln]] || null));
  return axes.size === 1 && !axes.has(null) ? [...axes][0] : null;
}
const splitTrue = (mapid, lines) => !!splitAxis(mapid, lines);

// A destination's half on that axis: trDr 1 trains head where the table
// says, 5 the opposite way; north, west and inbound on the left (h 0).
// Null for any other trDr.
function halfOf(mapid, g, axis) {
  if (g.dir !== 1 && g.dir !== 5) return null;
  const dirs = STATION_DIRS[mapid] || {};
  if (axis === 'io') {
    const inb = (dirs.in || {})[g.ln];
    return inb === 1 || inb === 5 ? (g.dir === inb ? 0 : 1) : null;
  }
  const d = dirs[g.ln];
  if (!(d in LEFT)) return null;
  return LEFT[d] === (g.dir === 1) ? 0 : 1;
}

// One 64-style row in column range [x0, right]: short name, up to 3 times.
// The name stays whole and times drop (to one) when they'd come within
// LABEL_GAP of it, as in a full-width row (a half is 2 px narrower than the
// 64 board).
function halfRow(g, h, now, alerted) {
  const [x0, right] = HALVES[h];
  const name = g.dest.toUpperCase();
  // The 64 row's rule in a half's columns (format; wide-spec §3): the name
  // (and an alerted line's circle, after it) is fitted against the widest
  // its times can get, so the count follows the name and holds as they count
  // down; only the third time is given up, and a name still too long beside
  // two is cut.
  const nameW = measure('small', fit('small', name, Infinity)) + (alerted ? ALERT_ICON_GAP + ALERT_ICON_PX : 0);
  const room = (k) => {
    const t = g.items.slice(0, k).map((a) => a.t);
    return right - (alerted ? ALERT_TIME_GAP : LABEL_GAP) - Math.max(widestTimesWidth(k), worstTimesWidth(t, now)) - (x0 + LABEL_X) + 1;
  };
  let k = Math.min(MAX_TIMES, g.items.length);
  if (k > MIN_TIMES && nameW > room(k)) k = MIN_TIMES;
  const items = g.items.slice(0, k);
  const t = items.map((a) => a.t);
  const row = { ln: g.ln, lbl: fit('small', name, room(k)), t, s: items.map((a) => a.s), a: alerted ? 1 : 0, h };
  if (alerted) row.al = alertLabel(name, room(k));
  return row;
}

// A full-width row: the full name, as many of WIDE_TIMES times as leave it whole.
// words: an alerted line's major alert's Impact; the row shows the board's
// own words for it (alertWordChoices: MAJOR DELAYS, else DELAYS; none but
// for delays), sent as `aw` after the circle (ALERT_WORDS_GAP px). Dec 19,
// 2026: a row with words shows three times at most (the words take the
// fourth and fifth), the words end WORDS_TIME_GAP px clear of the times,
// and where none fits, no words and the times the name alone allows
// (before, CTA's own words, a row gave up times for words it then didn't
// show, and words ran 2 px from the first time).
const ALERT_WORDS_GAP = 3;
const WORDS_TIME_GAP = 4;  // blank px between the words and the times
// The board spaces times 3 px apart when the name and circle leave room
// (draw.js TIME_GAP; layoutCells doesn't count the words), so the words are
// fitted against times that wide (review: at the 2 px the rows are fitted
// with, MAJOR DELAYS ended 2 px from DUE beside ROOSEVELT).
const BOARD_TIME_GAP = 3;
const WORDS_TIMES = 3;
function wideRow(g, now, alerted, words = null) {
  const name = g.full.toUpperCase();
  const nameW = alerted ? measure('small', fit('small', name, Infinity)) + ALERT_ICON_GAP + ALERT_ICON_PX : measure('small', fit('small', name, Infinity));
  const gap = alerted ? ALERT_TIME_GAP : LABEL_GAP;
  const room = (k) => {
    const t = g.items.slice(0, k).map((a) => a.t);
    const timesPx = alerted ? Math.max(widestTimesWidth(k), worstTimesWidth(t, now)) : worstTimesWidth(t, now);
    return WIDE_RIGHT - gap - timesPx - LABEL_X + 1;
  };
  let k = Math.min(WIDE_TIMES, g.items.length);
  while (k > 1 && nameW > room(k)) k--;
  // The first of the board's words that fits beside three times (or fewer,
  // where the name allows fewer).
  let aw = null;
  if (alerted && words) {
    const kw = Math.min(k, WORDS_TIMES);
    const t = g.items.slice(0, kw).map((a) => a.t);
    const timesPx = Math.max(widestTimesWidth(kw, BOARD_TIME_GAP), worstTimesWidth(t, now, 60, BOARD_TIME_GAP));
    const fits = (w) => w && nameW + ALERT_WORDS_GAP + measure('small', w) + WORDS_TIME_GAP <= WIDE_RIGHT - timesPx - LABEL_X + 1;
    aw = alertWordChoices(words).find(fits) || null;
    if (aw) k = kw;
  }
  const items = g.items.slice(0, k);
  const row = { ln: g.ln, lbl: fit('small', name, room(k)), t: items.map((a) => a.t), s: items.map((a) => a.s), a: alerted ? 1 : 0 };
  if (alerted) {
    row.al = alertLabel(name, room(k));
    if (aw && row.al === fit('small', name, Infinity)) row.aw = aw;
  }
  return row;
}

function formatWide(ordered, shown, cfg, now, alerts, alertWords = new Map(), prevView = null, hold = WIDE_VIEW_HOLD, ending = []) {
  // Each layout, sparsest first; null where it doesn't fit (or apply).
  const builders = wideBuilders(ordered, shown, cfg, now, alerts, alertWords, ending, prevView && prevView.soon);
  // Built lazily: the first that fits (the last always does).
  let pick = null;
  for (const b of builders) if ((pick = b())) break;
  // A layout's name for the hold (`kind`: the soonest rows are sent as
  // `cols2`), and what the next update needs from this one.
  const state = (r, fitSince) => ({ view: r.kind || r.view, fitSince, ...(r.soon ? { soon: r.soon } : {}) });
  const out = ({ kind, soon, ...r }, fitSince) => ({ ...r, viewState: state({ kind, soon, view: r.view }, fitSince) });
  // Back to a sparser layout only once it has fit for `hold` s: until then
  // the last one, while it still applies (else the sparser one at once).
  const rank = (v) => WIDE_RANK[v] || 0;
  if (prevView && rank(prevView.view) > rank(pick.kind || pick.view)) {
    const fitSince = prevView.fitSince != null ? prevView.fitSince : now;
    const want = prevView.view === 'soonest' ? WIDE_VIEWS.indexOf('chrono') : WIDE_VIEWS.indexOf(prevView.view);
    const held = now - fitSince < hold && want >= 0 && builders[want]();
    if (held) return out(held, fitSince);
  }
  return out(pick, null);
}

// A wide board with buses (design spec §5, "Buses"): trains in the left
// half, the buses in the right. Up to SPLIT_ROWS destinations: the split,
// labelled TRAINS | BUSES over the station line (an empty left half says NO
// TRAINS). More, or with the rows layout: two columns under the header, the
// trains the soonest destinations that fit (soonest()). Back to the split
// only once it has fit for `hold` s.
function formatWideBus(ordered, cfg, now, alerts, prevView, busRows, hold = WIDE_VIEW_HOLD) {
  const cols = () => {
    const bars = fitBars(Math.max(ordered.length, busRows.length), cfg.showHeader, cfg.showWeather);
    const pick = soonest(ordered, maxRows(bars.showHeader, bars.showWeather), prevView && prevView.soon);
    return { view: 'cols2', kind: 'buscols', soon: pick.soon, rows: [...pick.groups.map((g) => halfRow(g, 0, now, alerts.has(g.ln))), ...busRows], bars };
  };
  const split = () => ({
    view: 'split', kind: 'bussplit', soon: null, halves: SPLIT_LABELS.bus,
    rows: [...ordered.map((g) => halfRow(g, 0, now, alerts.has(g.ln))), ...busRows],
    bars: { showHeader: false, showWeather: !!cfg.showWeather, hidden: cfg.showHeader ? ['header'] : [] },
  });
  const fits = cfg.wideLayout !== 'rows' && ordered.length <= SPLIT_ROWS && busRows.length <= SPLIT_ROWS;
  const out = ({ kind, soon, ...r }, fitSince) => ({ ...r, viewState: { view: kind, fitSince, ...(soon ? { soon } : {}) } });
  if (!fits) return out(cols(), null);
  if (prevView && prevView.view === 'buscols') {
    const fitSince = prevView.fitSince != null ? prevView.fitSince : now;
    if (now - fitSince < hold) return out(cols(), fitSince);
  }
  return out(split(), null);
}

// formatWide's layouts, sparsest first: the split, destination rows, two
// columns, then two columns of the soonest destinations (always fits; with
// cfg.busyView 'chrono', the old chronological list). Every row of a layout
// is full width or every row is in a half: no layout mixes them (Dec 19,
// 2026: one row per line, a line's two destinations side by side and the
// rest full width, was dropped).
function wideBuilders(ordered, shown, cfg, now, alerts, alertWords, ending = [], prevSoon = null) {
  const lines = [...new Set(ordered.map((g) => g.ln))];
  const mapid = cfg.station && cfg.station.mapid;
  const split = () => {
    if (cfg.wideLayout === 'rows') return null;
    // No station line (Dec 19, 2026: the labels on top are the screen's
    // header); the weather strip when it's on (since then too: it had no
    // room beside the station line).
    const hidden = cfg.showHeader ? ['header'] : [];
    // A half with more destinations than SPLIT_ROWS shows its soonest
    // (soonest(), held as on the 64 board), so the split keeps reading by
    // direction (Dec 19, 2026; it fell to two columns).
    const prevHalves = prevSoon && prevSoon.halves;
    const out = (labels, halves) => {
      const picks = halves.map((x, h) => soonest(x, SPLIT_ROWS, prevHalves && prevHalves[h]));
      return {
        view: 'split', halves: labels,
        rows: picks.flatMap((pick, h) => pick.groups.map((g) => halfRow(g, h, now, alerts.has(g.ln)))),
        bars: { showHeader: false, showWeather: !!cfg.showWeather, hidden },
        soon: picks.some((pick) => pick.soon) ? { halves: picks.map((pick) => pick.soon) } : null,
      };
    };
    // An end of the line: departing to | arriving from, the trains ending their
    // runs here grouped by where they came from (or the line), soonest
    // first. Shown whenever either half has trains (Dec 19, 2026: it needed
    // a departure, so Howard late at night, with only trains arriving
    // listed, showed NO TRAINS); else the no-trains screen.
    if (terminalHere(mapid)) {
      if (!ordered.length && !ending.length) return null;
      return out(SPLIT_LABELS.end, [ordered, endingGroups(ending).slice(0, SPLIT_ROWS)]);
    }
    // Northbound | southbound, westbound | eastbound, or inbound | outbound.
    const axis = splitAxis(mapid, lines);
    if (!axis || !ordered.every((g) => halfOf(mapid, g, axis) != null)) return null;
    const halves = [[], []];
    for (const g of ordered) halves[halfOf(mapid, g, axis)].push(g);
    return out(SPLIT_LABELS[axis], halves);
  };
  // Full-width destination rows while they fit (the rows layout, and where
  // the split isn't true).
  const dest = () => {
    // Nothing departing, trains ending their runs here (an end of the line
    // on the rows layout): those, under ARRIVING FROM (`arr`, as on the 64),
    // with the bars as set.
    if (!ordered.length && ending.length) {
      const bars = fitBars(0, cfg.showHeader, cfg.showWeather);
      const n = maxRows(bars.showHeader, bars.showWeather) - 1;
      return { view: 'dest', rows: [], arr: endingGroups(ending).slice(0, n).map((g) => wideRow(g, now, alerts.has(g.ln))), bars };
    }
    const bars = fitBars(ordered.length, cfg.showHeader, cfg.showWeather);
    if (ordered.length > maxRows(bars.showHeader, bars.showWeather)) return null;
    return { view: 'dest', rows: ordered.map((g) => wideRow(g, now, alerts.has(g.ln), alertWords.get(g.ln))), bars };
  };
  const cols2 = () => {
    // Two columns under the header.
    const perCol = Math.ceil(ordered.length / 2);
    const bars2 = fitBars(perCol, cfg.showHeader, cfg.showWeather);
    if (perCol > maxRows(bars2.showHeader, bars2.showWeather)) return null;
    return {
      view: 'cols2',
      rows: ordered.map((g, i) => halfRow(g, i < perCol ? 0 : 1, now, alerts.has(g.ln))),
      bars: bars2,
    };
  };
  const chrono = () => {
    const bars = fitBars(ordered.length, cfg.showHeader, cfg.showWeather);
    const max = maxRows(bars.showHeader, bars.showWeather);
    const labelPx = WIDE_RIGHT - LABEL_GAP - CHRONO_TIME_PX - CHRONO_LABEL_X + 1;
    const alertPx = WIDE_RIGHT - ALERT_TIME_GAP - CHRONO_TIME_PX - CHRONO_LABEL_X + 1;
    const rows = shown.slice(0, max + CHRONO_EXTRA).map((a) => {
      const alerted = alerts.has(a.ln), name = (a.full || a.dest).toUpperCase();
      return {
        ln: a.ln, lbl: fit('small', name, labelPx), t: [a.t], s: [a.s], a: alerted ? 1 : 0,
        ...(alerted ? { al: alertLabel(name, alertPx) } : {}),
        rn: a.rn != null ? String(a.rn) : undefined,
      };
    });
    return { view: 'chrono', rows, bars };
  };
  // More destinations than two columns hold: the soonest ones (soonest()),
  // drawn as cols2. Bars as the chronological list had them.
  const soonest2 = () => {
    const bars = fitBars(ordered.length, cfg.showHeader, cfg.showWeather);
    const pick = soonest(ordered, 2 * maxRows(bars.showHeader, bars.showWeather), prevSoon);
    const perCol = Math.ceil(pick.groups.length / 2);
    return {
      view: 'cols2', kind: 'soonest', soon: pick.soon,
      rows: pick.groups.map((g, i) => halfRow(g, i < perCol ? 0 : 1, now, alerts.has(g.ln))),
      bars,
    };
  };
  return [split, dest, cols2, cfg.busyView === 'chrono' ? chrono : soonest2];
}

module.exports = { soonest, SWAP_MARGIN, halfRow, normalize, latchDue, splitTrue, splitAxis, HALVES, SPLIT_LABELS, WIDE_TIMES, WIDE_TICKER_DEST_PX, WIDE_TICKER_ALERT_GAP, DUE_LATCH_MAX, SLIP_S, format, maxRows, fitBars, chooseView, timeText, worstTimesWidth, widestTimesWidth, alertLabel, TICKER_DEST_PX, TICKER_M_DEST_PX, CHRONO_EXTRA, CHRONO_HOLD, WIDE_VIEW_HOLD };
