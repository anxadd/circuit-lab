// LM324: four op-amps that work from a single supply
import { dip } from './dip.js';
import { opampExtras } from './op.js';
import lm358 from './lm358.js';

const AMPS = [[2, 1, 0], [4, 5, 6], [9, 8, 7], [11, 12, 13]];
export default dip({
  type: 'lm324', title: 'LM324', about: 'Four op-amps, single supply is fine', vcc: 3, gnd: 10, max: 32,
  names: ['1 OUT', '1 − in', '1 + in', 'V+', '2 + in', '2 − in', '2 OUT', '3 OUT', '3 − in', '3 + in', 'V−', '4 + in', '4 − in', '4 OUT'], engine: lm358.engine,
  circuit: (q, n, st) => (st.broken ? [] : AMPS.map(([p, m, o], k) => ({ id: k ? `${q.id}.${k + 1}` : q.id, type: 'chip-358', params: {}, nodes: [n(p), n(m), n(o), n(3), n(10)] }))),
  ...opampExtras(['1 + in', '1 − in', '1 OUT', 'V+', 'V−']),
});
