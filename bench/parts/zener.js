import { axial, cyl, plastic } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'zener', name: 'Zener diode', prefix: 'DZ', group: 'Semiconductors', about: 'Holds a fixed voltage backwards', bendy: true, span: 4, ends: ['anode', 'cathode (band)'],
  params: [{ key: 'vz', label: 'Zener voltage', unit: 'V', default: 5.1, min: 1.8, max: 200, quick: [3.3, 5.1, 9.1, 12] }],
  label: (p) => format(p.vz, 'V'),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'zener', params: { vz: q.params.vz, iz: 0.005 }, nodes: [n(0), n(1)] }]),
  build(q, feet) { const { group, body } = axial(feet, 0.42, 1.8), b = cyl(0.4, 0.4, 1.7, plastic('#C9662F', 0.12, { clearcoat: 1 })), s = cyl(0.41, 0.41, 0.26, plastic('#15161A', 0.4), 0.55, 0, 0); b.rotation.z = s.rotation.z = Math.PI / 2; body.add(b, s); return group; },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].power) / 0.5, slow: 1.5, why: `it had to burn ${format(Math.abs(r[q.id].power), 'W', 3)}, and it's rated for 500 mW` } : null),
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : []),
};
