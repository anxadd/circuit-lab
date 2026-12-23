import { box, plastic, metal, tube, tin, T } from '../kit.js';

export default {
  type: 'switch', name: 'Slide switch', prefix: 'SW', group: 'Inputs', about: 'Middle leg joins one side or the other', plugs: true,
  params: [{ key: 'side', label: 'Middle joins', choices: [['1', 'Left leg'], ['3', 'Right leg']], default: '1' }], label: () => '',
  pins: () => [{ x: -1, z: 0, name: 'left' }, { x: 0, z: 0, name: 'middle' }, { x: 1, z: 0, name: 'right' }],
  circuit: (q, n) => [{ id: q.id, type: 'resistor', params: { r: 0.05 }, nodes: [n(1), n(q.params.side === '1' ? 0 : 2)] }],
  build(q, feet, base) { const g = new T.Group(); for (const x of [-1, 0, 1]) g.add(tube([[x, base > 1 ? -1 : 0.1, 0], [x, 0.7, 0]], 0.12, tin())); g.add(box(3.5, 1.5, 1.7, 0.1, metal('#B9BEC6', 0.4), 0, 1.2, 0), box(1.9, 0.12, 0.8, 0, plastic('#101216', 0.8), 0, 1.96, 0)); const s = box(0.7, 1.2, 0.65, 0.08, plastic('#15171C', 0.5), 0, 2.5, 0); s.userData.control = { tap: (p) => ({ side: p.side === '1' ? '3' : '1' }) }; g.add(s); g.userData.s = s; return g; },
  live(g, r, q) { const to = q.params.side === '1' ? -0.5 : 0.5; g.userData.s.position.x += (to - g.userData.s.position.x) * 0.4; },
  readout: (q, r) => (r[q.id] ? [['Current', r[q.id].i, 'A']] : []),
};
