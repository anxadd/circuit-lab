// DC machine with separate armature and field terminals, so it can be wired as
// a shunt, series or separately excited motor, a universal motor on AC, or a
// generator. The field iron saturates and keeps a little magnetism when it's
// off, which is what lets a shunt generator build up its own voltage.
import { machine, spin, shaft, RPM } from './machine.js';
import { face } from './ac-machine.js';

const COIL = { shunt: { r: 48, l: 1.5, half: 0.35 }, series: { r: 0.4, l: 0.006, half: 2.1 } }, TOP = 0.23, REST = 0.004;
export const flux = (i, p) => (TOP * i) / (Math.abs(i) + COIL[p.field].half) + REST;
const [A, F, W] = [0, 1, 2], torque = (x, p) => flux(x[F], p) * x[A];
export default {
  type: 'dc-machine', name: 'DC machine', prefix: 'M', group: 'Motors and sensors', ...face('DC', '', ['A1', 'A2', 'F1', 'F2'], [[0, 2], [1, 3]]), main: { v: [0, 1], i: 0 }, label: () => '',
  params: [{ key: 'field', label: 'Field winding', choices: [['shunt', 'Thin wire, 48 Ω: shunt or separate'], ['series', 'Thick wire, 0.4 Ω: series']], default: 'shunt' }, ...spin.map((s) => (s.key === 'load' ? { ...s, vary: [0, 0.5] } : s)), { key: 'ra', label: 'Armature resistance', unit: 'Ω', default: 1, positive: true }, { key: 'la', label: 'Armature inductance', unit: 'H', default: 0.005, positive: true }, { key: 'j', label: 'Inertia J', unit: 'kg·m²', default: 0.0004, positive: true }, { key: 'b', label: 'Bearing friction b', unit: 'N·m·s', default: 5e-5, positive: true }],
  rpm: (r) => r.extra[0], facts: (p, r) => [['Speed', `${r.extra[0].toFixed(0)} rpm`]],
  traces: [{ name: 'armature V', unit: 'V', p: 0, q: 1 }, { name: 'armature I', unit: 'A', current: 0 }, { name: 'field I', unit: 'A', current: 2 }, { name: 'speed', unit: 'rpm', extra: 0 }, { name: 'torque', unit: 'N·m', extra: 1 }],
  ...machine({ pins: 4, n: 3, volts: [[[0, 1, 1]], [[2, 3, 1]]], flows: [[A, 0, 1, 1], [F, 2, 3, 1]],
    store: (x, p) => [p.la * x[A], COIL[p.field].l * x[F], p.j * x[W]], rate: (x, p) => [-p.ra * x[A] - flux(x[F], p) * x[W], -COIL[p.field].r * x[F], shaft(x[W], p, torque(x, p))],
    extras: (s, p) => { const x = [s.i(0), s.i(1), s.i(2)]; return [x[W] * RPM, torque(x, p)]; } }),
};
