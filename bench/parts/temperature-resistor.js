import { standing, mesh, plastic, T } from '../kit.js';
import { format } from '../../parts/units.js';

const ohms = (p) => p.r25 * Math.exp(3950 * (1 / (p.t + 273.15) - 1 / 298.15));
export default {
  type: 'ntc', name: 'Thermistor', prefix: 'TH', group: 'Inputs', about: 'Less resistance when hot', bendy: true, span: 2,
  params: [{ key: 't', label: 'Temperature', unit: '°C', default: 25, min: -20, max: 120, slide: true }, { key: 'r25', label: 'Resistance at 25 °C', unit: 'Ω', default: 10000, positive: true, min: 10, quick: [1000, 10000, 100000] }], label: (p) => format(ohms(p), 'Ω', 3),
  circuit: (q, n) => [{ id: q.id, type: 'resistor', params: { r: ohms(q.params) }, nodes: [n(0), n(1)] }],
  build(q, feet) { const { group, body } = standing(feet, 1.5, 0.9), b = mesh(new T.SphereGeometry(0.75, 24, 16), plastic('#1E2B24', 0.3), 0, 0.5, 0); b.scale.set(1, 1, 0.6); body.add(b); return group; },
  readout: (q, r) => [['Resistance', ohms(q.params), 'Ω'], ...(r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : [])],
};
