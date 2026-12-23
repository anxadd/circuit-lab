import { UPRIGHT } from './two-pin.js';
import { signalCommon } from './signal-common.js';
import { neg } from '../engine/complex.js';

const common = signalCommon('V');

export default {
  ...common,
  type: 'voltage-signal', name: 'Signal source', prefix: 'VS',
  pins: UPRIGHT, box: [-1, -2, 1, 2],
  draw: () => '<path d="M0 -40V-17M0 17V40"/><circle r="17"/>',
  marks: [{ x: 0.6, y: -1.25, t: '+' }],

  branches: 1,
  links: () => [{ a: 0, b: 1, kind: 'voltage' }],
  stamp(s, p) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [], common.value(s, p)); },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [], s.source()); },
  currentsAC: (s) => [s.i(), neg(s.i())],
};
