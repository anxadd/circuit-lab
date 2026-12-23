// i = C dv/dt. The current is its own unknown (branch 0) and the capacitor
// voltage is the state that the time stepper carries forward.
import { FLAT } from './two-pin.js';
import { format } from './units.js';
import { cx, neg } from '../engine/complex.js';

export default {
  type: 'capacitor', name: 'Capacitor', prefix: 'C', group: 'Passive',
  pins: FLAT, box: [-2, -0.7, 2, 0.7],
  params: [
    { key: 'c', label: 'Capacitance', unit: 'F', default: 1e-6, positive: true },
    { key: 'v0', label: 'Starting voltage', unit: 'V', default: 0, hint: 'Used in Time mode when starting from empty.' },
  ],
  label: (p) => format(p.c, 'F'),
  draw: () => '<path d="M-40 0H-4M4 0H40M-4 -13V13M4 -13V13"/>',

  branches: 1, states: 1,
  links: (p, mode) => [{ a: 0, b: 1, kind: { dc: 'open', jump: 'voltage' }[mode] || 'conducts' }],
  initial: (p) => p.v0,
  stateValue: (s) => s.v(0, 1),
  stateRate: (s, p) => s.i() / p.c,
  stamp(s, p) {
    const d = s.ddt(0);
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, p.c * d.alpha]], [[0, -1]], -p.c * d.beta);
  },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s, p) {
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, cx(0, s.w * p.c)]], [[0, -1]], 0);
  },
  currentsAC: (s) => [s.i(), neg(s.i())],
};
