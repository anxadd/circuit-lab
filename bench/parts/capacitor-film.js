import { standing, cyl, metal, plastic, decal, FONT } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'filmcap', name: 'Motor capacitor', prefix: 'C', group: 'AC and three-phase', about: '450 V AC: for motors and power factor', bendy: true, span: 4, params: [{ key: 'c', label: 'Capacitance', unit: 'F', default: 2e-5, positive: true, min: 1e-7, max: 5e-4, quick: [2e-6, 4e-6, 1e-5, 2e-5, 5e-5] }], label: (p) => format(p.c, 'F'),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'capacitor', params: { c: q.params.c, v0: 0 }, nodes: [n(0), `${q.id}.in`] }, { id: `${q.id}.r`, type: 'resistor', params: { r: 0.1 }, nodes: [`${q.id}.in`, n(1)] }]),
  build(q, feet) { const { group, body } = standing(feet, 0.8, 2.4); body.add(cyl(2.3, 2.3, 8, metal('#C9CED6', 0.35), 0, 4.2, 0, 40), cyl(2.36, 2.36, 0.7, plastic('#26272A', 0.5), 0, 0.5, 0, 40)); const t = decal(3.4, 2.6, 260, (c, w, h) => { c.fillStyle = '#1B1B1C'; c.textAlign = 'center'; c.font = `600 ${h * 0.34}px ${FONT}`; c.fillText(format(q.params.c, 'F'), w / 2, h * 0.42); c.font = `500 ${h * 0.24}px ${FONT}`; c.fillText('450 V~', w / 2, h * 0.76); }); t.rotation.x = 0; t.position.set(0, 4.4, 2.33); body.add(t); return group; },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].v) / 900, slow: 0.5, why: `it had ${format(Math.abs(r[q.id].v), 'V', 3)} across it` } : null), readout: (q, r) => (r[q.id] ? [['Voltage now', r[q.id].v, 'V'], ['Current now', r[q.id].i, 'A']] : []),
};
