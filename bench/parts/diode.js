import { axial, cyl, plastic, metal } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'diode', name: 'Diode', prefix: 'D', group: 'Semiconductors', about: 'One way only; the band is the − end', bendy: true, span: 4, ends: ['anode', 'cathode (band)'],
  params: [{ key: 'model', label: 'Type', choices: [['1N4007', '1N4007, 1 A'], ['1N4148', '1N4148, 200 mA'], ['1N5819', '1N5819 Schottky, 1 A, small drop']], default: '1N4007' }],
  label: (p) => p.model,
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'diode', params: { model: q.params.model }, nodes: [n(0), n(1)] }]),
  build(q, feet) {
    const small = q.params.model === '1N4148', { group, body } = axial(feet, small ? 0.4 : 0.6, small ? 1.7 : 2.1), r = small ? 0.36 : 0.52, l = small ? 1.6 : 2.05;
    const b = cyl(r, r, l, small ? plastic('#D2582A', 0.12, { transmission: 0, clearcoat: 1 }) : plastic('#17181B', 0.5), 0, 0, 0), s = cyl(r * 1.02, r * 1.02, 0.28, small ? plastic('#111', 0.4) : metal('#D7DBE1', 0.4), l * 0.32, 0, 0);
    b.rotation.z = s.rotation.z = Math.PI / 2; body.add(b, s); return group;
  },
  stress(q, r) { const i = r[q.id]?.i, top = q.params.model === '1N4148' ? 0.2 : 1; return i == null ? null : { level: Math.abs(i) / top, slow: 1, why: `${format(Math.abs(i), 'A', 3)} went through it, and it's rated for ${format(top, 'A')}` }; },
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : []),
};
