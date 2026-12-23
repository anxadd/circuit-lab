// The parallel resistor stands for the coil's own losses. Without it, pulling a
// wire out of a live coil would need an infinite voltage. With it you get the
// big spike that a real coil gives.
import { axial, mesh, cyl, plastic, metal, T } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'inductor', name: 'Inductor', prefix: 'L', group: 'Basics', about: 'Resists changes in current', bendy: true, span: 4,
  params: [{ key: 'l', label: 'Inductance', unit: 'H', default: 0.01, positive: true, min: 1e-9, quick: [1e-5, 1e-4, 1e-3, 1e-2, 1e-1] }],
  label: (p) => format(p.l, 'H'),
  circuit: (q, n) => [{ id: q.id, type: 'inductor', params: { l: q.params.l, i0: 0 }, nodes: [n(0), `${q.id}.in`] }, { id: `${q.id}.r`, type: 'resistor', params: { r: 0.5 }, nodes: [`${q.id}.in`, n(1)] }, { id: `${q.id}.p`, type: 'resistor', params: { r: 22000 }, nodes: [n(0), n(1)] }],
  build(q, feet) { const { group, body } = axial(feet, 1, 2.6), core = cyl(0.55, 0.55, 2.5, plastic('#2B2B30', 0.8), 0, 0, 0); core.rotation.z = Math.PI / 2; body.add(core); for (let k = 0; k < 11; k++) { const ring = mesh(new T.TorusGeometry(0.64, 0.1, 8, 26), metal('#C96F2E', 0.3), -1 + k * 0.2, 0, 0); ring.rotation.y = Math.PI / 2; body.add(ring); } return group; },
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : []),
};
