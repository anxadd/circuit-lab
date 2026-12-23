// LM741 op-amp. Output reaches about 2 V from each rail.
import { dip } from './dip.js';
import { opampExtras } from './op.js';
import { opamp } from '../../../parts/chips/switching.js';

export default dip({
  type: 'lm741', title: 'LM741', about: 'Op-amp; wants + and − supplies', vcc: 6, gnd: 3, max: 36,
  names: ['offset', '− in', '+ in', 'V−', 'offset', 'OUT', 'V+', 'not used'], engine: opamp({ type: 'chip-741', high: 2, low: 2, slew: 5e5, gbw: 1e6, quiet: 1.7e-3 }),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'chip-741', params: {}, nodes: [n(2), n(1), n(5), n(6), n(3)] }]),
  ...opampExtras(['+ in', '− in', 'OUT', 'V+', 'V−']),
});
