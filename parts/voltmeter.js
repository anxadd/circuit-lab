// Ideal: infinite resistance, so it never disturbs the circuit.
import { UPRIGHT } from './two-pin.js';

export default {
  type: 'voltmeter', name: 'Voltmeter', prefix: 'VM', group: 'Meters', meter: 'v',
  pins: UPRIGHT, box: [-1, -2, 1, 2],
  params: [], label: () => '',
  draw: () => '<path d="M0 -40V-17M0 17V40"/><circle r="17"/>',
  glyph: 'V', marks: [{ x: 0.6, y: -1.25, t: '+' }],
  probes: [{ name: '', unit: 'V', p: 0, q: 1 }],

  links: () => [{ a: 0, b: 1, kind: 'open' }],
  stamp() {}, stampAC() {},
  currents: () => [0, 0], currentsAC: () => [0, 0],
};
