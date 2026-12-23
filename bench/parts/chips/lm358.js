// LM358: two op-amps that work from a single supply
import { dip } from './dip.js';
import { opampExtras } from './op.js';
import { opamp } from '../../../parts/chips/switching.js';

export default dip({
  type: 'lm358', title: 'LM358', about: 'Two op-amps, single supply is fine', vcc: 7, gnd: 3, max: 32,
  names: ['1 OUT', '1 − in', '1 + in', 'V−', '2 + in', '2 − in', '2 OUT', 'V+'], engine: opamp({ type: 'chip-358', high: 1.5, low: 0.02, slew: 3e5, gbw: 7e5, gain: 1e5, quiet: 3.5e-4 }),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'chip-358', params: {}, nodes: [n(2), n(1), n(0), n(7), n(3)] }, { id: `${q.id}.2`, type: 'chip-358', params: {}, nodes: [n(4), n(5), n(6), n(7), n(3)] }]),
  ...opampExtras(['1 + in', '1 − in', '1 OUT', 'V+', 'V−']),
});
