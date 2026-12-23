// Ideal: zero resistance. It's a 0 V source whose current is an unknown.
// Reads positive when current enters at the + pin.
import { neg } from '../engine/complex.js';

export default {
  type: 'ammeter', name: 'Ammeter', prefix: 'AM', group: 'Meters', meter: 'i',
  pins: [{ name: '+', x: -2, y: 0 }, { name: '−', x: 2, y: 0 }], box: [-2, -1, 2, 1],
  params: [], label: () => '',
  draw: () => '<path d="M-40 0H-17M17 0H40"/><circle r="17"/>',
  glyph: 'A', marks: [{ x: -1.25, y: -0.6, t: '+' }],
  probes: [{ name: '', unit: 'A', current: 0 }],

  branches: 1,
  links: () => [{ a: 0, b: 1, kind: 'voltage' }],
  stamp(s) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [], 0); },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s) { this.stamp(s); },
  currentsAC: (s) => [s.i(), neg(s.i())],
};
