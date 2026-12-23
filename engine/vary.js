// Solves DC again and again while one setting of one part changes. Gives diode
// curves, transistor curves and sensor characteristics.
import { solveDC } from './settle.js';
import { SolveError } from './errors.js';

export function vary(netlist, library, { part, param, from, to, count = 101 }) {
  const target = netlist.parts.find((p) => p.id === part), spec = target && library[target.type].params.find((s) => s.key === param);
  if (!spec) throw new SolveError('no-source', 'Pick the part and the setting to change.');
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) throw new SolveError('bad-value', 'The start and end values must be two different numbers.');
  if (!(count >= 2 && count <= 1000)) throw new SolveError('bad-value', 'Use between 2 and 1,000 points.');
  const x = [], points = [], notes = new Set();
  for (let k = 0; k < count; k++) {
    const v = k === count - 1 ? to : from + ((to - from) * k) / (count - 1);
    const at = { parts: netlist.parts.map((p) => (p === target ? { ...p, params: { ...p.params, [param]: v } } : p)) };
    try {
      const r = solveDC(at, library);
      x.push(v); points.push(r);
      for (const n of r.notes) if (!/ carries /.test(n)) notes.add(n);
    } catch (e) {
      if (e.name === 'SolveError') throw new SolveError(e.code, `With ${part} at ${Number(v.toPrecision(5))} ${spec.unit}: ${e.message}`, [...e.parts, part]);
      throw e;
    }
  }
  return { kind: 'vary', x, points, label: `${part} ${spec.label.toLowerCase()}`, unit: spec.unit, notes: [...notes] };
}
