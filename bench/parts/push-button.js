// The usual four-legged button. Legs facing each other across the gap are
// always joined; pressing joins the left pair to the right pair.
import { box, cyl, plastic, metal, tube, tin, T } from '../kit.js';

export default {
  type: 'button', name: 'Push button', prefix: 'SW', group: 'Inputs', about: 'Hold it down while running', plugs: true, press: true,
  params: [], label: () => '',
  pins: () => [{ x: -1, z: -1.5, name: 'left' }, { x: -1, z: 1.5, name: 'left' }, { x: 1, z: -1.5, name: 'right' }, { x: 1, z: 1.5, name: 'right' }],
  circuit: (q, n, st) => [{ id: `${q.id}.l`, type: 'resistor', params: { r: 0.01 }, nodes: [n(0), n(1)] }, { id: `${q.id}.r`, type: 'resistor', params: { r: 0.01 }, nodes: [n(2), n(3)] }, ...(st.pressed ? [{ id: q.id, type: 'resistor', params: { r: 0.05 }, nodes: [n(0), n(2)] }] : [])],
  build(q, feet, base) { const g = new T.Group(); for (const x of [-1, 1]) for (const z of [-1.5, 1.5]) g.add(tube([[x, base > 1 ? -1 : 0.1, z], [x, 0.4, z], [x, 0.6, z * 0.75]], 0.12, tin())); g.add(box(2.5, 1.3, 2.5, 0.12, plastic('#1A1C20', 0.6), 0, 0.85, 0), box(2.4, 0.1, 2.4, 0.04, metal('#C6CBD3', 0.35), 0, 1.53, 0)); const cap = cyl(0.72, 0.72, 0.7, plastic('#C8291F', 0.4), 0, 1.85, 0); cap.userData.control = { press: true }; g.add(cap); g.userData.cap = cap; return g; },
  live(g, r, q, dt, st) { g.userData.cap.position.y += ((st.pressed ? 1.6 : 1.85) - g.userData.cap.position.y) * 0.5; },
  readout: (q, r) => (r[q.id] ? [['Current', r[q.id].i, 'A']] : []),
};
