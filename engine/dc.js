// DC: everything has settled. Capacitors are open, inductors are wires.
import { Circuit } from './circuit.js';
import { checkWiring } from './checks.js';
import { Stamper, solvePoint, pinCurrents } from './solve.js';

export function snapshot(s) {
  const nodes = { 0: 0 }, parts = {};
  s.c.nodeNames.forEach((n, i) => { nodes[n] = s.x[i]; });
  for (const p of s.c.parts) {
    const i = pinCurrents(s, p);
    const v = p.pins.map((n) => (n < 0 ? 0 : s.x[n]));
    parts[p.id] = {
      v: v.length > 1 ? v[0] - v[1] : v[0],
      i: i[0],
      power: v.reduce((sum, u, k) => sum + u * i[k], 0), // positive: absorbs
      pinV: v, pinI: i, wired: p.wired,
    };
  }
  return { nodes, parts };
}

export function solveDC(netlist, library) {
  const c = new Circuit(netlist, library);
  checkWiring(c, 'dc');
  const s = new Stamper(c);
  solvePoint(s);
  const notes = [...c.notes];
  for (const p of c.parts) {
    const n = p.def.dcNote?.(p.params);
    if (n) notes.push(`${p.id} ${n}`);
  }
  return { kind: 'dc', ...snapshot(s), notes };
}
