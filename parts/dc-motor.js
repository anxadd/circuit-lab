// Permanent-magnet DC motor. Two linked equations, with K in both SI units
// (volts per rad/s, which equals newton-metres per amp):
//   electrical   v = R i + L di/dt + K w
//   mechanical   J dw/dt = K i - b w - load
// The load behaves like friction: it always opposes motion and can hold the
// shaft still, but never drives it. `memory.dir` is the way it's turning, 0 for
// held still.
import { FLAT } from './two-pin.js';
import * as C from '../engine/complex.js';

const RPM = 60 / (2 * Math.PI), loaded = (p) => p.load > 0;

export default {
  type: 'dc-motor', name: 'DC motor', prefix: 'MOT', group: 'Motors and sensors',
  pins: [{ ...FLAT[0], name: '+' }, { ...FLAT[1], name: '−' }], box: [-2, -1, 2, 1],
  params: [
    { key: 'load', label: 'Load torque', unit: 'N·m', default: 0, min: 0, vary: [0, 0.2] },
    { key: 'k', label: 'Motor constant K', unit: 'V·s', default: 0.05, positive: true, hint: 'Volts per rad/s, the same number as N·m per amp.' },
    { key: 'r', label: 'Winding resistance', unit: 'Ω', default: 2, positive: true },
    { key: 'l', label: 'Winding inductance', unit: 'H', default: 2e-3, positive: true },
    { key: 'j', label: 'Inertia J', unit: 'kg·m²', default: 2e-5, positive: true },
    { key: 'b', label: 'Bearing friction b', unit: 'N·m·s', default: 1e-5, positive: true },
  ],
  label: () => '',
  draw: () => '<path d="M-40 0H-17M17 0H40"/><circle r="17"/>',
  glyph: 'M', marks: [{ x: -1.25, y: -0.6, t: '+' }],
  traces: [{ name: 'V', unit: 'V', p: 0, q: 1 }, { name: 'I', unit: 'A', current: 0 }, { name: 'speed', unit: 'rpm', extra: 0 }, { name: 'torque', unit: 'N·m', extra: 1 }],
  rpm: (r) => r.extra[0],
  extras: (s, p) => [s.i(1) * RPM, s.i(0) * p.k],
  extrasAC: (s, p) => [C.mul(s.i(1), RPM), C.mul(s.i(0), p.k)],
  facts: (p, r) => [['Shaft', Math.abs(r.extra[0]) < 1e-6 ? 'stopped' : 'turning']],

  nonlinear: loaded, branches: 2, states: 2, // current, speed
  links: (p, mode) => [{ a: 0, b: 1, kind: mode === 'jump' ? 'current' : 'conducts' }],
  initial: () => 0,
  held: (p, x) => x[0],
  stateValue: (s, p, k) => s.i(k),
  stateRate(s, p, k) {
    if (k === 0) return (s.v(0, 1) - p.r * s.i(0) - p.k * s.i(1)) / p.l;
    const dir = s.memory.dir || 0;
    return loaded(p) && !dir ? 0 : (p.k * s.i(0) - p.b * s.i(1) - (loaded(p) ? dir * p.load : 0)) / p.j;
  },
  stamp(s, p) {
    const di = s.ddt(0), dw = s.ddt(1);
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, 1]], [[0, -p.r - p.l * di.alpha], [1, -p.k]], p.l * di.beta);
    if (!loaded(p)) return s.equation(1, [], [[0, -p.k], [1, p.b + p.j * dw.alpha]], -p.j * dw.beta);
    const was = s.memory.dir || 0, push = p.k * s.i(0), w = s.i(1);
    let dir = was;
    if (dir && dir * w < -1e-9) dir = 0;
    else if (!dir && Math.abs(push) > p.load * (1 + 1e-9)) dir = Math.sign(push);
    if (dir !== was) s.markLimited();
    s.memory.dir = dir;
    if (dir) s.equation(1, [], [[0, -p.k], [1, p.b + p.j * dw.alpha]], -p.j * dw.beta - dir * p.load);
    else s.equation(1, [], [[1, 1]], 0);
  },
  currents: (s) => [s.i(0), -s.i(0)],
  stampAC(s, p) {
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, 1]], [[0, C.add(C.mul(s.jw, -p.l), -p.r)], [1, -p.k]], 0);
    if (loaded(p) && !s.memory.dir) s.equation(1, [], [[1, 1]], 0);
    else s.equation(1, [], [[0, -p.k], [1, C.add(C.mul(s.jw, p.j), p.b)]], 0);
  },
  currentsAC: (s) => [s.i(0), C.neg(s.i(0))],
};
