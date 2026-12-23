import { box, cyl, knob, tube, tin, plastic, metal, T } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'pot', name: 'Potentiometer', prefix: 'POT', group: 'Inputs', about: 'Drag the knob to turn it', plugs: true,
  params: [{ key: 'pos', label: 'Turned to', unit: '%', default: 50, min: 0, max: 100, slide: true }, { key: 'r', label: 'Resistance', unit: 'Ω', default: 10000, positive: true, min: 1, quick: [1000, 10000, 100000] }],
  label: (p) => `${format(p.r, 'Ω')} at ${Math.round(p.pos)}%`,
  pins: () => [{ x: -2, z: 0, name: 'end 1' }, { x: 0, z: 0, name: 'wiper' }, { x: 2, z: 0, name: 'end 2' }],
  circuit: (q, n) => [{ id: q.id, type: 'potentiometer', params: { r: q.params.r, pos: q.params.pos }, nodes: [n(0), n(2), n(1)] }],
  build(q, feet, base) {
    const g = new T.Group(); for (const x of [-2, 0, 2]) g.add(tube([[x, base > 1 ? -1.2 : 0.2, 0], [x, 1.1, 0], [x, 1.2, -1]], 0.13, tin()));
    g.add(box(6.2, 1.9, 5.6, 0.3, plastic('#1F5FA8', 0.45), 0, 2, -2.6), cyl(2.75, 2.75, 0.5, metal('#B9BEC6', 0.35), 0, 3.1, -2.6));
    const k = knob(1.9, 1.9, '#1C1F26'); k.position.set(0, 3.3, -2.6); k.userData.control = { drag: 'pos', per: 0.7 }; g.add(k); g.userData.knob = k; k.rotation.y = -(q.params.pos / 100 - 0.5) * 4.7; return g;
  },
  live(g, r, q) { g.userData.knob.rotation.y = -(q.params.pos / 100 - 0.5) * 4.7; },
  readout: (q, r) => (r[q.id] ? [['Wiper to end 1', r[q.id].pinV[2] - r[q.id].pinV[0], 'V'], ['Wiper to end 2', r[q.id].pinV[2] - r[q.id].pinV[1], 'V']] : []),
};
