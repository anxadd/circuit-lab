import { axial, cyl, plastic } from '../kit.js';

export default {
  type: 'diac', name: 'DIAC', prefix: 'DI', group: 'Power electronics', about: 'DB3: blocks until 32 V, then lets go', bendy: true, span: 4, params: [], label: () => 'DB3',
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'diac', params: { vbo: 32, dv: 8 }, nodes: [n(0), n(1)] }]),
  build(q, feet) { const { group, body } = axial(feet, 0.4, 1.7), b = cyl(0.38, 0.38, 1.6, plastic(q.broken ? '#2A211B' : '#2F6FA8', 0.15, { clearcoat: 1 }), 0, 0, 0); b.rotation.z = Math.PI / 2; body.add(b); return group; },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].v * r[q.id].i) / 0.15, slow: 2, why: 'it had to burn more than 150 mW. It only suits short pulses' } : null),
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : []),
};
