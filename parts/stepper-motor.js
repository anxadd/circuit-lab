// Stepper motor, 200 steps a turn, with two centre-tapped windings (six wires),
// so it can be driven from either four pull-down switches or two H-bridges. The
// two halves of a winding don't affect each other here.
import { machine, brake, RPM } from './machine.js';
import { face } from './ac-machine.js';

const N = 50, pull = (x, p) => p.km * (-(x[0] - x[1]) * Math.sin(N * x[5]) + (x[2] - x[3]) * Math.cos(N * x[5]));
export default {
  type: 'stepper-motor', name: 'Stepper motor', prefix: 'M', group: 'Motors and sensors', ...face('STEP', '1.8°', ['A', 'A mid', "A'", 'B', 'B mid', "B'"], [[0, 1, 2], [3, 4, 5]]), main: { v: [0, 1], i: 0 }, label: () => '',
  params: [{ key: 'load', label: 'Load torque', unit: 'N·m', default: 0, min: 0 }, { key: 'r', label: 'Resistance of each half', unit: 'Ω', default: 30, positive: true }, { key: 'l', label: 'Inductance of each half', unit: 'H', default: 0.02, positive: true }, { key: 'km', label: 'Motor constant', unit: 'N·m/A', default: 0.5, positive: true }, { key: 'j', label: 'Inertia J', unit: 'kg·m²', default: 2e-5, positive: true }, { key: 'b', label: 'Damping b', unit: 'N·m·s', default: 6e-3, positive: true }],
  rpm: (r) => r.extra[1], facts: (p, r) => [['Turned', `${r.extra[0].toFixed(1)}°`]],
  traces: [{ name: 'angle', unit: '°', extra: 0 }, { name: 'speed', unit: 'rpm', extra: 1 }, { name: 'A current', unit: 'A', current: 0 }, { name: 'B current', unit: 'A', current: 3 }],
  // Current in each half is counted from the middle wire outwards
  ...machine({ pins: 6, n: 6, angle: 5, volts: [[[1, 0, 1]], [[1, 2, 1]], [[4, 3, 1]], [[4, 5, 1]]], flows: [[0, 1, 0, 1], [1, 1, 2, 1], [2, 4, 3, 1], [3, 4, 5, 1]],
    store: (x, p) => [p.l * x[0], p.l * x[1], p.l * x[2], p.l * x[3], p.j * x[4], x[5]],
    rate(x, p) { const s = p.km * x[4] * Math.sin(N * x[5]), c = p.km * x[4] * Math.cos(N * x[5]); return [-p.r * x[0] + s, -p.r * x[1] - s, -p.r * x[2] - c, -p.r * x[3] + c, pull(x, p) - p.b * x[4] - brake(x[4], p.load), x[4]]; },
    extras: (s) => [((s.i(5) * 180) / Math.PI % 360 + 360) % 360, s.i(4) * RPM] }),
};
