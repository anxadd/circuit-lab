// The moving dots must show the solved currents, so check them against KCL.
import { wireFlow, voltageColour } from '../editor/flow.js';
import { EXAMPLES } from '../editor/examples.js';
import { toNetlist } from '../editor/document.js';
import { pinsOf, key } from '../editor/geometry.js';
import { solveDC } from '../engine/index.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { test, ok, near } from './kit.js';
const get = (name) => { const d = EXAMPLES.map((e) => e.build()).find((x) => x.name === name); const r = solveDC(toNetlist(d, LIB).netlist, LIB); return { d, r, i: wireFlow(d, LIB)(r.parts) }; };

test('Live view', 'Currents in the wires obey KCL at every junction and pin, in every example with a DC answer', () => {
  let checked = 0;
  for (const e of EXAMPLES) {
    const d = e.build(); if (d.kind === 'logic') continue;
    let r; try { r = solveDC(toNetlist(d, LIB).netlist, LIB); } catch (x) { if (x.name === 'SolveError') continue; throw x; }
    const i = wireFlow(d, LIB)(r.parts), sum = new Map(), grounds = new Set(), add = (k, v) => sum.set(k, (sum.get(k) || 0) + v), top = Math.max(...Object.values(r.parts).flatMap((p) => p.pinI.map(Math.abs)));
    d.wires.forEach((w, k) => { add(key(...w[0]), -i[k]); add(key(...w.at(-1)), i[k]); });
    for (const p of d.parts) pinsOf(p, LIB[p.type]).forEach((q, k) => { if (LIB[p.type].isGround) grounds.add(key(...q)); else add(key(...q), -(r.parts[p.id]?.pinI[k] || 0)); });
    for (const [k, v] of sum) if (!grounds.has(k)) { checked++; ok(Math.abs(v) <= 1e-9 * top + 1e-15, `${d.name} at ${k}: ${v} A unaccounted for`); }
  }
  ok(checked > 100, `only ${checked} points`);
});
test('Live view', 'Direction is right: out of the battery’s + end, through each ammeter from + to −', () => {
  const { d, r, i } = get('KCL lab'), k = d.wires.findIndex((w) => key(...w[0]) === '0,-2' || key(...w.at(-1)) === '0,-2'), out = key(...d.wires[k][0]) === '0,-2' ? i[k] : -i[k];
  near(out, r.parts.AM1.i, 1e-9); ok(out > 0, 'backwards');
});
test('Live view', 'Wire colour tells above, below and at ground apart', () => { const c = (v) => voltageColour(v, 10, true); ok(new Set([c(10), c(0), c(-10), c(3)]).size === 4 && c(0) === voltageColour(0, 0, true), 'same colour'); });
