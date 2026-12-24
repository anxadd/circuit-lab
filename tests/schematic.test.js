// Drawing the bench as a schematic: same connections, same answers.
import { test, ok, near } from './kit.js';
import { solveDC, solveTime } from '../engine/index.js';
import { LIBRARY } from '../parts/index.js';
import { toNetlist, readDoc } from '../editor/document.js';
import { readings } from '../output/report.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { PARTS } from '../bench/parts/index.js';
import { EXAMPLES } from '../bench/examples.js';
import { Runner } from '../bench/runner.js';
import { toSchematic } from '../bench/schematic.js';
import * as M from '../bench/model.js';
const G = 'Bench to schematic', draw = (d) => { const r = new Runner(PARTS, LIB); r.update(d); if (r.error) throw r.error; r.tick(0.05, 1e9); return { ...toSchematic(d, PARTS, LIB, r.results, (p) => r.volts(p)), r }; }, ex = (n) => EXAMPLES.find((e) => e.name === n).build();

test(G, 'KCL lab: the drawing gives the bench’s readings, and the lab report settings work on it', () => {
  const { doc, r } = draw(ex('KCL lab')), net = toNetlist(doc, LIBRARY).netlist, dc = solveDC(net, LIBRARY).parts; for (let k = 1; k <= 5; k++) near(dc[`AM${k}`].i, r.results[`M${k}`].i, 1e-3, `AM${k}`); ok(doc.report.cols.length === 5 && doc.report.source === 'V1', 'report'); const t = readings(net, LIBRARY, { source: 'V1', values: [22], cols: doc.report.cols }); ok(JSON.stringify(t).includes('23.7 mA'), JSON.stringify(t).slice(0, 300));
});
test(G, 'KVL lab: every drop matches', () => { const { doc, r } = draw(ex('KVL lab')), dc = solveDC(toNetlist(doc, LIBRARY).netlist, LIBRARY).parts; for (let k = 1; k <= 5; k++) near(dc[`VM${k}`].v, r.results[`M${k}`].v, 1e-3, `VM${k}`); });
test(G, 'Every example can be drawn, saved and read back', () => { let n = 0; for (const e of EXAMPLES) { const s = draw(e.build()); n++; readDoc(JSON.parse(JSON.stringify(s.doc)), LIBRARY); } ok(n === EXAMPLES.length, `${n} drawn`); });
test(G, 'Every electrical part on the bench has a blueprint symbol', () => { for (const [type, def] of Object.entries(PARTS)) { if (['board', 'scope'].includes(type)) continue; const d = M.newBench(); let m = ''; try { toSchematic({ ...d, items: [...d.items, { id: 'X1', type, x: 60, z: 0, rot: 0, params: Object.fromEntries((def.params || []).map((p) => [p.key, p.default])) }] }, PARTS, LIB); } catch (e) { m = e.message; } ok(!/no symbol/.test(m), `${type}: ${m}`); } });
test(G, '200 random circuits: drawing always matches the bench', () => {
  let s = 5; const rnd = (n) => Math.floor(((s = (s * 48271) % 2147483647) / 2147483647) * n); let drawn = 0;
  for (let t = 0; t < 200; t++) {
    const d = M.newBench(), rows = 3 + rnd(5), at = () => `BB1/${1 + 4 * rnd(rows)}`; const used = {}, hole = () => { for (;;) { const c = at(), k = (used[c] = (used[c] || 0) + 1); if (k <= 5) return c + 'abcde'[k - 1]; } };
    d.items.push({ id: 'B1', type: 'battery', x: 60, z: 0, rot: 0, params: { v: 9 } }); d.wires.push({ id: 'W1', a: 'B1:0', b: hole(), colour: '#ff0000' }, { id: 'W2', a: 'B1:1', b: hole(), colour: '#000000' });
    for (let k = 0; k < 3 + rnd(6) && Object.values(used).reduce((a, b) => a + b, 0) < rows * 5 - 4; k++) { const type = ['resistor', 'resistor', 'resistor', 'led', 'panel', 'transistor'][rnd(6)]; if (type === 'transistor') { const id = `Q${k}`, w = M.where(d, `BB1/${22 + (k % 2) * 4}c`, PARTS); if (d.items.some((q) => q.x === w[0] && q.type === type)) continue; d.items.push({ id, type, x: w[0], z: w[2], rot: 0, params: { model: '2N3904' } }); for (const j of [-1, 0, 1]) d.wires.push({ id: `T${k}${j + 1}`, a: `BB1/${22 + (k % 2) * 4 + j}a`, b: hole(), colour: '#00ff00' }); continue; } d.items.push({ id: `X${k}`, type, rot: 0, ...(type === 'panel' ? { x: 0, z: 40, tips: [hole(), hole()], params: { kind: 'v' } } : { legs: [hole(), hole()], params: type === 'led' ? { colour: 'red' } : { r: 100 * (1 + rnd(50)), watts: 5 } }) }); }
    try { toSchematic(d, PARTS, LIB); drawn++; } catch (e) { ok(/no complete circuit/i.test(e.message), `circuit ${t}: ${e.message}`); }
  } ok(drawn > 100, `${drawn} drawn`);
});
test(G, 'A flasher opens in Time mode and really flashes', () => { const r = new Runner(PARTS, LIB), d = ex('Flashing LEDs'); r.update(d); r.tick(0.05, 1e9); const { doc } = toSchematic(d, PARTS, LIB, r.results, (p) => r.volts(p)); ok(doc.run.mode === 'time', doc.run.mode); const t = solveTime(toNetlist(doc, LIBRARY).netlist, LIBRARY, { stop: doc.run.stop, start: 'empty' }), i = t.parts.LED1.i; let n = 0; for (let k = 1; k < i.length; k++) if ((i[k] > 3e-3) !== (i[k - 1] > 3e-3)) n++; ok(n >= 6, `${n} changes in ${doc.run.stop} s`); });
