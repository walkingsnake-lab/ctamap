// CTA line colors keyed by GeoJSON legend code
const LINE_COLORS = {
  RD:  '#C60C30',
  BL:  '#00A1DE',
  BR:  '#895129',
  GR:  '#009B3A',
  OR:  '#F14624',
  PK:  '#E27EA6',
  PR:  '#7C3AED',
  YL:  '#F9E300',
  ML:  '#888888'   // Shared / Loop segments
};

// Human-readable line names
const LEGEND_TO_LINE_NAME = {
  RD: 'Red', BL: 'Blue', BR: 'Brown', GR: 'Green',
  OR: 'Orange', PK: 'Pink', PR: 'Purple', YL: 'Yellow'
};

// Data source for line geometry (no auth required)
const GEOJSON_URL = '/api/geojson';

// How often a tracked train's ETAs are refetched (ms)
const REFRESH_INTERVAL = 30000;

// Visual constants
const LINE_WIDTH = 1.5;
const TRAIN_RADIUS = 3;
const TRAIN_GLOW_RADIUS = 4;
const TERMINUS_HOLD_MS = 90000; // Hold train at terminus before fade-out (90s)
const TERMINAL_PROXIMITY_THRESHOLD = 0.05; // degrees (~5.5km) — max distance to terminal to trigger retirement
const TERMINAL_APPROACH_DURATION = 5000;  // ms to slide retiring train to terminal / spawn new trains
const MAP_PADDING = 0.05; // 5% padding around the map

// Real-time animation constants
const CORRECTION_SPEED_KM_PER_MS = 0.00007; // visual speed for position corrections (~70 m/s); longer moves animate longer
const CORRECTION_MIN_DURATION    = 1500;    // ms — floor so even tiny jitter gets a smooth correction
const CORRECTION_MAX_DURATION    = 10000;   // ms — cap so animation finishes well before the next 30s refresh
const CORRECTION_SNAP_THRESHOLD = 0.045;     // degrees (~3.9km) — beyond this, snap instead of slide
const SEGMENT_CONNECT_THRESHOLD = 0.001;     // degrees — max gap to consider segments connected

// Destination + line combos that use inverted badge (white bg, colored text)
// Matches real CTA signage for certain short-turn / branch terminuses
const INVERTED_BADGE_DESTS = {
  BL: ['UIC-Halsted'],
  GR: ['Cottage Grove'],
};

function isInvertedBadge(legend, destNm) {
  const dests = INVERTED_BADGE_DESTS[legend];
  if (!dests || !destNm) return false;
  const upper = destNm.toUpperCase();
  return dests.some(d => upper.includes(d.toUpperCase()));
}

/**
 * Strips intersection qualifiers from CTA station names.
 * Stations on the Blue/Red subway trunks include the cross-street
 * (e.g. "Washington/Dearborn", "Washington/State", "Chicago/Franklin") but CTA signage
 * and other parts of the API just call them by the street name alone.
 */
const STATION_NAME_OVERRIDES = {
  'Quincy/Wells': 'Quincy',
  'Roosevelt/Wabash': 'Roosevelt',
  'Harold Washington Library-State/Van Buren': 'Library',
  'Harold Washington Library': 'Library',
};

function cleanStationName(name) {
  if (!name) return name;
  if (STATION_NAME_OVERRIDES[name]) return STATION_NAME_OVERRIDES[name];
  return name.replace(/\/(Dearborn|Franklin|State|Milwaukee)$/i, '');
}

// Per-station label direction overrides: station name → compass direction
// Valid directions: 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'
const STATION_LABEL_OVERRIDES = {
  // Monroe and Jackson are adjacent N-S subway stations: N/S labels would run
  // both leader lines through the gap between the dots, so both go east.
  'Monroe': 'E',
  'Jackson': 'E',
};

// Map CTA line names (from GeoJSON "lines" property) → legend codes for station disambiguation
const LINE_NAME_TO_LEGEND_STATION = {
  'Red': 'RD', 'Blue': 'BL', 'Brown': 'BR', 'Green': 'GR',
  'Orange': 'OR', 'Pink': 'PK', 'Purple': 'PR', 'Yellow': 'YL'
};

// ---- Direction & track constants ----

// Lines that traverse the downtown Loop (shared ML segments)
const LOOP_LINE_CODES = ['BR', 'OR', 'PK', 'PR', 'GR'];

// Approximate center of the downtown Loop elevated
const LOOP_CENTER = { lon: -87.629, lat: 41.882 };

// Safety iteration limit for advanceOnTrack loop
const ADVANCE_MAX_ITER = 10000;

// ---- UI & zoom constants ----

// Default zoom level when tracking a train
const TRACK_ZOOM_SCALE = 8;

// Zoom level for the Loop view shortcut
const LOOP_ZOOM_SCALE = 4;

// SVG units — trains closer than this are considered overlapping (at reference scale)
const SPREAD_SVG_THRESHOLD = 3;

// Number of direction indicator arrows along track
const ARROW_COUNT = 6;

// SVG-unit multiplier for spread distance between overlapping trains
const BASE_SPREAD = 18;

// Long-press detection: pixel movement threshold and hold duration (ms)
const LP_THRESHOLD = 10;
const LONG_PRESS_MS = 600;

// GeoJSON segment branch suffixes to strip from station display names
const BRANCH_SUFFIXES = [
  'Ravenswood', "O'Hare", 'North Main', 'Lake', 'Congress',
  'Douglas', 'Midway', 'Dan Ryan', 'South Elevated', 'Evanston',
  'Skokie', 'Homan',
];
