'use strict';
// Every glyph and icon in the M4's packed assets (assets.py, read by
// draw.glyph / glyph_row) decodes back to exactly the server's glyph or icon
// at that code. assets.py is frozen with the M4 firmware: the server's fonts
// and icons may grow (the S3 gets them), but what the M4 has must not change
// under it. Parity tests only cover glyphs their scenarios happen to draw.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawnSync } = require('child_process');
const { packFonts } = require('../../server/board/fonts');
const icons = require('../../server/board/icons');

const PY = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(__dirname, '..'))})
from boardlib import assets, draw
fonts = {}
for name, d in assets.FONT_DATA.items():
    out = {}
    for cp in list(range(32, 256)) + list(range(assets.PUA, assets.PUA + 16)):
        o = draw.glyph(name, cp)
        if o < 0:
            continue
        h = d[o + 2]
        out[str(cp)] = [d[o], d[o + 1], h, d[o + 3] - 128, d[o + 4] - 128] + [draw.glyph_row(d, o, r) for r in range(h)]
    fonts[name] = out
icons = {k: ''.join(chr(c) for c in v) for k, v in assets.ICONS.items()}
pal = {chr(k): list(v) for k, v in assets.ICON_PALETTE.items()}
print(json.dumps({'fonts': fonts, 'icons': icons, 'pal': pal}))
`;

// Glyphs redrawn on the server after the freeze; the M4 keeps its old ones
// (5x7 M and m widened to 5px, Dec 6, 2026).
const CHANGED = { '5x7': new Set(['77', '109']) };

test('frozen M4 fonts and icons still match the server data, every glyph', () => {
  const r = spawnSync('python3', ['-c', PY], { encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  const got = JSON.parse(r.stdout);
  const want = packFonts();
  // The server may add fonts the M4 never gets (vcr: the S3's seventies clock).
  for (const name of Object.keys(got.fonts)) assert.ok(want[name], `font ${name}`);
  for (const name of Object.keys(got.fonts)) {
    for (const [cp, g] of Object.entries(got.fonts[name])) {
      if (CHANGED[name] && CHANGED[name].has(cp)) continue;
      assert.deepEqual(g, want[name][cp], `${name} ${cp}`);
    }
  }
  for (const [k, px] of Object.entries(got.icons)) assert.equal(px, icons.ICONS[k] && icons.ICONS[k].join(''), `icon ${k}`);
  const hex = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  for (const [k, v] of Object.entries(got.pal)) assert.deepEqual(v, icons.PALETTE[k] && hex(icons.PALETTE[k]), `palette ${k}`);
});
