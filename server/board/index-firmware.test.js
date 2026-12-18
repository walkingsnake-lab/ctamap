'use strict';
// The board router: firmware uploads, channels, OTA offers and boot images (contract "Firmware").
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { createFirmware } = require('./firmware');
const {
  quiet, serve, FW_KEY, fwSig, serveFw, signed, fakeBuild, post,
} = require('./test-helpers/board-server');

test('firmware: outside the overnight window a stable board gets no offer; beta still does', async () => {
  const s = await serve({ firmware: createFirmware({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'board-fw-')), log: quiet, publicKey: FW_KEY.publicKey, stableWindow: () => false }) });
  const h = { headers: { 'X-Board-Token': 'tok' } };
  assert.equal((await s.req('/board/secret123/api/firmware?channel=stable', signed(fakeBuild('aaaaaaa')))).status, 200);
  assert.equal((await s.req('/board/secret123/api/firmware?channel=beta', signed(fakeBuild('bbbbbbb')))).status, 200);
  const q = '/board/version?b=home&hu=600&hd=adafruit_matrixportal_s3&hv=1234567';
  assert.ok(!('fw' in (await s.req(q, h)).body));
  // Just started (unplugged overnight, say): offered anyway, before anyone watches.
  assert.equal((await s.req(q.replace('hu=600', 'hu=30'), h)).body.fw.v, 'aaaaaaa');
  // A rollback note outlives the reports without an offer, while that build is still the target.
  await s.req(q.replace('hu=600', 'hu=700') + '&hx=rolledback:aaaaaaa', h);
  await s.req(q.replace('hu=600', 'hu=760'), h);
  assert.equal((await s.req('/board/secret123/api/health')).body.home.ota, 'rolledback:aaaaaaa');
  await s.req('/board/version?b=home&hu=800&hd=adafruit_matrixportal_s3&hv=aaaaaaa', h);
  assert.equal((await s.req('/board/secret123/api/health')).body.home.ota, undefined, 'running it now: gone');
  s.store.update('home', { fw: 'beta' });
  assert.equal((await s.req(q, h)).body.fw.v, 'bbbbbbb');
  s.store.update('home', { fw: 'aaaaaaa' });
  assert.equal((await s.req(q, h)).body.fw.v, 'aaaaaaa', 'pinned: right away');
  await s.close();
});

test('firmware: upload on the control page, offered to an S3 in its version check, downloaded by the board', async () => {
  const s = await serveFw();
  const h = { headers: { 'X-Board-Token': 'tok' } };
  const build = fakeBuild('aaaaaaa');
  let r = await s.req('/board/secret123/api/firmware?channel=stable', signed(build));
  assert.equal(r.status, 200);
  assert.equal(r.body.channels.stable, 'aaaaaaa');
  const sha = r.body.builds[0].sha;
  // A setup build (secrets.h compiled in) is refused.
  r = await s.req('/board/secret123/api/firmware', signed(fakeBuild('bbbbbbb', 'setup')));
  assert.equal(r.status, 400);
  assert.match(r.body.detail, /secrets\.h/);
  // The S3 running another committed build gets the offer; health records its OTA note.
  r = await s.req('/board/version?b=home&hu=60&hd=adafruit_matrixportal_s3&hv=1234567&hx=error:Short', h);
  const { sig, ...rest } = r.body.fw;
  assert.deepEqual(rest, { v: 'aaaaaaa', size: 4096, sha, n: 0 });
  assert.ok(crypto.verify('sha256', build, FW_KEY.publicKey, Buffer.from(sig, 'hex')), 'the offer carries a signature the board can check');
  assert.equal((await s.req('/board/secret123/api/health')).body.home.ota, 'error:Short');
  // Running it, a test build, or no hardware report: no offer.
  for (const q of ['hv=aaaaaaa&hd=adafruit_matrixportal_s3', 'hv=dev&hd=adafruit_matrixportal_s3', 'hv=1234567']) {
    r = await s.req(`/board/version?b=home&hu=61&${q}`, h);
    assert.ok(!('fw' in r.body), q);
  }
  // Off, and "Try again" bumps n.
  s.store.update('home', { fw: 'off' });
  r = await s.req('/board/version?b=home&hu=62&hd=adafruit_matrixportal_s3&hv=1234567', h);
  assert.ok(!('fw' in r.body));
  s.store.update('home', { fw: 'stable', fwRetry: 1 });
  r = await s.req('/board/version?b=home&hu=63&hd=adafruit_matrixportal_s3&hv=1234567', h);
  assert.equal(r.body.fw.n, 1);
  // The download: token, board, and build checked; exact bytes.
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/firmware?b=home&v=aaaaaaa`)).status, 401);
  assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/firmware?b=home&v=fffffff`, h)).status, 404);
  const dl = await fetch(`http://127.0.0.1:${s.port}/board/firmware?b=home&v=aaaaaaa`, h);
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get('content-length'), '4096');
  assert.deepEqual(Buffer.from(await dl.arrayBuffer()), build);
  await s.close();
});

test('firmware: channels move, pinned and channel builds can\'t be deleted', async () => {
  const s = await serveFw();
  await s.req('/board/secret123/api/firmware?channel=beta', signed(fakeBuild('aaaaaaa')));
  await s.req('/board/secret123/api/firmware', signed(fakeBuild('bbbbbbb')));
  let r = await s.req('/board/secret123/api/firmware/channel', { method: 'POST', body: JSON.stringify({ channel: 'stable', v: 'bbbbbbb' }) });
  assert.deepEqual(r.body.channels, { beta: 'aaaaaaa', stable: 'bbbbbbb' });
  r = await s.req('/board/secret123/api/firmware?v=aaaaaaa', { method: 'DELETE' });
  assert.equal(r.status, 400);
  await s.req('/board/secret123/api/firmware/channel', { method: 'POST', body: JSON.stringify({ channel: 'beta', v: null }) });
  s.store.update('home', { fw: 'aaaaaaa' });
  r = await s.req('/board/secret123/api/firmware?v=aaaaaaa', { method: 'DELETE' });
  assert.equal(r.status, 400);
  assert.match(r.body.detail, /pinned/);
  s.store.update('home', { fw: 'stable' });
  r = await s.req('/board/secret123/api/firmware?v=aaaaaaa', { method: 'DELETE' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.builds.map((b) => b.v), ['bbbbbbb']);
  await s.close();
});

test('firmware: CI publishes signed builds to beta with its own token, nothing else', async () => {
  const s = await serveFw({ deployToken: 'deploy123' });
  const build = fakeBuild('ccccccc');
  const post = (headers, body = build) => fetch(`http://127.0.0.1:${s.port}/board/firmware-upload`, { method: 'POST', body, headers });
  assert.equal((await post({ 'X-Deploy-Token': 'nope', 'X-Firmware-Signature': fwSig(build) })).status, 401);
  assert.equal((await post({ 'X-Deploy-Token': 'tok', 'X-Firmware-Signature': fwSig(build) })).status, 401); // the board token isn't it
  assert.equal((await post({ 'X-Deploy-Token': 'deploy123' })).status, 400); // unsigned
  const ok = await post({ 'X-Deploy-Token': 'deploy123', 'X-Firmware-Signature': fwSig(build) });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { beta: 'ccccccc' });
  const st = (await s.req('/board/secret123/api/firmware')).body;
  assert.equal(st.channels.beta, 'ccccccc');
  assert.equal(st.channels.stable, null); // never stable
  // The offer carries the signature for the board to check.
  s.store.update('home', { fw: 'beta' });
  const v = await s.req('/board/version?b=home&hu=1&hd=adafruit_matrixportal_s3&hv=1234567', { headers: { 'X-Board-Token': 'tok' } });
  assert.ok(crypto.verify('sha256', build, FW_KEY.publicKey, Buffer.from(v.body.fw.sig, 'hex')));
  await s.close();
  // Off without a deploy token.
  const off = await serveFw();
  assert.equal((await fetch(`http://127.0.0.1:${off.port}/board/firmware-upload`, { method: 'POST', body: build, headers: { 'X-Deploy-Token': '' } })).status, 404);
  await off.close();
});

test('firmware: boot images (CI or the page) and the setup image, maker only', async () => {
  const S = require('./setup-image');
  // A real-shaped app and the boot image before it (scripts/split-merged.js).
  const seg = (len) => { const x = Buffer.alloc(8 + len, 0x22); x.writeUInt32LE(0x3c000000, 0); x.writeUInt32LE(len, 4); return x; };
  const h = Buffer.alloc(24, 0); h[0] = 0xe9; h[1] = 1; h.writeUInt16LE(9, 12); h[23] = 1;
  const s1 = seg(2000); s1.write('CTABOARD-BUILD:aaaaaaa:generic;', 100, 'latin1');
  let app = Buffer.concat([h, s1]);
  app = Buffer.concat([app, Buffer.alloc(Math.ceil((app.length + 1) / 16) * 16 - app.length, 0), Buffer.alloc(32, 0x5a)]);
  const boot = Buffer.alloc(0x10000, 0xff);
  boot[0] = 0xe9; boot.writeUInt16LE(9, 12);
  boot.writeUInt32LE(1, 0xe000); // boot_app0
  [[1, 2, 0x9000, 0x5000, 'nvs'], [1, 0, 0xe000, 0x2000, 'otadata'], [0, 0x10, 0x10000, 0x200000, 'ota_0'], [0, 0x11, 0x210000, 0x200000, 'ota_1']].forEach(([t, st, off, size, label], i) => {
    const at = 0x8000 + i * 32;
    boot[at] = 0xaa; boot[at + 1] = 0x50; boot[at + 2] = t; boot[at + 3] = st;
    boot.writeUInt32LE(off, at + 4); boot.writeUInt32LE(size, at + 8); boot.fill(0, at + 12, at + 28); boot.write(label, at + 12, 'latin1');
  });
  const s = await serveFw({ deployToken: 'deploy123' });
  const ci = (q, body, sig) => fetch(`http://127.0.0.1:${s.port}/board/firmware-upload${q}`, { method: 'POST', body, headers: { 'X-Deploy-Token': 'deploy123', 'X-Firmware-Signature': sig } });
  assert.equal((await ci('', app, fwSig(app))).status, 200);
  const image = () => fetch(`http://127.0.0.1:${s.port}/board/secret123/api/firmware/image?v=aaaaaaa`);
  assert.equal((await image()).status, 404, 'no boot image yet');
  assert.equal((await ci('?boot=aaaaaaa', boot, fwSig(app))).status, 400, 'wrong signature');
  assert.equal((await ci('?boot=bbbbbbb', boot, fwSig(boot))).status, 400, 'unknown build');
  const r = await ci('?boot=aaaaaaa', boot, fwSig(boot));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { boot: 'aaaaaaa' });
  assert.equal((await s.req('/board/secret123/api/firmware')).body.builds[0].boot, true);
  // The image: boot + app, which the setup tools read as a merged image.
  const got = Buffer.from(await (await image()).arrayBuffer());
  assert.ok(got.equals(Buffer.concat([boot, app])));
  const info = S.inspectMerged(got);
  assert.equal(info.version, 'aaaaaaa');
  assert.equal(S.flashPlan(got, new Uint8Array(0x5000), info.nvs, info.end).length, 3);
  // The page can attach one too (same checks).
  const page = await s.req('/board/secret123/api/firmware/boot?v=aaaaaaa', signed(boot));
  assert.equal(page.status, 200);
  assert.equal((await s.req('/board/secret123/api/firmware/boot?v=aaaaaaa', { method: 'POST', body: boot, headers: { 'X-Firmware-Signature': fwSig(app) } })).status, 400);
  // Never from an owner link.
  s.store.create('kitchen', { from: 'home' });
  const { body: key } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  for (const p of ['api/firmware/image?v=aaaaaaa', 'api/firmware/boot?v=aaaaaaa']) {
    assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/c/${key.link}/${p}`)).status, 404, p);
  }
  await s.close();
});

test('Set up a board\'s scripts: the maker\'s page only', async () => {
  const s = await serve();
  const js = await fetch(`http://127.0.0.1:${s.port}/board/secret123/setup-image.js`);
  assert.equal(js.status, 200);
  assert.match(await js.text(), /root\.BoardSetup = factory\(\)/);
  const tools = await fetch(`http://127.0.0.1:${s.port}/board/secret123/setup-tools.js`);
  assert.ok([200, 404].includes(tools.status), 'built by npm run build');
  s.store.create('kitchen', { from: 'home' });
  const { body: key } = await s.req('/board/secret123/api/boards/key?b=kitchen', { method: 'POST' });
  for (const f of ['setup-image.js', 'setup-tools.js']) assert.equal((await fetch(`http://127.0.0.1:${s.port}/board/c/${key.link}/${f}`)).status, 404, f);
  await s.close();
});
