import { standing, cyl, decal, plastic } from '../kit.js';
import { format } from '../../parts/units.js';

// GL5528-style: about 10 kΩ at 10 lux, falling as light^-0.7
export const ohms = (lux) => Math.min(1e6, 10000 * (Math.max(lux, 0.01) / 10) ** -0.7);
export default {
  type: 'ldr', name: 'Light sensor', prefix: 'LDR', group: 'Inputs', about: 'Less resistance in more light', bendy: true, span: 2,
  params: [{ key: 'level', label: 'Brightness', unit: '%', default: 60, min: 0, max: 100, slide: true }], label: (p) => format(ohms(10 ** ((p.level / 100) * 4 - 1)), 'Ω', 3),
  circuit: (q, n) => [{ id: q.id, type: 'resistor', params: { r: ohms(10 ** ((q.params.level / 100) * 4 - 1)) }, nodes: [n(0), n(1)] }],
  build(q, feet) { const { group, body } = standing(feet, 1.6, 1.2); body.add(cyl(1.05, 1.05, 0.7, plastic('#C9BFA6', 0.6), 0, 0.35, 0)); const t = decal(1.9, 1.9, 128, (c) => { c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fillStyle = '#B5442C'; c.fill(); c.strokeStyle = '#E8DEC6'; c.lineWidth = 8; c.beginPath(); for (let k = 0; k < 5; k++) { const y = 28 + k * 18; c[k ? 'lineTo' : 'moveTo'](k % 2 ? 96 : 32, y); c.lineTo(k % 2 ? 32 : 96, y); } c.stroke(); }); t.position.y = 0.72; body.add(t); return group; },
  readout: (q, r) => [['Resistance', ohms(10 ** ((q.params.level / 100) * 4 - 1)), 'Ω'], ...(r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : [])],
};
