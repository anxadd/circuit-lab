import { standing, mesh, cyl, plastic, metal, T } from '../kit.js';

// 75 µA at 1000 lux, about what a BPW34 gives
export default {
  type: 'photodiode', name: 'Photodiode', prefix: 'PD', group: 'Sensors', about: 'Light makes a tiny current', bendy: true, span: 1, ends: ['+ (anode)', '− (cathode)'],
  params: [{ key: 'lux', label: 'Light', unit: 'lx', default: 500, min: 0, max: 100000, quick: [0, 50, 500, 10000] }], label: (p) => `${p.lux} lx`,
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'diode', params: { model: '1N4148' }, nodes: [n(0), n(1)] }, { id: `${q.id}.l`, type: 'current-dc', params: { i: Math.max(1e-9, q.params.lux * 7.5e-8) }, nodes: [n(1), n(0)] }]),
  build(q, feet) { const { group, body } = standing(feet, 1.5, 0.9); body.add(cyl(1, 1, 1.6, metal('#C9B98A', 0.3), 0, 0.8, 0), mesh(new T.SphereGeometry(0.8, 24, 12, 0, 7, 0, Math.PI / 2), plastic('#2B3346', 0.1), 0, 1.6, 0)); return group; },
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current out', (r[`${q.id}.l`]?.i || 0) - r[q.id].i, 'A']] : []),
};
