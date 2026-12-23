// Position sensor or plain variable resistor. The wiper keeps 0.1% of the track
// at each end, as real ones do, so it never becomes a dead short.
import { FLAT } from './two-pin.js';
import { format } from './units.js';
import * as C from '../engine/complex.js';

const [A, B, W] = [0, 1, 2];
const parts = (p) => { const x = Math.min(0.999, Math.max(0.001, p.pos / 100)); return [p.r * x, p.r * (1 - x)]; };
export default {
  type: 'potentiometer', name: 'Potentiometer', prefix: 'POT', group: 'Motors and sensors',
  pins: [{ ...FLAT[0], name: 'start' }, { ...FLAT[1], name: 'end' }, { name: 'wiper', x: 0, y: -2 }], box: [-2, -2, 2, 0.7], main: { v: [W, B], i: A },
  params: [{ key: 'pos', label: 'Position from start', unit: '%', default: 50, min: 0, max: 100, vary: [0, 100] }, { key: 'r', label: 'Track resistance', unit: 'Ω', default: 10000, positive: true }],
  label: (p) => `${format(p.r, 'Ω')} ${format(p.pos, '%')}`,
  draw: () => '<path d="M-40 0H-22L-18 -9L-11 9L-4 -9L4 9L11 -9L18 9L22 0H40M0 -40V-12M-5 -18L0 -11L5 -18"/>',
  traces: [{ name: 'wiper to end V', unit: 'V', p: W, q: B }, { name: 'start to wiper V', unit: 'V', p: A, q: W }, { name: 'wiper I', unit: 'A', current: W }],
  links: () => [{ a: A, b: W, kind: 'conducts' }, { a: W, b: B, kind: 'conducts' }],
  stamp(s, p) { const [x, y] = parts(p); s.conductance(A, W, 1 / x); s.conductance(W, B, 1 / y); },
  currents(s, p) { const [x, y] = parts(p), i = s.v(A, W) / x, j = s.v(W, B) / y; return [i, -j, j - i]; },
  stampAC(s, p) { this.stamp(s, p); },
  currentsAC(s, p) { const [x, y] = parts(p), i = C.mul(s.v(A, W), 1 / x), j = C.mul(s.v(W, B), 1 / y); return [i, C.neg(j), C.sub(j, i)]; },
};
