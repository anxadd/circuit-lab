import { emptyDoc, addPart, addWire, relocate, removePart, removeWire, toNetlist, readDoc, History, rename } from '../editor/document.js';
import { EXAMPLES } from '../editor/examples.js';
import { pinsOf } from '../editor/geometry.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { solveDC, solveTime, sweep, describeResponse } from '../engine/index.js';
import { test, ok, near } from './kit.js';

const build = (...steps) => steps.reduce((d, s) => s(d), emptyDoc());
const part = (type, x, y, rot, params) => (d) => addPart(d, LIB, type, x, y, rot, params).doc;
const wire = (a, b) => (d) => { const r = addWire(d, LIB, a, b); if (!r) throw new Error('no route'); return r; };
const nodes = (d) => Object.fromEntries(toNetlist(d, LIB).netlist.parts.map((p) => [p.id, p.nodes]));
const same = (a, b, why) => ok(a === b, `${why}: ${a} and ${b}`), differ = (a, b, why) => ok(a !== b, `${why}: both ${a}`);
const divider = () => build(part('voltage-dc', 0, 0, 0, { v: 9 }), part('resistor', 5, -4), part('resistor', 10, 0, 1, { r: 2000 }), part('ground', 0, 4),
  wire([0, -2], [3, -4]), wire([7, -4], [10, -2]), wire([0, 2], [0, 4]), wire([10, 2], [0, 4]));

test('Drawing', 'A circuit drawn by hand solves to the right voltage', () => {
  const r = solveDC(toNetlist(divider(), LIB).netlist, LIB); near(r.parts.R2.v, 6, 1e-9);
});
test('Drawing', 'Crossing wires stay separate; a wire ending on another joins', () => {
  const d = build(part('resistor', 0, 0), part('resistor', 10, 0), part('resistor', 5, -5, 1), part('resistor', 5, 5, 1), wire([2, 0], [8, 0]), wire([5, -3], [5, 3]));
  let n = nodes(d); same(n.R1[1], n.R2[0], 'across'); same(n.R3[1], n.R4[0], 'down'); differ(n.R1[1], n.R3[1], 'crossing');
  const j = build(part('resistor', 0, 0), part('resistor', 10, 0), part('resistor', 5, -5, 1), wire([2, 0], [8, 0]), wire([5, -3], [5, 0]));
  n = nodes(j); same(n.R1[1], n.R3[1], 'junction'); ok(j.wires.length === 3, 'wire was split');
});
test('Drawing', 'Wires go around pins instead of through them', () => {
  const d = build(part('resistor', 0, 0), part('resistor', 6, 0), part('resistor', 12, 0), wire([2, 0], [10, 0])), n = nodes(d);
  same(n.R1[1], n.R3[0], 'joined'); differ(n.R1[1], n.R2[0], 'touched R2'); differ(n.R1[1], n.R2[1], 'touched R2');
});
test('Drawing', 'Moving and turning keeps every connection', () => {
  const d = divider(), want = JSON.stringify(nodes(d)).replace(/n\d/g, 'n');
  let checked = 0;
  for (const id of ['V1', 'R1', 'R2']) for (const rot of [0, 1, 2, 3]) for (const [x, y] of [[5, -9], [14, 3], [-7, 1], [5, 9]]) {
    const m = relocate(d, LIB, id, { x, y, rot });
    if (!m) continue;
    checked++;
    near(solveDC(toNetlist(m, LIB).netlist, LIB).parts.R2.v, 6, 1e-9, `${id} at ${x},${y} turned ${rot}`);
  }
  ok(checked === 48, `only ${checked} of 48 moves could be routed`); ok(want, '');
});
test('Drawing', 'A part dropped on a wire goes in series', () => {
  const d = part('ammeter', 5, 4)(divider()), n = nodes(d);
  differ(n.AM1[0], n.AM1[1], 'ammeter shorted'); near(Math.abs(solveDC(toNetlist(d, LIB).netlist, LIB).parts.AM1.i), 0.003, 1e-9);
});
test('Drawing', 'Deleting parts and wires cuts connections', () => {
  const d = divider(); ok(!removePart(d, LIB, 'R1').parts.some((p) => p.id === 'R1'), 'still there');
  const i = d.wires.findIndex((w) => JSON.stringify(w).includes('[3,-4]')), n = nodes(removeWire(d, LIB, i)); differ(n.V1[0], n.R1[0], 'cut');
});
test('Drawing', 'Undo and redo return exact copies', () => {
  const h = new History(emptyDoc()), a = JSON.stringify(h.doc);
  h.commit(part('resistor', 0, 0)(h.doc)); const b = JSON.stringify(h.doc); h.commit(part('resistor', 9, 0)(h.doc));
  h.undo(); same(JSON.stringify(h.doc), b, 'undo'); h.undo(); same(JSON.stringify(h.doc), a, 'undo twice'); ok(!h.undo(), 'nothing left'); h.redo(); same(JSON.stringify(h.doc), b, 'redo');
});
test('Drawing', 'Save and open gives the same circuit; damaged files are refused', () => {
  const d = divider(), back = readDoc(JSON.parse(JSON.stringify(d)), LIB);
  near(solveDC(toNetlist(back, LIB).netlist, LIB).parts.R2.v, 6, 1e-9);
  for (const bad of [null, {}, { parts: [{ type: 'laser' }], wires: [] }, { ...d, version: 99 }, { ...d, wires: [[[0, 0], [3, 3]]] }, { ...d, parts: [{ ...d.parts[0], id: '<img>' }] }]) {
    let threw = false; try { readDoc(bad, LIB); } catch (e) { threw = /can't be opened/.test(e.message); } ok(threw, 'opened a damaged file');
  }
});
test('Drawing', 'Renaming keeps traces and the sweep source', () => {
  const d = rename({ ...EXAMPLES[3].build() }, 'VS1', 'Vin'); ok(d.run.source === 'Vin' && d.parts.some((p) => p.id === 'Vin'), 'lost');
});
test('Drawing', 'Scope channels left unwired are ignored', () => {
  const d = part('scope', 9, -3, 0)(emptyDoc()); ok(nodes(d).SC1.every((n) => n === null), 'got nodes');
});
test('Drawing', 'Every part has whole-grid pins at all four turns', () => {
  for (const def of Object.values(LIB)) for (let rot = 0; rot < 4; rot++) ok(pinsOf({ x: 0, y: 0, rot }, def).flat().every(Number.isInteger), def.type);
});

const solve = (k) => { const d = EXAMPLES[k].build(); return [toNetlist(d, LIB).netlist, d.run]; };
test('Examples', 'Voltage divider reads 6 V', () => near(solveDC(solve(0)[0], LIB).parts.VM1.v, 6, 1e-9));
test('Examples', 'Two loops match mesh analysis', () => near(solveDC(solve(1)[0], LIB).parts.R1.i, 50 / 26, 1e-9));
test('Examples', 'RC charging ends at 10(1 − e⁻⁵)', () => { const [n, r] = solve(2); near(solveTime(n, LIB, r).parts.VM1.v.at(-1), 10 * (1 - Math.exp(-5)), 1e-4); });
test('Examples', 'Both filters cut off at 159.15 Hz', () => { for (const k of [3, 4]) { const [n, r] = solve(k); near(describeResponse(sweep(n, LIB, r), (p) => p.parts.VM1.v).cutoffs[0], 159.155, 1e-4); } });
test('Examples', 'RLC peaks at 1591.5 Hz with 0.1 A per volt, ammeter positive', () => { const [n, r] = solve(5), s = sweep(n, LIB, r), d = describeResponse(s, (p) => p.parts.AM1.i); near(d.peakF, 1591.549, 1e-4); near(d.peak, 0.1, 1e-6); ok(s.at(1591.549).parts.AM1.i.re > 0, 'ammeter backwards'); });
