import { standing, mesh, plastic, T } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'ceramic', name: 'Ceramic capacitor', prefix: 'C', group: 'Basics', about: 'Small, fits either way', bendy: true, span: 2,
  params: [{ key: 'c', label: 'Capacitance', unit: 'F', default: 1e-7, positive: true, min: 1e-12, quick: [1e-9, 1e-8, 1e-7, 1e-6] }],
  label: (p) => format(p.c, 'F'),
  // A little series resistance, as real ones have
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'capacitor', params: { c: q.params.c, v0: 0 }, nodes: [n(0), `${q.id}.in`] }, { id: `${q.id}.r`, type: 'resistor', params: { r: 0.05 }, nodes: [`${q.id}.in`, n(1)] }]),
  build(q, feet) { const { group, body } = standing(feet, 1.5, 1.4), disc = mesh(new T.SphereGeometry(1.05, 28, 18), plastic('#D98A2B', 0.4), 0, 0.75, 0); disc.scale.set(1, 1, 0.36); body.add(disc); return group; },
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A'], ['Charge', r[q.id].v * q.params.c, 'C']] : []),
};
