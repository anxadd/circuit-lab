// Damaged and hostile files: each one must either open properly or be refused
// with a reason. Opening it and then falling over later is a failure.
import { test, ok } from './kit.js';
import { PARTS } from '../bench/parts/index.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { EXAMPLES } from '../bench/examples.js';
import { EXAMPLES as DRAWINGS } from '../editor/examples.js';
import { Runner } from '../bench/runner.js';
import { LIBRARY } from '../parts/index.js';
import { readDoc, toNetlist } from '../editor/document.js';
import { pack, unpack, LIMIT, squeeze } from '../bench/keep.js';
import * as M from '../bench/model.js';
const G = 'Damaged files', rng = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647), copy = (o) => JSON.parse(JSON.stringify(o));
const JUNK = [null, -1, 0.5, 1e9, NaN, '', 'x', 'R1:-1', 'R1:0.5', 'R1:', 'R1:9', 'R1: 0', 'R1:1e0', 'R1:0x1', 'NOPE:0', 'BB1/99z', 'BB1/', ':', 'a:b:c', '__proto__:0', [], [1], [1, 2, 3], ['a', 'b'], {}, true, 'constructor', '9'.repeat(60)];
// Changes a few random values anywhere inside
export function damage(doc, next) {
  const d = copy(doc); for (let n = 0; n < 1 + Math.floor(next() * 3); n++) { const spots = []; const walk = (o) => { for (const k in o) { spots.push([o, k]); if (o[k] && typeof o[k] === 'object') walk(o[k]); } }; walk(d); const [o, k] = spots[Math.floor(next() * spots.length)], r = next(); if (r < 0.15) delete o[k]; else if (r < 0.25 && Array.isArray(o)) o.push(copy(o[k] ?? null)); else o[k] = copy(JUNK[Math.floor(next() * JUNK.length)] ?? null); } return copy(d);
}
function use(d) { // everything the bench does with a file as it opens
  const put = (p) => { const w = M.where(d, p, PARTS); ok(w.length === 3 && w.every(Number.isFinite), `${JSON.stringify(p)} lands at ${w}`); };
  for (const q of d.items) { q.legs?.forEach(put); q.tips?.forEach(put); } for (const w of d.wires) { put(w.a); put(w.b); }
  const r = new Runner(PARTS, LIB); r.update(d); r.tick(0.02, 50); for (const w of d.wires) r.volts(w.a); r.wires();
}
test(G, '800 damaged benches open properly or are refused with a reason', () => {
  const next = rng(99), names = ['First light', 'KVL lab', 'Logic gates', 'Flashing LEDs'], from = names.map((n) => EXAMPLES.find((e) => e.name === n)?.build()).filter(Boolean); let opened = 0, refused = 0;
  for (let k = 0; k < 800; k++) { const bad = damage(from[k % from.length], next); let d; try { d = M.readBench(bad, PARTS); } catch (e) { ok(/^This file can't be opened: /.test(e.message), `case ${k}: ${e.message}`); refused++; continue; } opened++; try { use(d); } catch (e) { ok(false, `case ${k} opened, then: ${e.message}`); } } ok(opened > 80 && refused > 80, `${opened} opened, ${refused} refused`);
});
test(G, '1,500 damaged drawings open properly or are refused with a reason', () => {
  const next = rng(7); for (let k = 0; k < 1500; k++) { const e = DRAWINGS[k % DRAWINGS.length], bad = damage(e.build ? e.build() : e.doc || e, next); let d; try { d = readDoc(bad, LIBRARY); } catch (x) { ok(/^This file can't be opened: /.test(x.message), `case ${k}: ${x.message}`); continue; } try { toNetlist(d, LIBRARY); JSON.stringify(d); } catch (x) { ok(false, `case ${k} opened, then: ${x.message}`); } }
});
test(G, 'A wire can only join a pin that exists', () => {
  const base = EXAMPLES.find((e) => e.name === 'First light').build(); for (const p of ['R1:-1', 'R1:0.5', 'R1:2', 'R1:', 'R1: 0', 'R1:1e0', 'R1:0x1', 'R1:01', 'PS1:2', 'nonsense', '']) { const d = copy(base); d.wires[0].a = p; let m = ''; try { M.readBench(d, PARTS); } catch (e) { m = e.message; } ok(/can't be opened/.test(m), `${JSON.stringify(p)} was let in`); }
});
test(G, 'A share link gives back the same bench, and one that unpacks too big is stopped', async () => {
  const d = EXAMPLES.find((e) => e.name === 'KVL lab').build(); ok(JSON.stringify(await unpack(await pack(d))) === JSON.stringify(d), 'round trip');
  const fails = async (t) => { try { await unpack(t); } catch (e) { return e.message; } return 'opened'; }, bomb = await squeeze(new TextEncoder().encode(JSON.stringify({ x: 'a'.repeat(4e7) }))); ok(bomb.length < 1e5, `the bomb is only ${bomb.length} characters`);
  ok(await fails(bomb) === 'too big', 'the bomb'); ok(await fails('A'.repeat(LIMIT.link + 1)) === 'too big', 'a huge link'); ok(await fails('!!!') !== 'opened' && await fails('') !== 'opened' && await fails((await pack(d)).slice(0, 80)) !== 'opened', 'junk');
});
test(G, 'A leg clipped onto another part’s leg holds, and two can’t hold only each other', () => {
  const R = (id, a, b) => ({ id, type: 'resistor', rot: 0, params: { r: 1000, watts: 0.25 }, legs: [a, b] }), d = M.newBench(); d.items.push(R('R1', [30, 20], [35, 20]), R('R2', [40, 20], [45, 20])); const m = M.moveEnd(d, PARTS, 'R1', 1, 'R2:0').doc, w = M.addWire(m, PARTS, 'R1:1', [50, 30], '#D23B2E').doc, at = M.where(w, 'R1:1', PARTS); ok(at[0] === 40 && at[2] === 20, `${at}`); ok(M.moveEnd(m, PARTS, 'R2', 0, 'R1:1').error, 'ring'); M.readBench(copy(w), PARTS);
});
test(G, 'A link is only made if it can be opened again', async () => { const why = async (d) => { try { await pack(d); } catch (e) { return e.message; } return ''; }, next = rng(3); ok(await why({ x: 'a'.repeat(LIMIT.bench + 1) }) === 'too big', 'too much inside'); let s = ''; while (s.length < 2.5e6) s += String.fromCharCode(33 + Math.floor(next() * 90)); ok(await why({ s }) === 'too big', 'too long a link'); s = s.slice(0, 1.2e6); ok((await unpack(await pack({ s }))).s === s, 'a big one that fits'); });
test(G, 'A chain of 300 parts clipped leg to leg is placed right, whatever the order', () => { const d = M.newBench(); for (let k = 1; k <= 300; k++) d.items.push({ id: `R${k}`, type: 'resistor', rot: 0, params: { r: 1000, watts: 0.25 }, legs: [k === 300 ? [70, 30] : `R${k + 1}:0`, [k / 10, 40]] }); d.wires.push({ id: 'W1', a: 'R1:0', b: [0, 45], colour: '#D23B2E' }); const r = M.readBench(copy(d), PARTS); for (const k of [1, 150, 299]) { const at = M.where(r, `R${k}:0`, PARTS); ok(at[0] === 70 && at[2] === 30, `R${k} at ${at}`); } });
test(G, 'Report settings from a file keep only what is used', () => { const d = EXAMPLES.find((e) => e.name === 'KVL lab').build(), r = M.readBench(copy(d), PARTS); ok(JSON.stringify(r.report) === JSON.stringify(d.report), JSON.stringify(r.report)); const b = M.readBench({ ...copy(d), report: { junk: 'x'.repeat(1e6), name: 'n'.repeat(1e6), cols: Array(500).fill({ key: 'a', head: 'b' }) } }, PARTS); ok(JSON.stringify(b.report).length < 2000 && !b.report.junk); });
