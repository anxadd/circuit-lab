// DC: everything has settled. Capacitors are open, inductors are wires.
import { Circuit } from './circuit.js';
import { checkWiring } from './checks.js';
import { Stamper, solvePoint, pinCurrents } from './solve.js';
import { checkRests } from './stability.js';
import { SolveError } from './errors.js';

// The voltage and current that stand for a part in tables. Two-pin parts don't
// need to say; others give main: {v: [pin, pin], i: pin}.
export const mainOf = (def) => def.main || { v: def.pins.length > 1 ? [0, 1] : [0], i: 0 };
export const extrasOf = (s, p) => { s.part = p; return p.def.extras ? p.def.extras(s, p.params) : undefined; };

// Warns when a part carries more than its rated current.
export function ratingNotes(c, parts) {
  const out = [];
  for (const p of c.parts) {
    const r = p.def.rating?.(p.params);
    if (!r) continue;
    const i = parts[p.id].i, top = typeof i === 'number' ? Math.abs(i) : i.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    if (top > r.amps) out.push(`${p.id} carries ${Number((top * 1000).toPrecision(3))} mA, but it is rated for about ${r.amps * 1000} mA. ${r.hint}`);
  }
  return out;
}

export function snapshot(s) {
  const nodes = { 0: 0 }, parts = {};
  s.c.nodeNames.forEach((n, i) => { nodes[n] = s.x[i]; });
  for (const p of s.c.parts) {
    const i = pinCurrents(s, p);
    const v = p.pins.map((n) => (n < 0 ? 0 : s.x[n]));
    const main = mainOf(p.def), [a, b] = main.v;
    parts[p.id] = {
      v: v[a] - (b == null ? 0 : v[b]),
      i: i[main.i],
      power: v.reduce((sum, u, k) => sum + u * i[k], 0), // positive: absorbs
      pinV: v, pinI: i, wired: p.wired, extra: extrasOf(s, p),
    };
  }
  return { nodes, parts };
}

// Checks, solves, and checks that the answer is one the circuit would rest at.
export function settle(s) {
  checkWiring(s.c, 'dc');
  solvePoint(s);
  checkRests(s);
}
export function operatingPoint(c) {
  const s = new Stamper(c);
  settle(s);
  return s;
}

export function solveDC(netlist, library) {
  const c = new Circuit(netlist, library);
  const s = operatingPoint(c);
  const notes = [...c.notes];
  for (const p of c.parts) {
    const n = p.def.dcNote?.(p.params);
    if (n) notes.push(`${p.id} ${n}`);
  }
  const snap = snapshot(s);
  for (const p of c.parts) {
    const why = p.def.outOfRange?.(p.params, snap.parts[p.id]);
    if (why) throw new SolveError('out-of-range', `${p.id} ${why}`, [p.id]);
  }
  return { kind: 'dc', ...snap, notes: [...notes, ...ratingNotes(c, snap.parts)] };
}
