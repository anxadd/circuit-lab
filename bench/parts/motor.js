import { cyl, box, mesh, plastic, metal, T } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'motor', foot: [17, 9], name: 'DC motor', prefix: 'MOT', group: 'Outputs', about: 'Spins; more voltage, more speed',
  params: [{ key: 'load', label: 'Load on the shaft', unit: 'N·m', default: 0.0004, min: 0, max: 0.05, quick: [0, 0.0004, 0.002, 0.006] }], label: () => '',
  pins: () => [{ x: -6.4, z: -1.6, name: '+' }, { x: -6.4, z: 1.6, name: '−' }], post: (k) => [-6.7, 4.6, k ? 1.6 : -1.6],
  circuit: (q, n) => [{ id: q.id, type: 'dc-motor', params: { load: q.params.load, k: 0.008, r: 6, l: 0.0015, j: 5e-7, b: 1e-7 }, nodes: [n(0), n(1)] }, { id: `${q.id}.p`, type: 'resistor', params: { r: 5000 }, nodes: [n(0), n(1)] }],
  build() {
    const g = new T.Group(), can = cyl(4, 4, 11, metal('#B4BAC3', 0.3), 0, 4.6, 0, 40); can.rotation.z = Math.PI / 2; const cap = cyl(3.95, 3.95, 1.2, plastic('#B9BDC2', 0.5), -6, 4.6, 0); cap.rotation.z = Math.PI / 2; const nose = cyl(1.5, 1.5, 0.8, metal('#9AA1AB', 0.3), 5.8, 4.6, 0); nose.rotation.z = Math.PI / 2;
    g.add(can, cap, nose, box(9, 1.1, 6.5, 0.25, plastic('#23262D', 0.6), 0, 0.55, 0));
    for (const [z, c] of [[-1.6, '#D4362B'], [1.6, '#17181C']]) g.add(box(0.5, 1.5, 0.9, 0.08, metal('#D9B457', 0.3), -6.8, 4.6, z), cyl(0.34, 0.34, 0.12, plastic(c, 0.5), -6.75, 5.55, z));
    const fan = new T.Group(); fan.position.set(7.6, 4.6, 0); const hub = cyl(0.8, 0.8, 1.2, plastic('#F0A81E', 0.4)); hub.rotation.z = Math.PI / 2; fan.add(hub);
    for (let k = 0; k < 3; k++) { const a = new T.Group(), b = mesh(new T.BoxGeometry(0.14, 4.6, 1.7), plastic('#F0A81E', 0.4), 0, 2.7, 0); b.rotation.y = 0.5; a.add(b); a.rotation.x = (k * Math.PI * 2) / 3; fan.add(a); }
    const shaft = cyl(0.25, 0.25, 3, metal(), 6.6, 4.6, 0); shaft.rotation.z = Math.PI / 2; g.add(fan, shaft); g.userData.fan = fan; return g;
  },
  live(g, r, q, dt) { const rpm = r[q.id]?.extra?.[0] || 0; g.userData.fan.rotation.x += Math.sign(rpm) * Math.min(38, Math.abs(rpm) * 0.0105) * dt; g.userData.busy = Math.abs(rpm) > 1; },
  readout: (q, r) => (r[q.id] ? [['Speed', r[q.id].extra[0], 'rpm'], ['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A'], ['Shaft', format(r[q.id].extra[1], 'N·m')]] : []),
};
