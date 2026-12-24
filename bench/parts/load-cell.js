// Load cell: four strain gauges in a bridge on a metal bar. At its full 10 kg it
// gives 2 mV for every volt put across it.
import { box, cyl, metal, plastic, T } from '../kit.js';

export default {
  type: 'loadcell', foot: [22, 8], name: 'Load cell', prefix: 'LC', group: 'Sensors', about: 'Four strain gauges: weighs up to 10 kg', params: [{ key: 'kg', label: 'Weight on it', unit: 'kg', default: 5, min: 0, max: 15, slide: true, step: 0.1 }], label: (p) => `${p.kg} kg`,
  leads: [['supply +', '#D4362B', -6], ['supply −', '#1A1C20', -2], ['signal +', '#2E9E55', 2], ['signal −', '#E8ECF2', 6]].map(([name, colour, x]) => ({ x, z: 10, name, colour })), jack: (k) => [-10.5, 2 + (k % 2) * 0.8, k < 2 ? -0.5 : 0.5],
  circuit: (q, n) => { const d = (q.params.kg / 10) * 0.002, R = 350; return [[0, 2, 1 - d], [2, 1, 1 + d], [0, 3, 1 + d], [3, 1, 1 - d]].map(([a, b, x], k) => ({ id: `${q.id}.${k + 1}`, type: 'resistor', params: { r: R * x }, nodes: [n(a), n(b)] })); },
  build(q) { const g = new T.Group(), al = metal('#C9CED6', 0.32); g.add(box(20, 3, 3.4, 0.2, al, 0, 2.6, 0), box(5, 1.1, 5, 0.1, plastic('#26272A', 0.6), -7, 0.55, 0), box(6, 0.4, 5, 0.1, metal('#8E959E', 0.4), 7, 4.3, 0)); for (const x of [-1.4, 1.4]) { const h = cyl(1.2, 1.2, 3.5, plastic('#17181A', 0.8), x, 2.6, 0); h.rotation.x = Math.PI / 2; g.add(h); } const s = Math.cbrt(Math.max(0.02, q.params.kg)) * 1.05; if (q.params.kg > 0) g.add(cyl(s, s * 1.08, s * 1.7, metal('#B8923E', 0.3), 7, 4.5 + s * 0.85, 0, 36), cyl(s * 0.35, s * 0.35, s * 0.6, metal('#B8923E', 0.3), 7, 4.5 + s * 2, 0)); return g; },
  redraw: (p) => p.kg, stress: (q) => ({ level: q.params.kg / 14, slow: 2, why: 'more than 14 kg bent it for good' }), readout: (q, r) => { const a = r[`${q.id}.2`], b = r[`${q.id}.4`], s = r[`${q.id}.1`]; return a && b ? [['Supply', s.v + a.v, 'V'], ['Signal', a.v - b.v, 'V']] : []; },
};
