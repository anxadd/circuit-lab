// Real-world parts and the percentage error tables.
import { test, ok, near } from './kit.js';
import { luck, actual, realBench, tolerance } from '../bench/real.js';
import { compare, typed, typedText } from '../output/report.js';
import { readDoc, rename } from '../editor/document.js';
import { LIBRARY } from '../parts/index.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { PARTS } from '../bench/parts/index.js';
import { EXAMPLES } from '../bench/examples.js';
import { Runner } from '../bench/runner.js';
import { toSchematic } from '../bench/schematic.js';
import * as M from '../bench/model.js';
const G = 'Real-world parts', ex = (n) => EXAMPLES.find((e) => e.name === n).build(), run = (d) => { const r = new Runner(PARTS, LIB); r.update(d); if (r.error) throw r.error; r.tick(0.05, 1e9); return r; };

test(G, 'Off by default, and off means exactly the old results', () => { const d = ex('KCL lab'); ok(!d.real && realBench(d) === d); const a = run(d).results, b = run({ ...d, real: undefined }).results; ok(a.M1.i === b.M1.i); });
test(G, 'Every part stays inside its tolerance, averages out, and doesn’t change by itself', () => {
  for (const [params, tol] of [[{ r: 1000 }, 0.05], [{ r: 323.3 }, 0.01]]) { let sum = 0, most = 0; for (let s = 1; s <= 3000; s++) { const e = actual({ id: 'R1', type: 'resistor', params }, s) / params.r - 1; ok(Math.abs(e) <= tol, `${e}`); sum += e; most = Math.max(most, Math.abs(e)); } ok(Math.abs(sum / 3000) < tol * 0.04, `bias ${sum / 3000}`); ok(most > tol * 0.8, `spread ${most}`); }
  ok(luck(7, 'R1', 'r') === luck(7, 'R1', 'r') && luck(7, 'R1', 'r') !== luck(7, 'R2', 'r') && luck(7, 'R1', 'r') !== luck(8, 'R1', 'r')); ok(tolerance({ type: 'led', params: {} }) === null);
});
test(G, 'KCL lab with real parts: close to theory, not exact, and only the meters break the law', () => {
  const d = { ...ex('KCL lab'), real: 42 }, t = run(ex('KCL lab')), r = run(d); let differs = 0; for (let k = 1; k <= 5; k++) { const e = Math.abs(r.results[`M${k}`].i / t.results[`M${k}`].i - 1); ok(e < 0.035, `M${k} ${e}`); if (e > 1e-5) differs++; } ok(differs === 5, `${differs}`);
  const at = (id) => r.sim.now().parts[id].i; near(at('M1'), at('M2') + at('M3'), 1e-9, 'the circuit itself still obeys KCL'); ok(Math.abs(r.results.M1.i - r.results.M2.i - r.results.M3.i) > 1e-7, 'the meters don’t quite');
});
test(G, 'The setting is saved with the bench, and nonsense is dropped', () => { const d = { ...ex('KCL lab'), real: 42 }; ok(M.readBench(JSON.parse(JSON.stringify(d)), PARTS).real === 42); for (const x of [-1, 1.5, 'a', null]) ok(!M.readBench({ ...JSON.parse(JSON.stringify(d)), real: x }, PARTS).real); });
test(G, 'The schematic keeps the labels, not the real values', () => { const d = { ...ex('KCL lab'), real: 42 }, r = run(d), { doc } = toSchematic(d, PARTS, LIB, r.results, (p) => r.volts(p)); ok(doc.parts.find((p) => p.id === 'R1').params.r === 323.3); });
test(G, 'Percentage error, by hand', () => {
  const c = compare([[2, 4], [0.01, 0]], [[2.1, 3.9], [0.00995, null]], [{ head: 'V1' }, { head: 'I1' }], ['V', 'A'], [6, 8]); ok(JSON.stringify(c.errors.rows) === '[["6 V","5.00%","0.50%"],["8 V","2.50%","–"]]', JSON.stringify(c.errors.rows)); ok(c.theory.rows[0][1] === '2.00 V' && c.theory.rows[0][2] === '10.0 mA', JSON.stringify(c.theory.rows));
  ok(compare([[1]], [[1.5]], [{ head: 'V' }], ['V'], [1]).errors.rows[0][1] === '50.0%');
});
test(G, 'Typed readings: plain numbers, units, and junk', () => {
  for (const [t, u, v] of [['2.84', 'V', 2.84], ['13.1', 'A', 0.0131], ['13.1 mA', 'A', 0.0131], ['0.5A', 'A', 0.5], ['−3', 'V', -3], ['250mV', 'V', 0.25], ['', 'V', null], ['abc', 'V', null], ['1.2.3', 'A', null]]) { const g = typed(t, u); ok(v == null ? g == null : Math.abs(g - v) < 1e-12, `${t} ${u}: ${g}`); }
  ok(typedText('2.84', 'V') === '2.84 V' && typedText('13.10', 'A') === '13.10 mA' && typedText('13.1mA', 'A') === '13.1 mA' && typedText('-3', 'V') === '−3 V');
});
test(G, 'Readings survive saving and renaming, and damaged ones are dropped', () => {
  const d = ex('KCL lab'), r = run(d), { doc } = toSchematic(d, PARTS, LIB, r.results, (p) => r.volts(p)); Object.assign(doc.report, { from: 'own', compare: true, own: { 'AM1:p0': ['1', '2'], 'ZZ:p0': ['3'], 'AM2:p0': 'x' }, bench: { supply: [10, 'x'], raw: { 'AM1:p0': [1, null] }, theory: {} } });
  const back = readDoc(JSON.parse(JSON.stringify(doc)), LIBRARY); ok(JSON.stringify(back.report.own) === '{"AM1:p0":["1","2"]}' && back.report.from === 'own' && back.report.compare === true && back.report.bench.supply[1] === null, JSON.stringify(back.report)); const n = rename(back, 'AM1', 'AX1', LIBRARY).doc || rename(back, 'AM1', 'AX1', LIBRARY); ok(n.report.own['AX1:p0'], JSON.stringify(n.report)); ok(back.report.own['AM1:p0'], 'the old copy is untouched');
});
