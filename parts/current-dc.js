// The arrow shows the current's direction: in at the bottom pin, out at the top.
import { UPRIGHT } from './two-pin.js';
import { format } from './units.js';
import { neg } from '../engine/complex.js';

export default {
  type: 'current-dc', name: 'Current source', prefix: 'I', group: 'Sources',
  pins: [{ ...UPRIGHT[0], name: 'out' }, { ...UPRIGHT[1], name: 'in' }], box: [-1, -2, 1, 2],
  params: [{ key: 'i', label: 'Current', unit: 'A', default: 0.01 }],
  label: (p) => format(p.i, 'A'),
  draw: () => '<circle r="17"/><path d="M0 -40V-17M0 17V40M0 10V-10M-5 -4L0 -10L5 -4"/>',

  links: () => [{ a: 1, b: 0, kind: 'current' }],
  level: (s, p) => p.i,
  phasor: () => ({ dc: true }),
  stamp(s, p) { s.current(1, 0, s.source(p.i)); },
  currents(s, p) { const i = s.source(p.i); return [-i, i]; },
  stampAC(s) { s.current(1, 0, s.source()); },
  currentsAC(s) { const i = s.source(); return [neg(i), i]; },
};
