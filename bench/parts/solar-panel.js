// A 6 V, 1 W panel: a light-driven current source beside twelve cells' worth of
// diode. Its best power comes near 0.8 of the open-circuit voltage.
import { box, cyl, plastic, metal, T } from '../kit.js';

export default {
  type: 'solar', foot: [22, 15], name: 'Solar panel', prefix: 'PV', group: 'Power', about: '6 V, 1 W; set how sunny it is',
  params: [{ key: 'sun', label: 'Sunlight', unit: 'W/m²', default: 1000, min: 0, max: 1200, slide: true, step: 10 }], label: (p) => `${p.sun} W/m²`, pins: () => [{ x: -3, z: 9, name: '+' }, { x: 3, z: 9, name: '−' }], post: (k) => [k ? 3 : -3, 2.6, 7],
  circuit: (q, n) => [{ id: q.id, type: 'current-dc', params: { i: Math.max(1e-9, q.params.sun * 1.9e-4) }, nodes: [n(1), n(0)] }, { id: `${q.id}.d`, type: 'diode', params: { model: 'custom', is: 1e-9, n: 14.6, rs: 0.8 }, nodes: [n(0), n(1)] }, { id: `${q.id}.r`, type: 'resistor', params: { r: 2000 }, nodes: [n(0), n(1)], zero: 1 }],
  build() { const g = new T.Group(), p = new T.Group(); p.position.set(0, 3.6, -1); p.rotation.x = 0.32; p.add(box(21, 0.7, 13, 0.2, metal('#C4C8CE', 0.35), 0, 0, 0), box(20, 0.1, 12, 0, plastic('#101A38', 0.12), 0, 0.38, 0)); for (let k = 1; k < 6; k++) p.add(box(0.08, 0.02, 12, 0, metal('#AEB6C2', 0.3), -10 + (k * 20) / 6, 0.44, 0)); for (const z of [-3, 0, 3]) p.add(box(20, 0.02, 0.08, 0, metal('#AEB6C2', 0.3), 0, 0.44, z)); g.add(p, box(20, 1, 1, 0.1, plastic('#26272A', 0.6), 0, 0.6, 5), box(20, 4.6, 1, 0.1, plastic('#26272A', 0.6), 0, 2.4, -6)); for (const [x, c] of [[-3, '#C23527'], [3, '#151617']]) g.add(cyl(0.7, 0.8, 1.4, plastic(c, 0.4), x, 1.7, 7), cyl(0.35, 0.35, 0.6, metal('#D9B457', 0.25), x, 2.5, 7)); return g; },
  readout: (q, r) => { const v = r[`${q.id}.r`]?.v, i = v == null ? null : r[q.id].i - r[`${q.id}.d`].i - r[`${q.id}.r`].i; return v == null ? [] : [['Voltage', v, 'V'], ['Giving', i, 'A'], ['Power', v * i, 'W']]; },
};
