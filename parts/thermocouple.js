// Type K thermocouple: the reference polynomial from NIST ITS-90 for 0 to
// 1372 °C, taken from the cold end's temperature to the hot end's.
import { FLAT } from './two-pin.js';
import { format } from './units.js';
import { neg } from '../engine/complex.js';

const C = [-0.017600413686, 0.038921204975, 1.8558770032e-5, -9.9457592874e-8, 3.1840945719e-10, -5.6072844889e-13, 5.6075059059e-16, -3.2020720003e-19, 9.7151147152e-23, -1.2104721275e-26];
export const millivolts = (t) => C.reduceRight((s, c) => s * t + c, 0) + 0.1185976 * Math.exp(-1.183432e-4 * (t - 126.9686) ** 2);
export const emf = (p) => (millivolts(p.t) - millivolts(p.cold)) / 1000;
export default {
  type: 'thermocouple', name: 'Thermocouple, type K', prefix: 'TC', group: 'Motors and sensors', pins: [{ ...FLAT[0], name: '+' }, { ...FLAT[1], name: '−' }], box: [-2, -1, 2, 1],
  params: [{ key: 't', label: 'Hot end', unit: '°C', default: 100, min: 0, max: 1370, vary: [0, 1000] }, { key: 'cold', label: 'Cold end', unit: '°C', default: 25, min: 0, max: 100 }], label: (p) => format(p.t, '°C'),
  draw: () => '<path d="M-40 0H-24L0 -14L24 0H40"/><circle cx="0" cy="-14" r="3"/>', marks: [{ x: -1.25, y: 0.6, t: '+' }], traces: [{ name: 'V', unit: 'V', p: 0, q: 1 }],
  branches: 1, links: () => [{ a: 0, b: 1, kind: 'conducts' }], stamp(s, p) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [[0, -5]], emf(p)); }, currents: (s) => [s.i(), -s.i()],
  stampAC(s) { s.branch(0, 0, 1); s.equation(0, [[0, 1, 1]], [[0, -5]], 0); }, currentsAC: (s) => [s.i(), neg(s.i())],
};
