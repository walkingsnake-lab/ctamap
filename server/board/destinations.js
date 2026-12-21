'use strict';
// Train Tracker route and destination names -> what the board shows.
// See docs/board/design-spec.md §5 "Destination labels".

// Train Tracker `rt` -> board line code (contract "Line codes").
const RT_TO_LN = { red: 'RD', blue: 'BL', brn: 'BR', g: 'GR', org: 'OR', p: 'PR', pink: 'PK', y: 'YL' };

// Display order for default row ordering.
const LINE_ORDER = ['RD', 'BL', 'BR', 'GR', 'OR', 'PR', 'PK', 'YL'];

// CTA `destNm` -> short name (mixed case; transit renders it uppercase).
const SHORT_DEST = {
  'Forest Park': 'Forest Pk',
  '54th/Cermak': '54/Crmk',
  '95th/Dan Ryan': '95th',
  // Not 63rd alone: both Green Line branches end on 63rd Street (Cottage
  // Grove is at 63rd too), so the branch's other name tells them apart.
  'Ashland/63rd': 'Ashl/63',
  '63rd Street': 'Ashl/63',  // what Train Tracker actually sends for Green Line trains to Ashland/63rd
  'Harlem/Lake': 'Harlem',
  'Dempster-Skokie': 'Skokie',
  'Skokie': 'Skokie',  // what Train Tracker sends for Yellow Line trains to Dempster-Skokie, as CTA's signs read
  'UIC-Halsted': 'UIC',
  'Jefferson Park': 'Jeff Pk',
  'Cottage Grove': 'Cg Grove',
  // Dec 19, 2026: 'Cumberland' was cut to CUMBERLA (a half) or CUMBERLAN
  // (a 64) with no cut mark, which read as a typo. 31 px: two times, as
  // Rosemont (the owner's pick over CMBRLND, which kept three on a 64).
  'Cumberland': 'Cumberld',
};

// CTA `destNm` -> the full name a wide board shows (wide-spec §3), where
// Train Tracker's isn't the station's.
const FULL_DEST = { '63rd Street': 'Ashland/63rd', 'Skokie': 'Dempster-Skokie' };
// A comma and the space after it take about 6 px on the board's small
// font, so a name drops the space (`Loop,Midway`; Dec 19, 2026).
const tidy = (name) => name.replace(/,\s+/g, ',');
const fullDest = (destNm) => tidy(FULL_DEST[String(destNm || '').trim()] || String(destNm || '').trim());

// Destinations CTA normally uses, shown as-is.
const PASS_THROUGH = new Set(['Howard', "O'Hare", 'Kimball', 'Loop', 'Linden', 'Midway', 'Rosemont']);

// CTA `destNm` -> the station (mapid) the train ends at. Train Tracker's
// destination names don't always match station names ("63rd Street" for
// Ashland/63rd), so terminal arrivals are recognized through this map.
const DEST_MAPID = {
  'Howard': '40900',
  '95th/Dan Ryan': '40450',
  "O'Hare": '40890',
  'Forest Park': '40390',
  'UIC-Halsted': '40350',
  'Jefferson Park': '41280',
  'Rosemont': '40820',
  'Cumberland': '40230',
  'Kimball': '41290',
  'Midway': '40930',
  'Harlem/Lake': '40020',
  'Ashland/63rd': '40290',
  '63rd Street': '40290',
  'Cottage Grove': '40720',
  '54th/Cermak': '40580',
  'Linden': '41050',
  'Dempster-Skokie': '40140',
  'Skokie': '40140',
};

// Every destination each line's trains can show (Train Tracker `destNm`), in
// direction order (trDr 1 first). Used for the phone page's destination
// filter, so rush-only service (Purple to the Loop) can be chosen off-peak.
const LINE_DESTS = {
  RD: ['Howard', '95th/Dan Ryan'],
  BL: ["O'Hare", 'Rosemont', 'Jefferson Park', 'Cumberland', 'Forest Park', 'UIC-Halsted'],
  BR: ['Kimball', 'Loop'],
  GR: ['Harlem/Lake', '63rd Street', 'Cottage Grove'],
  OR: ['Loop', 'Midway'],
  PR: ['Linden', 'Howard', 'Loop'],
  PK: ['Loop', '54th/Cermak'],
  YL: ['Dempster-Skokie', 'Howard'],
};

// Each line's ends by direction (trDr 1, 5), for where a train ending its run
// came from: a trDr 1 train arriving at its end started at the trDr 5 one.
// Null where two branches share a direction (Green's south ends).
const LINE_ENDS = {
  RD: { 1: 'Howard', 5: '95th/Dan Ryan' },
  BL: { 1: "O'Hare", 5: 'Forest Park' },
  BR: { 1: 'Kimball', 5: 'Loop' },
  GR: { 1: 'Harlem/Lake', 5: null },
  OR: { 1: 'Loop', 5: 'Midway' },
  PR: { 1: 'Linden', 5: 'Howard' },
  PK: { 1: 'Loop', 5: '54th/Cermak' },
  YL: { 1: 'Dempster-Skokie', 5: 'Howard' },
};
const originOf = (ln, trDr) => ((LINE_ENDS[ln] || {})[Number(trDr) === 1 ? 5 : 1]) || null;

const lineCode = (rt) => RT_TO_LN[String(rt || '').toLowerCase()] || null;

// True when a prediction is for a train that ends at this station.
function endsHere(e) {
  const dest = String(e.destNm || '').trim();
  if (dest === String(e.staNm || '').trim()) return true;
  if (DEST_MAPID[dest] && DEST_MAPID[dest] === String(e.staId)) return true;
  return /terminal arrival/i.test(String(e.stpDe || ''));
}

// Before a trip starts, Train Tracker can name two possible destinations,
// e.g. "Howard (or Loop)" for a Purple train that may run Express. Every such
// train reaches the first one, so it's shown there; at the first one's own
// station, where a train ending there doesn't matter, it's the second.
function resolveDest(destNm, staId) {
  const m = /^(.+?) \(or (.+)\)$/.exec(String(destNm || '').trim());
  if (!m) return destNm;
  return DEST_MAPID[m[1]] && DEST_MAPID[m[1]] === String(staId) ? m[2] : m[1];
}

// Returns { name, known }. Unknown destinations (reroutes, disruptions) keep
// CTA's name; callers fit it to width and log it so it can be added here.
function shortDest(destNm) {
  const d = String(destNm || '').trim();
  if (SHORT_DEST[d]) return { name: SHORT_DEST[d], known: true };
  return { name: tidy(d), known: PASS_THROUGH.has(d) };
}

// Purple trains only run to Howard from Evanston (north of Howard).
const HOWARD_LAT = 42.019063;

// Destination row keys ("RD:Howard") a station can have, in default row
// order, without trains that end at the station. st: a stations.json entry.
function stationDestinations(st) {
  const out = [];
  for (const ln of LINE_ORDER) {
    if (!st.lines.includes(ln)) continue;
    for (const d of LINE_DESTS[ln]) {
      if (DEST_MAPID[d] === st.mapid) continue;
      if (ln === 'PR' && d === 'Howard' && !(st.lat > HOWARD_LAT)) continue;
      const key = `${ln}:${shortDest(d).name}`;
      if (!out.includes(key)) out.push(key);
    }
  }
  return out;
}

module.exports = { LINE_ORDER, DEST_MAPID, LINE_DESTS, HOWARD_LAT, originOf, lineCode, shortDest, fullDest, resolveDest, endsHere, stationDestinations };
