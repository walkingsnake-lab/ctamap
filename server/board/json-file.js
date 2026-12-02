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
// Only a file that won't parse (or has the wrong shape) counts as damaged;
// any other read error (EACCES, EIO, ...) is thrown: moving a good file
// aside for it would drop its newest entries.
function readJsonFile(file, { valid = () => true, log = console, label = path.basename(file), mode } = {}) {
  const bak = `${file}.bak`;
  const parse = (f) => {
    const v = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!valid(v)) throw Object.assign(new Error('unexpected contents'), { damaged: true });
    return v;
  };
  try {
    return parse(file);
  } catch (e) {
    if (e.code === 'ENOENT') {
      // None, or a crash between moving a damaged one aside and restoring
      // the .bak: then the .bak is still there.
      if (!fs.existsSync(bak)) return null;
      log.error(`[board] ${label} missing beside its ${path.basename(bak)}`);
    } else if (e instanceof SyntaxError || e.damaged) {
      // A name no earlier damaged copy has (two in one millisecond would
      // otherwise share it, and the second rename would replace the first).
      let aside = `${file}.corrupt-${Date.now()}`;
      for (let n = 1; fs.existsSync(aside); n++) aside = `${file}.corrupt-${Date.now()}-${n}`;
      try { fs.renameSync(file, aside); } catch (_) { /* nothing to move */ }
      log.error(`[board] ${label} unreadable (${e.message}); moved to ${aside}`);
    } else {
      throw e;
    }
  }
  try {
    const v = parse(bak);
    writeJsonFile(file, v, { mode });
    log.error(`[board] ${label}: restored the previous version from ${path.basename(bak)}`);
    return v;
  } catch (e) {
    if (!(e instanceof SyntaxError) && !e.damaged && e.code !== 'ENOENT') throw e;
    log.error(`[board] ${label}: no usable ${path.basename(bak)} (${e.code || e.message}); starting empty`);
    return null;
  }
}

module.exports = { readJsonFile, writeJsonFile };
