// LM35 temperature sensor: 10 mV per °C above ground. The output current comes
// from the supply pin, plus a steady 60 µA to run the chip. Outside its rated
// supply or load it is not defined, so the app says so instead of guessing.
import { format } from './units.js';
import * as C from '../engine/complex.js';

const [P, O, G] = [0, 1, 2], IQ = 60e-6;
export default {
  type: 'lm35', name: 'LM35 thermometer', prefix: 'LM', group: 'Motors and sensors',
  pins: [{ name: 'supply', x: 0, y: -2 }, { name: 'output', x: 3, y: 0 }, { name: 'ground', x: 0, y: 2 }],
  box: [-2, -2, 3, 2], main: { v: [O, G], i: O },
  params: [{ key: 't', label: 'Temperature', unit: '°C', default: 25, min: 2, max: 150, vary: [2, 150], hint: 'Works from 2 to 150 °C on a single supply.' }],
  label: (p) => format(p.t, '°C'), labelTop: true,
  draw: () => '<path d="M0 -40V-24M0 24V40M36 0H60"/><rect x="-36" y="-24" width="72" height="48" rx="3"/>',
  marks: [{ x: -0.7, y: 0, t: 'LM35' }, { x: 1.2, y: 0, t: 'out' }, { x: 0, y: -0.75, t: '+' }],
  traces: [{ name: 'output V', unit: 'V', p: O, q: G }, { name: 'supply V', unit: 'V', p: P, q: G }, { name: 'supply I', unit: 'A', current: P }],
  outOfRange(p, r) {
    const v = r.pinV[P] - r.pinV[G], i = -r.pinI[O];
    if (v < 4 - 1e-9 || v > 30 + 1e-9) return `has ${format(v, 'V')} across its supply pins. It only works from 4 V to 30 V, so its output there can't be known.`;
    if (i > 0.01) return `is asked to supply ${format(i, 'A')}. It can only give about 10 mA. Use a larger load resistance.`;
    if (i < -1e-6) return `has ${format(-i, 'A')} pushed into its output. It can only supply current.`;
    return null;
  },
  branches: 1,
  links: () => [{ a: O, b: G, kind: 'voltage' }, { a: P, b: G, kind: 'current' }],
  level: (s, p, link) => (link.kind === 'current' ? IQ : p.t * 0.01),
  stamp(s, p) { s.branch(0, O, P); s.equation(0, [[O, G, 1]], [], p.t * 0.01); s.current(P, G, IQ); },
  currents: (s) => [IQ - s.i(), s.i(), -IQ],
  stampAC(s) { s.branch(0, O, P); s.equation(0, [[O, G, 1]], [], 0); },
  currentsAC: (s) => [C.neg(s.i()), s.i(), 0],
};
