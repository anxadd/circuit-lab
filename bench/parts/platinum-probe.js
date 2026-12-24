import { standing, cyl, metal } from '../kit.js';
import { ohms } from '../../parts/platinum-sensor.js';

export default {
  type: 'rtd', name: 'Platinum sensor', prefix: 'RT', group: 'Sensors', about: 'Pt100: 100 Ω at 0 °C, 138.5 Ω at 100 °C', bendy: true, span: 2, params: [{ key: 't', label: 'Temperature', unit: '°C', default: 25, min: -50, max: 400, slide: true }], label: (p) => `${p.t} °C`,
  circuit: (q, n) => [{ id: q.id, type: 'platinum-sensor', params: { t: q.params.t }, nodes: [n(0), n(1)] }], build(q, feet) { const { group, body } = standing(feet, 1.5, 0.8); body.add(cyl(0.55, 0.55, 3.4, metal('#C9CED6', 0.25), 0, 1.6, 0)); return group; },
  readout: (q, r) => [['Resistance', ohms({ r0: 100, t: q.params.t }), 'Ω'], ...(r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : [])],
};
