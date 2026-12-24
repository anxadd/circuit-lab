// The console's needles and rolling digits: they must show the solved values.
import { test, ok, near } from './kit.js';
import { fullScale, rolled, powerOf } from '../bench/room.js';
import { PARTS } from '../bench/parts/index.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { EXAMPLES } from '../bench/examples.js';
import { Runner } from '../bench/runner.js';
const G = 'Console gauges', back = (r) => { const pre = { M: 1e6, k: 1e3, m: 1e-3, µ: 1e-6, n: 1e-9 }, u = r.unit.length > 1 ? pre[r.unit[0]] : 1; return Number(`${r.digits.slice(0, r.point + 1)}.${r.digits.slice(r.point + 1)}`) * u; };

test(G, 'Rolling digits read back as the value, across 13 powers of ten', () => { for (let e = -8; e <= 5; e++) for (const m of [1, 1.0004, 2.84, 3.3333, 9.9994, 9.99996]) { const x = m * 10 ** e, r = rolled(x, 'V'); ok(/^\d{4}$/.test(r.digits), `${x}: ${r.digits}`); near(back(r), x, 6e-4, `${x} shows ${r.digits} ${r.point} ${r.unit}`); } ok(rolled(0, 'A').digits === '0000' && rolled(-2.5, 'V').digits === '2500'); });
test(G, 'A needle’s range always holds the value and never wastes most of the dial', () => { for (let e = -9; e <= 4; e++) for (let m = 1; m < 10; m += 0.37) { const x = m * 10 ** e, f = fullScale(x); ok(f >= x && x >= f * 0.17, `${x} on ${f}`); ok([1, 2, 5].includes(Number(f.toExponential()[0])), `${f}`); } ok(fullScale(4, 5) === 5 && fullScale(5.1, 5) === 10 && fullScale(0, 5) === 5, 'keeps its range until it has to change'); });
test(G, 'Power on the gauges adds up: what the supply gives, the parts use', () => {
  for (const name of ['KCL lab', 'KVL lab']) { const d = EXAMPLES.find((e) => e.name === name).build(), r = new Runner(PARTS, LIB); r.update(d); r.tick(0.05, 1e9); const p = (q) => powerOf(q, PARTS[q.type], r.results, (k) => r.volts(`${q.id}:${k}`)); let used = 0, given = 0; for (const q of d.items) if (q.type !== 'board') { const w = Math.abs(p(q).w); q.type === 'supply' ? (given += w) : (used += w); } near(used, given, 1e-3, name); }
});
test(G, 'Every part gives sensible numbers, and an idle supply shows its set voltage', () => {
  for (const e of EXAMPLES) { const d = e.build(), r = new Runner(PARTS, LIB); r.update(d); r.tick(0.05, 1e9); for (const q of d.items) if (q.type !== 'board') { const x = powerOf(q, PARTS[q.type], r.results, (k) => r.volts(`${q.id}:${k}`)); ok([x.v, x.i, x.w].every(Number.isFinite), `${e.name} ${q.id}`); } }
  const q = { id: 'PS1', type: 'supply', params: { on: '1', v: 7, limit: 1 } }, none = () => null; ok(powerOf(q, PARTS.supply, {}, none).v === 7 && powerOf({ ...q, params: { ...q.params, on: '0' } }, PARTS.supply, {}, none).v === 0);
});
