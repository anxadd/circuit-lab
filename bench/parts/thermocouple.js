import { standing, ball, tube, metal, plastic } from '../kit.js';
import { emf } from '../../parts/thermocouple.js';

export default {
  type: 'thermocouple', name: 'Thermocouple', prefix: 'TC', group: 'Sensors', about: 'Type K: two metals, a few millivolts', bendy: true, span: 2, ends: ['+ (yellow)', '− (red)'],
  params: [{ key: 't', label: 'Hot end', unit: '°C', default: 100, min: 0, max: 1200, slide: true }, { key: 'cold', label: 'Cold end', unit: '°C', default: 25, min: 0, max: 60, slide: true }], label: (p) => `${p.t} °C`,
  circuit: (q, n) => [{ id: q.id, type: 'thermocouple', params: { t: q.params.t, cold: q.params.cold }, nodes: [n(0), n(1)] }],
  build(q, feet) { const { group, body } = standing(feet, 1.5, 0.9); body.add(tube([[-0.45, 0, 0], [-0.3, 2.5, 0], [0, 5, 0]], 0.13, plastic('#E8C22B', 0.5), 12), tube([[0.45, 0, 0], [0.3, 2.5, 0], [0, 5, 0]], 0.13, plastic('#C23527', 0.5), 12), ball(0.32, metal('#A9ADB4', 0.4), 0, 5.1, 0)); return group; }, readout: (q, r) => [['Makes', emf(q.params), 'V'], ...(r[q.id] ? [['At its ends', r[q.id].v, 'V']] : [])],
};
