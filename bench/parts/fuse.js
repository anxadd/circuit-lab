import { axial, cyl, metal, T } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'fuse', name: 'Fuse', prefix: 'F', group: 'Power', about: 'Melts before anything else does', bendy: true, span: 5,
  params: [{ key: 'amps', label: 'Rated for', choices: [[0.1, '100 mA'], [0.25, '250 mA'], [0.5, '500 mA'], [1, '1 A']], default: 0.25 }], label: (p) => format(p.amps, 'A'),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'resistor', params: { r: 0.05 / q.params.amps }, nodes: [n(0), n(1)] }]),
  build(q, feet) { const { group, body } = axial(feet, 0.7, 3.4), glass = new T.MeshStandardMaterial({ color: q.broken ? '#4A3A30' : '#DDE6E4', transparent: true, opacity: 0.35, roughness: 0.05 }), add = (o) => { o.rotation.z = Math.PI / 2; body.add(o); }; add(cyl(0.58, 0.58, 3.2, glass)); for (const x of [-1.35, 1.35]) add(cyl(0.64, 0.64, 0.8, metal('#C9C6BE', 0.3), x, 0, 0)); if (!q.broken) add(cyl(0.05, 0.05, 2, metal('#C9C6BE', 0.3))); return group; },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].i) / q.params.amps / 1.2, slow: 0.4, why: `${format(Math.abs(r[q.id].i), 'A', 3)} went through it, and it's rated for ${format(q.params.amps, 'A')}`, fuse: true } : null), death: 'fuse',
  readout: (q, r) => (r[q.id] ? [['Current', r[q.id].i, 'A']] : []),
};
