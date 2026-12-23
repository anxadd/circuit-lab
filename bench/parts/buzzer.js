import { cyl, plastic, tube, tin, T } from '../kit.js';

export default {
  type: 'buzzer', name: 'Buzzer', prefix: 'BZ', group: 'Outputs', about: 'Beeps above about 3 V. Turn your sound on', plugs: true, params: [], label: () => '',
  pins: () => [{ x: -1.5, z: 0, name: '+' }, { x: 1.5, z: 0, name: '−' }],
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'resistor', params: { r: 200 }, nodes: [n(0), n(1)] }]),
  build(q, feet, base) { const g = new T.Group(); for (const x of [-1.5, 1.5]) g.add(tube([[x, base > 1 ? -1.2 : 0.1, 0], [x, 0.6, 0]], 0.12, tin())); g.add(cyl(2.35, 2.35, 3.6, plastic('#19191A', 0.5), 0, 2.2, 0, 40), cyl(0.5, 0.5, 0.05, plastic('#050505', 1), 0, 4.02, 0), cyl(0.2, 0.2, 0.05, plastic('#E9E6DF', 0.6), -1.6, 4.02, 0)); return g; },
  tone: (q, r) => { const v = q.broken ? 0 : r[q.id]?.v || 0; return v > 3 ? { f: 2300, level: Math.min(1, (v - 2.5) / 5) } : null; },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].v) / 15, slow: 2, why: 'it had more than 15 V across it' } : null),
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A'], ['Sound', r[q.id].v > 3 ? 'beeping' : 'silent']] : []),
};
