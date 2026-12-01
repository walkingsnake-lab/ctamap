'use strict';
// Small JSON files that can't be rebuilt: board-keys.json (only token
// hashes are stored, so a lost file means reflashing every keyed board) and
// the firmware index.
//
// writeJsonFile: temp file, fsync, rename (atomic), keeping the version it
// replaces as <file>.bak. readJsonFile: a file that won't parse is moved
// aside to <file>.corrupt-<ms> (never overwritten by the next save) and the
// .bak is tried next, then written back as the file.

const fs = require('fs');
const path = require('path');

function fsyncDir(dir) {
  try {
    const fd = fs.openSync(dir, 'r');
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  } catch (_) { /* not supported here (some platforms can't open a directory) */ }
}

function writeJsonFile(file, value, { mode } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w', mode);
  try {
    fs.writeSync(fd, JSON.stringify(value, null, 2) + '\n');
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  try {
    fs.copyFileSync(file, `${file}.bak`);
    if (mode != null) fs.chmodSync(`${file}.bak`, mode);
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  fs.renameSync(tmp, file);
  fsyncDir(path.dirname(file));
}

// The parsed file, or null when there is none (or nothing usable).
// valid(value): whether the contents have the expected shape.
function readJsonFile(file, { valid = () => true, log = console, label = path.basename(file), mode } = {}) {
  const parse = (f) => {
    const v = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!valid(v)) throw new Error('unexpected contents');
    return v;
  };
  try {
    return parse(file);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    const aside = `${file}.corrupt-${Date.now()}`;
    try { fs.renameSync(file, aside); } catch (_) { /* nothing to move */ }
    log.error(`[board] ${label} unreadable (${e.message}); moved to ${aside}`);
  }
  try {
    const v = parse(`${file}.bak`);
    writeJsonFile(file, v, { mode });
    log.error(`[board] ${label}: restored the previous version from ${path.basename(file)}.bak`);
    return v;
  } catch (e) {
    log.error(`[board] ${label}: no usable ${path.basename(file)}.bak (${e.code || e.message}); starting empty`);
    return null;
  }
}

module.exports = { readJsonFile, writeJsonFile };
