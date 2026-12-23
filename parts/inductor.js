// v = L di/dt. The current is both the extra unknown and the state.
import { FLAT } from './two-pin.js';
import { format } from './units.js';
import { cx, neg } from '../engine/complex.js';

export default {
  type: 'inductor', name: 'Inductor', prefix: 'L', group: 'Passive',
  pins: FLAT, box: [-2, -0.6, 2, 0.4],
  params: [
    { key: 'l', label: 'Inductance', unit: 'H', default: 1e-3, positive: true },
    { key: 'i0', label: 'Starting current', unit: 'A', default: 0, hint: 'Used in Time mode when starting from empty.' },
  ],
  label: (p) => format(p.l, 'H'),
  draw: () => '<path d="M-40 0H-24a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0H40"/>',

  branches: 1, states: 1,
  links: (p, mode) => [{ a: 0, b: 1, kind: { dc: 'voltage', jump: 'current' }[mode] || 'conducts' }],
  initial: (p) => p.i0,
  stateValue: (s) => s.i(),
  stateRate: (s, p) => s.v(0, 1) / p.l,
  stamp(s, p) {
    const d = s.ddt(0);
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, 1]], [[0, -p.l * d.alpha]], p.l * d.beta);
  },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s, p) {
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, 1]], [[0, cx(0, -s.w * p.l)]], 0);
  },
  currentsAC: (s) => [s.i(), neg(s.i())],
};
