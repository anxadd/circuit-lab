// Keeps a full copy of the app on the device so it opens without internet.
// The version and file list are written by `node tools/stamp.js`. Run that
// after any change, or phones will keep the old copy.
// stamp:start
const VERSION = 'bb9b9d00b701';
const FILES = [
 "./",
 "tests/",
 "app.css",
 "app.js",
 "assets/barlow-400.woff2",
 "assets/barlow-500.woff2",
 "assets/barlow-600.woff2",
 "assets/icon-192.png",
 "assets/icon-512.png",
 "assets/icon.svg",
 "editor/document.js",
 "editor/examples.js",
 "editor/geometry.js",
 "editor/input.js",
 "editor/router.js",
 "editor/storage.js",
 "editor/view.js",
 "engine/ac-stamper.js",
 "engine/ac.js",
 "engine/checks.js",
 "engine/circuit.js",
 "engine/complex.js",
 "engine/dc.js",
 "engine/errors.js",
 "engine/index.js",
 "engine/matrix.js",
 "engine/solve.js",
 "engine/stability.js",
 "engine/time.js",
 "engine/vary.js",
 "index.html",
 "manifest.webmanifest",
 "output/files.js",
 "output/panel.js",
 "output/plot.js",
 "output/tables.js",
 "output/traces.js",
 "parts/ammeter.js",
 "parts/bjt-common.js",
 "parts/bjt-npn.js",
 "parts/bjt-pnp.js",
 "parts/capacitor.js",
 "parts/current-dc.js",
 "parts/current-signal.js",
 "parts/diode-common.js",
 "parts/diode.js",
 "parts/ground.js",
 "parts/index.js",
 "parts/inductor.js",
 "parts/junction.js",
 "parts/led.js",
 "parts/mosfet-common.js",
 "parts/nmos.js",
 "parts/opamp.js",
 "parts/pmos.js",
 "parts/resistor.js",
 "parts/scope.js",
 "parts/signal-common.js",
 "parts/transformer-ct.js",
 "parts/transformer.js",
 "parts/two-pin.js",
 "parts/units.js",
 "parts/voltage-dc.js",
 "parts/voltage-signal.js",
 "parts/voltmeter.js",
 "parts/waveforms.js",
 "parts/windings.js",
 "parts/zener.js",
 "tests/editor.test.js",
 "tests/engine.test.js",
 "tests/index.html",
 "tests/kit.js",
 "tests/spice-cases.js",
 "tests/spice-reference.js",
 "tests/spice.test.js",
 "tests/stage2.test.js",
 "tests/stage3.test.js"
];
// stamp:end
const NAME = `circuit-lab-${VERSION}`;

self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('circuit-lab-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
