import { UPRIGHT } from './two-pin.js';
import { format } from './units.js';
import { neg } from '../engine/complex.js';

export default {
  type: 'voltage-dc', name: 'Battery', prefix: 'V', group: 'Sources',
  pins: UPRIGHT, box: [-0.8, -2, 0.8, 2],
  params: [{ key: 'v', label: 'Voltage', unit: 'V', default: 9 }],
  label: (p) => format(p.v, 'V'),
  draw: () => '<path d="M0 -40V-5M0 5V40M-14 -5H14"/><path d="M-7 5H7" stroke-width="4"/>',
  marks: [{ x: 0.75, y: -0.8, t: '+' }],

  branches: 1,
  links: () => [{ a: 0, b: 1, kind: 'voltage' }],
  level: (s, p) => p.v,
  phasor: () => ({ dc: true }),
  stamp(s, p) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [], s.source(p.v)); },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [], s.source()); },
  currentsAC: (s) => [s.i(), neg(s.i())],
};
