/**
 * Loads the GeoJSON once at startup (server.js calls init()) and holds the
 * geometry built from it (lineSegments, neighborMaps, stations, terminals)
 * for processTrains.
 */
'use strict';

const fs   = require('fs');
const path = require('path');
const {
  buildLineSegments,
  buildSegmentNeighborMap,
  buildUniqueStations,
  buildLineTerminals,
} = require('./track-engine');

let lineSegments    = null;
let lineOwnSegments = null;
let lineNeighborMaps = null;
let stations        = null;
let lineTerminals   = null;

function init() {
  const filePath = path.join(__dirname, '..', 'data', 'cta-lines.geojson');
  const raw = fs.readFileSync(filePath, 'utf8');
  const geojson = JSON.parse(raw);

  const result = buildLineSegments(geojson);
  lineSegments    = result.segments;
  lineOwnSegments = result.ownSegments;

  lineNeighborMaps = {};
  for (const [legend, segs] of Object.entries(lineSegments)) {
    lineNeighborMaps[legend] = buildSegmentNeighborMap(segs);
  }

  stations     = buildUniqueStations(geojson);
  lineTerminals = buildLineTerminals(lineOwnSegments, lineSegments);

  console.log(`[geo-state] Loaded: ${geojson.features.length} features, ${stations.length} stations`);
}

module.exports = {
  init,
  get lineSegments()     { return lineSegments; },
  get lineOwnSegments()  { return lineOwnSegments; },
  get lineNeighborMaps() { return lineNeighborMaps; },
  get stations()         { return stations; },
  get lineTerminals()    { return lineTerminals; },
};
