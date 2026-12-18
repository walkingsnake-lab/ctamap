'use strict';
// Runs the square frame simulator's own script (hardware/square-frame/
// simulator/index.html) in Node, with stand-ins for the page, and returns
// what it exports as window.__viz: the reference the firmware is compared
// with. Each call is a fresh simulator (fresh random state).

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HTML = path.join(__dirname, '..', '..', 'hardware', 'square-frame', 'simulator', 'index.html');
let script;

// Anything the page asks of the DOM: callable, any property is another
// stand-in (or what was stored there), iterates as empty, counts as 0.
function stub() {
  const store = new Map();
  const p = new Proxy(function () {}, {
    get(_, k) {
      if (store.has(k)) return store.get(k);
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then') return undefined;
      const s = stub(); store.set(k, s); return s;
    },
    set(_, k, v) { store.set(k, v); return true; },
    apply() { return stub(); },
    construct() { return stub(); },
  });
  return p;
}

function loadSim() {
  if (!script) {
    const html = fs.readFileSync(HTML, 'utf8');
    const m = html.match(/<script>\n([\s\S]*?)<\/script>/);
    if (!m) throw new Error('no <script> in the simulator');
    script = new vm.Script(m[1], { filename: 'simulator.js' });
  }
  const window = stub();
  const ctx = {
    window, document: stub(), console,
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false }),           // not reduced motion: that path draws 90 frames while loading
    performance: { now: () => 0 },
    requestAnimationFrame() {},                       // the animation loop never starts: tests call draw themselves
    addEventListener() {}, removeEventListener() {}, setTimeout() {}, setInterval() {},
    navigator: stub(), location: stub(), fetch: stub(), getComputedStyle: stub(), ImageData: stub(), Image: stub(), URL: stub(),
    Float32Array, Uint8Array, Uint8ClampedArray, Math, Date, Map, Array, Object, String, JSON,
  };
  script.runInNewContext(ctx);
  return window.__viz;
}

module.exports = { loadSim };
