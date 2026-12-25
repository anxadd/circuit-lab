// Browser check for Circuit Lab. Runs on pushes to claude/** branches only.
// Opens the bench and the blueprint at phone and laptop sizes, uses the real
// controls (touch on the phone), checks the meters, the exports and the back
// swipe, and runs the in-browser test page.
import { serve, browser, open, shot, check, done, PHONE, LAPTOP, PHONE_LANDSCAPE } from './harness.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const srv = await serve('.');
// Software 3D is slow, so the bench is checked at 1× pixels; the blueprint keeps 2×
const PHONE1 = { ...PHONE, deviceScaleFactor: 1 }, LAND1 = { ...PHONE_LANDSCAPE, deviceScaleFactor: 1 };
const b = await browser();
mkdirSync('/tmp/dl', { recursive: true });
const step = async (what, fn) => { try { await fn(); } catch (e) { check(false, `${what}: ${String(e).split('\n')[0]}`); } };
const ready = (page) => page.waitForFunction(() => window.lab?.ready && document.getElementById('boot').hidden, null, { timeout: 60000 });
// Lets the bench run for a while of simulated time without waiting for frames
const run = (page, ms) => page.evaluate((ms) => { const l = window.lab; for (let t = 0; t < ms; t += 16) l.runner.tick(0.016, 9); l.frame(performance.now()); }, ms);
const touch = async (page, pts, type) => { const c = page._cdp ||= await page.context().newCDPSession(page); await c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }); };
async function swipe(page, from, to, n = 8) { await touch(page, [from], 'touchStart'); for (let k = 1; k <= n; k++) { await touch(page, [[from[0] + (to[0] - from[0]) * k / n, from[1] + (to[1] - from[1]) * k / n]], 'touchMove'); await wait(16); } await touch(page, [], 'touchEnd'); }
async function pinch(page, c, d0, d1, n = 10) { const at = (d) => [[c[0] - d, c[1]], [c[0] + d, c[1]]]; await touch(page, at(d0), 'touchStart'); for (let k = 1; k <= n; k++) { await touch(page, at(d0 + (d1 - d0) * k / n), 'touchMove'); await wait(16); } await touch(page, [], 'touchEnd'); }
const hole = (page, p) => page.evaluate((p) => { const l = window.lab, s = l.stage.toScreen(new l.V(...l.where(l.doc, p))); return [s[0], s[1]]; }, p);
const camDist = (page) => page.evaluate(() => { const s = window.lab.stage; return s.cam.position.distanceTo(s.orbit.target); });
const hidden = (page, sel) => page.$eval(sel, (n) => n.hidden || getComputedStyle(n).display === 'none');
// The bench's dock scrolls sideways on a phone on purpose, so only things outside it count
const overflowX = (page) => page.evaluate(() => [...document.querySelectorAll('button, a, input, select')].filter((n) => !n.closest('#dock, #tray, .scroll, #views, #modes, #palette')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && r.height && getComputedStyle(n).visibility !== 'hidden' && (r.right > innerWidth + 1 || r.left < -1); }).map((n) => n.id || n.textContent.trim().slice(0, 20)));
const loadExample = (page, name) => page.evaluate((name) => { const l = window.lab; l.load(l.examples.find((e) => e.name === name).build()); }, name);
const reading = (page, id) => page.evaluate((id) => { const l = window.lab, q = l.doc.items.find((x) => x.id === id); return l.parts[q.type].readout(q, l.runner.results, l.runner.stateOf(id)).map((r) => r.join(' ')).join(' | '); }, id);
async function unzipText(file) { return execFileSync('python3', ['-I', '-c', 'import sys,zipfile,re;z=zipfile.ZipFile(sys.argv[1]);x=z.read("word/document.xml").decode();print("\\n".join(re.sub(r"<[^>]+>","",p) for p in re.findall(r"<w:p[ >].*?</w:p>",x)))', file]).toString(); }

// ---------------- Bench on a phone ----------------
await step('phone bench', async () => {
  const page = await open(b, srv.url, PHONE1, 'phone');
  await ready(page); await wait(1500);
  await shot(page, 'phone-bench-start');
  check(page.errors.length === 0, 'phone bench: no errors on load');
  check((await overflowX(page)).length === 0, `phone bench: nothing sticks out sideways ${await overflowX(page)}`);

  // Back swipe closes the parts tray, then the menu, and stays in the app
  await page.tap('#partsBtn'); await wait(400);
  check(await page.evaluate(() => document.body.classList.contains('parts')), 'phone: parts tray opens');
  await shot(page, 'phone-parts');
  await page.goBack(); await wait(700);
  check(!(await page.evaluate(() => document.body.classList.contains('parts'))), 'phone: back closes the parts tray');
  check(page.url().startsWith(srv.url) && !page.url().includes('blueprint'), 'phone: back from the tray stays on the bench');
  await page.tap('#files'); await wait(400);
  check(!(await hidden(page, '#menu')), 'phone: Open menu opens');
  await shot(page, 'phone-menu');
  await page.goBack(); await wait(700);
  check(await hidden(page, '#menu'), 'phone: back closes the Open menu');

  // Place a resistor by touch: Parts, tap resistor, tap the board
  await loadExample(page, 'First light'); await wait(500);
  const before = await page.evaluate(() => window.lab.doc.items.length);
  await page.tap('#partsBtn'); await wait(300); await page.tap('#tray [data-type=resistor]'); await wait(300);
  const at = await hole(page, 'BB1/22c'); await page.touchscreen.tap(at[0], at[1]); await wait(400);
  check(await page.evaluate((n) => window.lab.doc.items.length === n + 1, before), 'phone: tapping the board places a resistor');
  check(await page.evaluate(() => !!document.querySelector('#panel:not([hidden])')), 'phone: the placed part is selected and its panel shows');
  await shot(page, 'phone-placed');
  await page.goBack(); await wait(700);
  check(await page.evaluate(() => document.getElementById('panel').hidden), 'phone: back deselects the part');

  // Wire by touch: tap the wire tool, tap two holes
  const wires = await page.evaluate(() => window.lab.doc.wires.length);
  await page.tap('#wire'); await wait(200);
  const h1 = await hole(page, 'BB1/25a'), h2 = await hole(page, 'BB1/28a');
  await page.touchscreen.tap(...h1); await wait(250); await page.touchscreen.tap(...h2); await wait(400);
  check(await page.evaluate((n) => window.lab.doc.wires.length === n + 1, wires), 'phone: two taps with the wire tool make a wire');
  await page.goBack(); await wait(700);
  check(await page.evaluate(() => document.getElementById('wire').getAttribute('aria-pressed') === 'false'), 'phone: back puts the wire tool away');
  // Drag a wire from hole to hole
  // With the wire tool on, a finger dragged from hole to hole draws one too (without it, a drag turns the view)
  await page.tap('#wire'); await wait(200);
  const w2 = await page.evaluate(() => window.lab.doc.wires.length), h3 = await hole(page, 'BB1/25j'), h4 = await hole(page, 'BB1/29j');
  await swipe(page, h3, h4); await wait(300);
  check(await page.evaluate((n) => window.lab.doc.wires.length === n + 1, w2), 'phone: dragging from a hole with the wire tool draws a wire');
  await page.goBack(); await wait(500);
  const dockScrolls = await page.$eval('#dock', (d) => d.scrollWidth > d.clientWidth && /auto|scroll/.test(getComputedStyle(d).overflowX));
  check(dockScrolls, 'phone: the dock scrolls sideways to reach every tool');

  // Orbit and pinch zoom with fingers
  const d0 = await camDist(page);
  await pinch(page, [195, 420], 40, 140); await wait(400); for (let k = 0; k < 30; k++) await page.evaluate(() => window.lab.stage.render(0.016));
  const d1 = await camDist(page);
  check(d1 < d0 * 0.95, `phone: pinching out zooms in (${d0.toFixed(1)} → ${d1.toFixed(1)})`);
  const yaw0 = await page.evaluate(() => window.lab.stage.cam.position.x);
  await swipe(page, [60, 300], [330, 300]); for (let k = 0; k < 30; k++) await page.evaluate(() => window.lab.stage.render(0.016));
  check(Math.abs((await page.evaluate(() => window.lab.stage.cam.position.x)) - yaw0) > 0.5, 'phone: a one-finger drag on empty space turns the view');
  await page.tap('#home'); await wait(800);

  // Meter on the voltage divider: the example's multimeter reads the LED
  await loadExample(page, 'First light'); await run(page, 1500);
  const r = await reading(page, page._mm = await page.evaluate(() => window.lab.doc.items.find((q) => q.type === 'multimeter').id));
  check(/[12]\.\d+ ?V/.test(r), `phone: multimeter across the red LED reads about 1.8–2 V (${r})`);
  await shot(page, 'phone-first-light');

  // Undo after a change
  await page.evaluate(() => { const l = window.lab; l.commit({ ...structuredClone(l.doc), name: 'Changed' }); });
  await page.tap('#undo'); check(await page.evaluate(() => window.lab.doc.name !== 'Changed'), 'phone: undo works');

  // Scope on the 555 timer
  await loadExample(page, 'Timer with a 555'); await run(page, 3000); await wait(600);
  await page.evaluate(() => { const l = window.lab; l.pick(l.doc.items.find((q) => q.type === 'scope').id); }); await wait(600);
  await shot(page, 'phone-scope');
  // Op-amp
  await loadExample(page, 'Op-amp amplifier'); await run(page, 1500);
  check(await page.evaluate(() => !window.lab.runner.error), 'phone: op-amp example runs without an error');

  // Guided lab, then back leaves the lab
  await page.tap('#files'); await wait(300); await page.click('#menu >> text=Ohm’s law'); await wait(800);
  check(!(await hidden(page, '#side')), 'phone: a guided lab shows its guide');
  await shot(page, 'phone-lab');
  await page.goBack(); await wait(800);
  check(await hidden(page, '#side'), 'phone: back leaves the guided lab');

  // Find my mistake
  await loadExample(page, 'First light'); await page.tap('#check'); await wait(600);
  await page.evaluate(() => window.lab.toast('A message while the card is open')); await wait(300);
  const tb = await page.evaluate(() => [document.getElementById('toast').getBoundingClientRect().bottom, document.getElementById('side').getBoundingClientRect().top]);
  check(tb[0] <= tb[1] + 1, `phone: a message sits above the open card, not over it (${tb.map(Math.round)})`);
  await shot(page, 'phone-check');
  await page.goBack(); await wait(700);
  check(await page.evaluate(() => document.getElementById('check').getAttribute('aria-pressed') === 'false'), 'phone: back closes Find my mistake');
  check(page.errors.length === 0, `phone bench: no errors after using it (${page.errors.slice(0, 2)})`);

  // Bench → schematic → back returns to the bench
  await page.tap('#draw'); await page.waitForURL(/blueprint/, { timeout: 15000 }); await wait(1500);
  await shot(page, 'phone-blueprint-from-bench');
  await page.goBack(); await page.waitForURL((u) => !String(u).includes('blueprint'), { timeout: 15000 }); await ready(page);
  check(true, 'phone: back from the blueprint returns to the bench');

  // Phone turned sideways
  await page.setViewportSize({ width: LAND1.width, height: LAND1.height }); await wait(900);
  await page.evaluate(() => document.getElementById('dock').scrollLeft = 0); await wait(300);
  await shot(page, 'phone-landscape');
  check((await overflowX(page)).length === 0, `phone landscape: nothing sticks out sideways ${await overflowX(page)}`);
  await page.context().close();
});

// ---------------- Bench on a laptop ----------------
await step('laptop bench', async () => {
  const page = await open(b, srv.url, LAPTOP, 'laptop');
  await ready(page); await wait(1500);
  await shot(page, 'laptop-bench');
  check(page.errors.length === 0, 'laptop bench: no errors on load');
  // Every example loads and runs
  const bad = await page.evaluate(() => { const l = window.lab, out = []; for (const e of l.examples) { try { l.load(e.build()); for (let t = 0; t < 400; t += 16) l.runner.tick(0.016, 9); if (l.runner.error) out.push(`${e.name}: ${l.runner.error.message}`); } catch (x) { out.push(`${e.name}: ${x}`); } } return out; });
  check(bad.length === 0, `laptop: every bench example runs (${bad.join('; ')})`);
  await loadExample(page, 'Mains to steady 5 V'); await run(page, 2000); await wait(600);
  await page.evaluate(() => { const l = window.lab; l.pick(l.doc.items.find((q) => q.type === 'scope').id); }); await wait(500);
  await shot(page, 'laptop-scope');
  // PNG and CSV from the bench
  const size = await page.evaluate(() => new Promise((r) => { const l = window.lab; l.stage.dirty = true; l.stage.render(0); l.stage.canvas.toBlob((b) => r(b ? b.size : 0)); }));
  check(size > 20000, `laptop: the bench canvas can be turned into a picture (${size} bytes)`);
  const [png] = await Promise.all([page.waitForEvent('download', { timeout: 45000 }), page.click('#files').then(() => page.click('#menu >> text=Save a picture'))]);
  check(/\.png$/.test(png.suggestedFilename()), `laptop: Save a picture downloads ${png.suggestedFilename()}`);
  const sid = await page.evaluate(() => window.lab.doc.items.find((q) => q.type === 'scope').id);
  const [csv] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.evaluate((id) => window.lab.scopeCSV(id), sid)]);
  await csv.saveAs('/tmp/dl/scope.csv'); const lines = readFileSync('/tmp/dl/scope.csv', 'utf8').trim().split(/\r?\n/);
  check(lines.length > 10 && /Time/.test(lines[0]), `laptop: scope CSV has a header and ${lines.length - 1} rows`);
  // Saved benches: delete asks first
  await page.click('#save'); await wait(300); await page.click('#files'); await wait(300);
  const del = await page.$('#menu .pair button:last-child');
  if (del) { await del.click(); await wait(200); check(!(await hidden(page, '#menu')) && /sure|good/i.test(await del.textContent()), 'laptop: deleting a saved bench asks once more first'); }
  await page.keyboard.press('Escape');
  check(page.errors.length === 0, `laptop bench: no errors (${page.errors.slice(0, 2)})`);
  await page.context().close();
});

// ---------------- Blueprint and the lab report ----------------
for (const [vp, name] of [[LAPTOP, 'laptop'], [PHONE, 'phone']]) await step(`${name} blueprint`, async () => {
  const page = await open(b, `${srv.url}blueprint.html`, vp, name);
  await wait(2500);
  await shot(page, `${name}-blueprint`);
  check(page.errors.length === 0, `${name} blueprint: no errors on load`);
  check((await overflowX(page)).length === 0, `${name} blueprint: nothing sticks out sideways ${await overflowX(page)}`);
  // Open the KCL lab and run DC
  await page.click('#open'); await wait(400); await page.click('#dialog >> text=KCL lab'); await wait(800);
  await page.click('[data-mode=dc]'); await page.click('#go'); await wait(800);
  await shot(page, `${name}-blueprint-dc`);
  await page.goBack(); await wait(600);
  check(page.url().includes('blueprint'), `${name}: back from DC results stays in the blueprint`);
  // Lab report .docx
  await page.click('#more'); await wait(300); await page.click('#menu >> text=Lab report'); await wait(800);
  await shot(page, `${name}-report`);
  const wide = await page.$eval('#dialog .body', (b) => b.scrollWidth - b.clientWidth);
  check(wide <= 1, `${name}: the lab report window fits its width, the table scrolls inside it (${wide}px over)`);
  const [docx] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#dialog button.primary')]);
  await docx.saveAs(`/tmp/dl/${name}.docx`); const text = await unzipText(`/tmp/dl/${name}.docx`);
  const order = ['Experiment no', 'Experiment name', 'Circuit diagram', 'Figure 1', 'Data Table'].map((w) => text.indexOf(w));
  check(order.every((v, k) => v >= 0 && (k === 0 || v > order[k - 1])), `${name}: report has Experiment no, name, Circuit diagram, Figure 1 caption, Data Table in order (${order})`);
  check(/Obs/.test(text) && /\d\.\d+ mA/.test(text) && /Vs/.test(text), `${name}: data table has Obs., Vs and readings like 1.31 mA`);
  if (name === 'laptop') console.log(`REPORT TEXT\n${text.slice(0, 1500)}`);
  await page.goBack(); await wait(600);
  check(!(await page.$eval('#dialog', (d) => d.open)), `${name}: back closes the lab report window`);
  // CSV and graph from a sweep
  await page.click('#open'); await wait(300); await page.click('#dialog >> text=RC charging'); await wait(800);
  await page.click('[data-mode=time]'); await page.click('#go'); await wait(1500);
  if (!(await hidden(page, '#results'))) {
    await shot(page, `${name}-results`);
    const [c] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#csv')]); check(/\.csv$/.test(c.suggestedFilename()), `${name}: Save CSV downloads`);
    const [g] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#png')]); check(/\.png$/.test(g.suggestedFilename()), `${name}: Save graph downloads`);
    await page.goBack(); await wait(600); check(await hidden(page, '#results'), `${name}: back closes the results`);
  }
  if (name === 'phone') { await page.setViewportSize({ width: PHONE_LANDSCAPE.width, height: PHONE_LANDSCAPE.height }); await wait(800); await shot(page, 'phone-blueprint-landscape'); check((await overflowX(page)).length === 0, `phone landscape blueprint: nothing sticks out sideways ${await overflowX(page)}`); }
  check(page.errors.length === 0, `${name} blueprint: no errors (${page.errors.slice(0, 2)})`);
  await page.context().close();
});

// ---------------- Offline and updates ----------------
await step('offline', async () => {
  const page = await open(b, srv.url, PHONE1, 'offline');
  await ready(page);
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 60000 });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => page.reload());
  await wait(1500);
  await page.context().setOffline(true);
  page.on('requestfailed', (r) => console.log(`OFFLINE MISS ${r.url()} ${r.failure()?.errorText}`));
  const pending = new Set(); page.on('request', (r) => pending.add(r)); page.on('requestfinished', (r) => pending.delete(r)); page.on('requestfailed', (r) => pending.delete(r));
  await page.reload(); await ready(page);
  check(true, 'offline: the bench opens with no internet');
  await page.goto(`${srv.url}blueprint.html`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await wait(3000);
  check(await page.evaluate(() => !!document.querySelector('#palette button')), 'offline: the blueprint opens with no internet');
  for (const r of pending) console.log(`OFFLINE PENDING ${r.url()} ${r.resourceType()}`);
  await page.context().setOffline(false);
  // A new version arrives: change sw.js on the server and ask for an update
  await page.goto(srv.url); await ready(page);
  const sw = readFileSync('sw.js', 'utf8'); writeFileSync('sw.js', sw.replace(/const VERSION = '[^']+'/, "const VERSION = 'checkupdate'"));
  const reloaded = page.waitForEvent('framenavigated', { timeout: 30000 }).then(() => true, () => false);
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  check(await reloaded, 'update: a new version takes over and the bench reloads itself');
  await ready(page).catch(() => {});
  check(await page.evaluate(async () => (await caches.keys()).includes('circuit-lab-checkupdate')), 'update: the new copy is stored for offline use');
  writeFileSync('sw.js', sw);
  await page.context().close();
});

// ---------------- In-browser test page ----------------
await step('tests page', async () => {
  const page = await open(b, `${srv.url}tests/`, LAPTOP, 'tests');
  await page.waitForFunction(() => !/Running/.test(document.getElementById('sum').textContent), null, { timeout: 240000 });
  const sum = await page.textContent('#sum'); check(/^All \d+ tests passed/.test(sum), `tests page: ${sum}`);
  await page.context().close();
});

// ---------------- Tap sweep: every control tapped once on a phone, nothing else may happen ----------------
await step('tap sweep', async () => { await (await import('./taps.mjs')).default(b, srv.url); });

await b.close();
srv.stop();
done();
