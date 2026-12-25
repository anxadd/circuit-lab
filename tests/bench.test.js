// The breadboard, and the engine that keeps it running.
import { test, ok, near } from './kit.js';
import { solveDC, solveTime } from '../engine/index.js';
import { LiveSim } from '../engine/live.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { PARTS } from '../bench/parts/index.js';
import { EXAMPLES } from '../bench/examples.js';
import { holes } from '../bench/board.js';
import * as M from '../bench/model.js';
import { Runner } from '../bench/runner.js';

const G = 'Breadboard', ex = (n) => EXAMPLES.find((e) => e.name === n).build(), net = (d, s) => M.toNetlist(d, PARTS, LIB, s);
const sim = (d, s) => new LiveSim(net(d, s), LIB), settle = (d, t = 0.01) => { const q = new Runner(PARTS, LIB); q.update(d); if (q.error) throw q.error; q.sim?.advance(t, 1e9); if (q.sim) q.look(); return q.results; };
const flat = (v) => (Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.keys(v).sort().map((k) => [k, flat(v[k])]) : v), equal = (a, b) => JSON.stringify(flat(a)) === JSON.stringify(flat(b));
const id = (r) => { if (r.error) throw new Error(r.error); return r; };

test(G, 'Hole counts match real boards: 400 and 830', () => { ok(holes('half').length === 400 && holes('full').length === 830, 'wrong count'); });
test(G, 'Five holes of a column share a strip, the middle gap splits it, and a rail is one strip', () => {
  const d = M.newBench(), s = (n) => M.strip(d, `BB1/${n}`);
  ok(new Set('abcde'.split('').map((r) => s(`7${r}`))).size === 1 && new Set('fghij'.split('').map((r) => s(`7${r}`))).size === 1, 'column'); ok(s('7e') !== s('7f') && s('7a') !== s('8a'), 'gap'); ok(s('+t1') === s('+t25') && s('+t1') !== s('-t1') && s('+t1') !== s('+b1'), 'rails');
});
test(G, 'No two holes overlap, and every hole is found from its own position, turned any way', () => {
  for (const rot of [0, 1, 2, 3]) for (const size of ['half', 'full']) { const d = M.newBench(); Object.assign(d.items[0], { rot, size, x: 3.25, z: -7.5 }); for (const h of holes(size)) { const [x, , z] = M.where(d, `BB1/${h.name}`, PARTS); ok(M.snap(d, x, z) === `BB1/${h.name}`, `${h.name} turned ${rot} gave ${M.snap(d, x, z)}`); } }
});
test(G, 'KCL lab on the breadboard gives the readings in the lab report at 22 V', () => { const r = settle(ex('KCL lab')); [23.7, 20.3, 3.41, 3.41, 23.7].forEach((v, k) => near(r[`M${k + 1}`].i * 1000, v, 0.003, `M${k + 1}`)); });
test(G, 'KVL lab on the breadboard: the drops add up to the supply', () => { const r = settle(ex('KVL lab')), v = [1, 2, 3, 4, 5].map((k) => r[`M${k}`].v); near(v[0] + v[1] + v[4], 6, 0.001); near(v[1], v[2] + v[3], 0.001); });
test(G, 'Putting a leg one row over breaks the circuit, as it would for real', () => { const d = ex('First light'); ok(settle(d).LED1.i > 0.01, 'should light'); const n = id(M.moveEnd(d, PARTS, 'LED1', 1, 'BB1/16e')).doc, r = settle(n); ok(!r.LED1 || Math.abs(r.LED1.i) < 1e-6, 'still lit'); });
test(G, 'The supply holds its voltage, then its current limit', () => {
  const d = ex('First light'), ps = M.find(d, 'PS1'); let r = settle(d); near(r.PS1.v, 5, 0.001);
  const s = id(M.addWire(d, PARTS, 'BB1/+b2', 'BB1/-b2', '#ff0000')).doc; r = settle(s); near(-r.PS1.i, ps.params.limit, 1e-6); ok(r.PS1.v < 0.1, `${r.PS1.v} V into a short`); ok(Math.abs(r.LED1.i) < 1e-6, 'LED still lit');
});
test(G, 'Multimeter: volts, milliamps in series, and ohms', () => {
  const d = ex('First light'); ok(settle(d).MM1.v > 1.5, 'LED voltage');
  let b = M.newBench(); b = id(M.addItem(b, PARTS, 'resistor', 0, 0, 0, { r: 4700 })).doc; b = id(M.addItem(b, PARTS, 'multimeter', 30, 0, 0, { mode: 'ohm' })).doc;
  b = id(M.moveEnd(b, PARTS, 'MM1', 0, 'R1:0')).doc; b = id(M.moveEnd(b, PARTS, 'MM1', 1, 'R1:1')).doc; const r = settle(b); near(r.MM1.v / -r['MM1.t'].i, 4700, 0.001);
});
test(G, 'Nothing on the bench, or loose parts, is not an error', () => { settle(M.newBench()); const d = id(M.addItem(M.newBench(), PARTS, 'resistor', 0, 0)).doc; ok(!settle(d).R1, 'a loose resistor has no reading'); });
test(G, 'Two separate circuits run side by side', () => {
  let d = ex('First light'); d = id(M.addItem(d, PARTS, 'battery', 60, 0)).doc; d = id(M.addItem(d, PARTS, 'resistor', 60, 30, 0, { r: 900 })).doc;
  d = id(M.addWire(d, PARTS, 'B1:0', 'R2:0', '#ff0000')).doc; d = id(M.addWire(d, PARTS, 'B1:1', 'R2:1', '#000000')).doc; const r = settle(d); near(Math.abs(r.R2.i), 9 / (900 + 1.5 + 0.04), 1e-4); ok(r.LED1.i > 0.01, 'first circuit');
});
test(G, 'Every hole takes one leg; a second goes to a free hole in the same strip, or is refused', () => {
  let d = M.newBench(); for (let k = 0; k < 5; k++) d = id(M.addWire(d, PARTS, 'BB1/5a', `BB1/${10 + k}a`, '#ff0000')).doc;
  ok(new Set(d.wires.map((w) => w.a)).size === 5 && d.wires.every((w) => M.strip(d, w.a) === M.strip(d, 'BB1/5a')), 'not spread over the strip'); ok(M.addWire(d, PARTS, 'BB1/5a', 'BB1/20a', '#ff0000').error, 'sixth wire should be refused');
});
test(G, 'Moving or turning a board keeps every connection', () => {
  for (const e of EXAMPLES) { const d = e.build(), key = (q) => JSON.stringify(net(q).parts.map((p) => [p.id, p.nodes])), was = key(d); for (const rot of [0, 1, 2, 3]) ok(key(id(M.moveItem(d, PARTS, 'BB1', 7.25, 103.5, rot)).doc) === was, `${e.name} turned ${rot}`); }
});
test(G, 'Files survive a round trip, and damaged ones are refused with a reason', () => {
  for (const e of EXAMPLES) { const d = e.build(); ok(equal(M.readBench(JSON.parse(JSON.stringify(d)), PARTS), d), e.name); }
  const d = ex('First light'); for (const f of [(q) => (q.kind = 'x'), (q) => (q.items[1].type = 'constructor'), (q) => (q.wires[0].a = 'BB1/99z'), (q) => (q.wires[0].a = 'R9:0'), (q) => (q.items[1].id = 'BB1'), (q) => (q.items[2].x = null)]) { const q = structuredClone(d); f(q); let err = null; try { M.readBench(q, PARTS); } catch (x) { err = x; } ok(err && /can't be opened/.test(err.message), `not refused: ${f}`); }
});
test(G, 'Removing a board or a part leaves nothing connected to thin air', () => { for (const e of EXAMPLES) { const d = e.build(); for (const q of d.items) { const n = M.remove(d, q.id, PARTS); M.readBench(JSON.parse(JSON.stringify(n)), PARTS); try { settle(n, 1e-4); } catch (x) { x.message = `${e.name} without ${q.id}: ${x.message}`; throw x; } } } });
// Each half lasts RC·ln((5.3 + swing) / 5.3), where the swing is what the LED
// leaves of the 6 V supply.
test(G, 'Flashing LEDs take turns at the calculated speed', () => {
  const half = (c, led) => 47000 * c * Math.log((5.35 + 5.9 - led) / 5.35);
  const s = sim(ex('Flashing LEDs')); let was = null, both = 0, prev = 0; const flips = [];
  s.advance(4, 1e9, () => { const p = s.now().parts, a = p.LED1.i > 0.003, b = p.LED2.i > 0.003; if (s.time > 1 && a && b) both += s.time - prev; prev = s.time; if (was !== null && a !== was) flips.push(s.time); was = a; });
  ok(flips.length >= 6, `only ${flips.length} changes in 4 s`); const T = flips.at(-1) - flips.at(-3); near(T, half(1e-5, 2.4) + half(1.1e-5, 1.6), 0.08); ok(both < 0.15, `both lit for ${both} s of 3`);
});
test('Live engine', 'Agrees with the tested time solver on capacitor charging', () => {
  const n = net(ex('Capacitor charging')), s = new LiveSim(n, LIB), ref = solveTime(n, LIB, { stop: 0.6 }); let worst = 0, k = 0, m = 0;
  const R = ref.parts.C1.v, at = (t) => { while (k < ref.t.length - 2 && ref.t[k + 1] < t) k++; const f = (t - ref.t[k]) / (ref.t[k + 1] - ref.t[k] || 1); return R[k] + f * (R[k + 1] - R[k]); };
  s.advance(0.6, 1e9, () => { m++; worst = Math.max(worst, Math.abs(s.now().parts.C1.v - at(s.time))); }); ok(m > 50 && worst < 0.02, `${worst} V apart over ${m} steps`);
});
test('Live engine', 'Settles to the DC answer, then rests', () => { const n = net(ex('KCL lab')), s = new LiveSim(n, LIB); s.advance(1, 1e9); ok(s.still, 'still busy'); const dc = solveDC(n, LIB).parts, r = s.now().parts; for (const k in dc) near(r[k].i, dc[k].i, 1e-6, k); });
test('Live engine', 'A capacitor keeps its charge when the circuit is changed', () => {
  const d = ex('Capacitor charging'), a = sim(d); a.advance(0.2, 1e9); const v = a.now().parts.C1.v; ok(Math.abs(v) > 1, 'not charged'); const b = new LiveSim(net(M.setParam(d, 'R1', { r: 10000 })), LIB, { carry: a.carry(), time: a.time }); near(b.now().parts.C1.v, v, 1e-3);
});
test('Live engine', 'Motor runs, and turning the knob changes its speed', () => { const d = ex('Motor speed control'), rpm = (pos) => settle(M.setParam(d, 'POT1', { pos }), 3).MOT1.extra[0]; const a = rpm(40), b = rpm(90); ok(a > 100 && b > a * 1.5, `${a} and ${b} rpm`); });
test(G, 'Overload breaks things, with the reason: LED with no resistor, ammeter across a supply, backwards capacitor', () => {
  const run = (d, t = 20) => { let out = null; const r = new Runner(PARTS, LIB, { onBreak: (q, why, kind) => { out ||= [q.id, why, kind]; } }); r.update(d); for (let k = 0; k < t * 20 && !out; k++) r.tick(0.05, 1e9); return out; };
  const d = ex('First light'); ok(!run(d), 'the good circuit broke something'); ok(run(M.setParam(d, 'R1', { r: 1 }))?.[0] === 'LED1', 'LED survived');
  let m = M.setParam(d, 'MM1', { mode: 'ma' }); m = id(M.moveEnd(m, PARTS, 'MM1', 0, 'BB1/+b6')).doc; m = M.setParam(m, 'PS1', { limit: 2 }); const f = run(m); ok(f?.[2] === 'fuse' && /series/.test(f[1]), 'fuse');
  const c = ex('First light'), e = M.find(id(M.addItem(c, PARTS, 'electrolytic', 60, 60)).doc, 'C1'); const n = structuredClone(c); n.items.push({ ...e, legs: ['BB1/-b20', 'BB1/+b20'] }); ok(/backwards/.test(run(n)?.[1]), 'capacitor');
  for (const x of EXAMPLES) ok(!run(x.build(), 5), `${x.name} breaks a part by itself`);
});
test(G, 'Wire currents add up at every strip and terminal', () => {
  for (const e of EXAMPLES) { const d = e.build(), r = new Runner(PARTS, LIB); r.update(d); r.tick(0.045, 1e9); const w = r.wires(); ok(Object.values(w).some((i) => Math.abs(i) > 1e-5), `${e.name}: nothing flows`);
    for (const x of d.wires) for (const [p, s] of [[x.a, 1], [x.b, -1]]) { if (!M.isPin(p)) continue; const [q] = p.split(':'), others = d.wires.filter((y) => y !== x && (y.a === p || y.b === p)); if (!others.length && q === 'PS1') near(w[x.id] * s * (p === 'PS1:0' ? 1 : -1), -r.results.PS1.i, 1e-6, `${e.name} ${x.id}`); } }
});
test(G, 'A chip dropped anywhere near the middle finds the gap, pin 1 and all', () => { const d = M.newBench(); for (const z of [-4, -2, 0, 1.4, 3]) { const r = id(M.addItem(d, PARTS, 'hc08', 0.3, z)), l = M.legs(r.doc, M.find(r.doc, r.id), PARTS); ok(l.every(M.isHole) && l[0].endsWith('e') && l[13].endsWith('f'), `${z}: ${l}`); } });
test(G, 'Instruments and boards can’t be put on top of each other', () => { const d = ex('First light'); ok(/in the way/.test(M.moveItem(d, PARTS, 'PS1', 0, 0).error) && /in the way/.test(M.moveItem(d, PARTS, 'BB1', -30, -5).error) && /in the way/.test(M.addItem(d, PARTS, 'scope', 33, 0).error), 'overlap allowed'); ok(M.moveItem(d, PARTS, 'PS1', -40, -10).doc, 'free move refused'); for (const e of EXAMPLES) { const x = e.build(); for (const q of x.items) if (PARTS[q.type].foot || q.type === 'board') ok(M.moveItem(x, PARTS, q.id, q.x, q.z).doc, `${e.name}: ${q.id} overlaps`); } });

// Found on 25 Dec: how the frames happened to fall decided whether the SCR dimmer ran. When the SCR fired
// right on a frame's edge, the solve that starts the next frame gave up, and the bench showed an error.
test(G, 'The SCR lamp dimmer keeps running however the frames fall, and the lamp still gets current', () => {
  for (const dt of [0.00374, 0.01333, 0.02018, 0.02977, 0.03388, 0.016]) {
    const r = new Runner(PARTS, LIB); r.update(ex('SCR lamp dimmer'));
    for (let t = 0; t < 0.6 && !r.error; t += dt) r.tick(dt, 1e9);
    ok(!r.error, `frames of ${dt} s: ${r.error?.message}`);
    ok(Object.values(r.wires()).some((i) => Math.abs(i) > 1e-3), `frames of ${dt} s: no current anywhere`);
  }
});
