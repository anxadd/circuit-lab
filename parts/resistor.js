import { FLAT } from './two-pin.js';
import { format } from './units.js';

export default {
  type: 'resistor', name: 'Resistor', prefix: 'R', group: 'Passive',
  pins: FLAT, box: [-2, -0.6, 2, 0.6],
  params: [{ key: 'r', label: 'Resistance', unit: 'Ω', default: 1000, positive: true, zeroHint: 'For 0 Ω, use a wire.' }],
  label: (p) => format(p.r, 'Ω'),
  draw: () => '<path d="M-40 0H-22L-18 -9L-11 9L-4 -9L4 9L11 -9L18 9L22 0H40"/>',

  links: () => [{ a: 0, b: 1, kind: 'conducts' }],
  stamp(s, p) { s.conductance(0, 1, 1 / p.r); },
  currents(s, p) { const i = s.v(0, 1) / p.r; return [i, -i]; },
  stampAC(s, p) { s.conductance(0, 1, 1 / p.r); },
  currentsAC(s, p) { const v = s.v(0, 1), i = { re: v.re / p.r, im: v.im / p.r }; return [i, { re: -i.re, im: -i.im }]; },
};
