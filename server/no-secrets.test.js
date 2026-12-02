'use strict';
// No API keys, tokens or private keys in the repo. Every tracked text file is
// checked for the shapes a leaked secret takes here: a key in a URL (a
// recorded fixture), a key as the fallback of an environment variable (how
// the CTA key leaked, in the old api/ files), a long literal assigned to a
// *_KEY / *_TOKEN / *_SECRET name, a private key block, a committed .env.
// Keys live only in Fly secrets (and a local .env, which git ignores).
//
// A finding names the file, line and rule, never the value. A false alarm:
// change the line (a placeholder like your_key_here passes) rather than
// loosening a rule.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
// Placeholders (the word anywhere: dry-run-placeholder-token), and template
// interpolations (`${...}`: a variable, not a value).
const PLACEHOLDER = /^\$\{|^test|your|example|placeholder|dummy|fake|changeme|xxx/i;

// A value: 16+ characters of a key, token or base64 (with its `=` padding).
const V = '[A-Za-z0-9_\\-+/.=]';
const NAME = '[A-Za-z0-9_]*(?:KEY|Key|key|TOKEN|Token|token|SECRET|Secret|secret|PASSWORD|Password|password)';
const RULES = [
  { name: 'a key in a URL', re: /[?&](?:key|api_key|apikey|token)=([A-Za-z0-9_-]{16,})/gi },
  { name: 'a secret as an environment variable\'s fallback', re: /process\.env(?:\.|\[\s*['"])[A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASS(?:WORD)?)[A-Z0-9_]*(?:['"]\s*\])?\s*(?:\|\||\?\?)\s*(['"`])([^'"`]+)\1/g, value: 2 },
  // NAME = "value", NAME: 'value', "name": "value" (JS, JSON, YAML).
  { name: 'a long literal assigned to a key, token or secret', re: new RegExp(`\\b${NAME}\\b['"]?\\s*[:=]\\s*(['"\`])(${V}{20,})\\1`, 'g'), value: 2 },
  // NAME=value unquoted: a .env line, `export NAME=...`, `fly secrets set NAME=...`.
  { name: 'a key, token or secret set unquoted', re: new RegExp(`\\b[A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD)=(${V}{16,})`, 'g') },
  { name: 'a board token header', re: /X-(?:Board|Deploy)-Token:\s*([A-Za-z0-9_\-+/=]{16,})/gi },
  { name: 'a private key', re: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/g, value: null },
];

// Every match in `text`, as { rule, line }; placeholders pass.
function findSecrets(text) {
  const out = [];
  for (const { name, re, value = 1 } of RULES) {
    for (const m of text.matchAll(re)) {
      if (value != null && PLACEHOLDER.test(m[value])) continue;
      out.push({ rule: name, line: text.slice(0, m.index).split('\n').length });
    }
  }
  return out;
}

const git = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
const tracked = git.status === 0 ? git.stdout.split('\0').filter(Boolean) : null;

test('the scanner catches the shapes a leaked key takes, and lets placeholders through', () => {
  const k = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6'; // made up
  assert.equal(findSecrets('const CTA_KEY = process.env.CTA_API_KEY || \'' + k + '\';').length, 1);
  assert.equal(findSecrets('GET /api/1.0/ttarrivals.aspx?mapid=40100&key=' + k + '&outputType=JSON').length, 1);
  assert.equal(findSecrets('const BUS_TOKEN = "' + k + '";').length, 1);
  assert.equal(findSecrets('-----BEGIN EC ' + 'PRIVATE KEY-----').length, 1); // split, or this file would match
  assert.equal(findSecrets('const k = process.env.BOARD_TOKEN || \'\';').length, 0);
  assert.equal(findSecrets('`${CTA_BASE}?key=${CTA_KEY}&mapid=${mapid}`').length, 0);
  assert.equal(findSecrets('CTA_KEY=your_cta_api_key_here').length, 0);
  assert.equal(findSecrets('fly secrets set CTA_KEY=<your_key>').length, 0);
  // Unquoted (.env lines, shells), other spellings, JSON, base64, headers.
  assert.equal(findSecrets('CTA_KEY=' + k).length, 1);
  assert.equal(findSecrets('export CTA_KEY=' + k).length, 1);
  assert.equal(findSecrets('fly secrets set BOARD_TOKEN=' + k).length, 1);
  assert.equal(findSecrets('const ctaKey = "' + k + '";').length, 1);
  assert.equal(findSecrets('{"token": "' + k + '"}').length, 1);
  assert.equal(findSecrets('process.env[\'CTA_KEY\'] || \'' + k + '\'').length, 1);
  assert.equal(findSecrets('const SIGNING_SECRET = "' + Buffer.from(k).toString('base64') + '";').length, 1);
  assert.equal(findSecrets('curl -H "X-Board-Token: ' + k + '"').length, 1);
  assert.equal(findSecrets('BOARD_TOKEN=').length, 0);
  assert.equal(findSecrets('CTA_KEY=your_cta_train_tracker_key_here').length, 0);
  assert.equal(findSecrets('-H "X-Board-Token: $BOARD_TOKEN"').length, 0);
});

test('no secrets in the repo', { skip: !tracked && 'not a git checkout' }, () => {
  const found = [];
  for (const f of tracked) {
    const base = path.basename(f);
    if (base === '.env' || (base.startsWith('.env.') && base !== '.env.example')) {
      found.push(`${f}: an env file (keep it local; .gitignore has .env)`);
      continue;
    }
    let buf;
    try {
      if (fs.statSync(path.join(ROOT, f)).size > 4 * 1024 * 1024) continue;
      buf = fs.readFileSync(path.join(ROOT, f));
    } catch (_) { continue; } // deleted in the working tree
    if (buf.includes(0)) continue; // binary
    for (const { rule, line } of findSecrets(buf.toString('utf8'))) found.push(`${f}:${line}: ${rule}`);
  }
  assert.deepEqual(found, [], `Possible secrets (rotate any real one; git history keeps it):\n${found.join('\n')}`);
});

module.exports = { findSecrets };
