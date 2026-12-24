import { dip } from './chips/dip.js';
import opto from '../../parts/chips/optocoupler.js';
import { format } from '../../parts/units.js';

export default { ...dip({ type: 'optocoupler', title: '4N35', about: 'Passes a signal by light, with no wire', vcc: 2, gnd: 5, names: opto.names, engine: opto, circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'chip-4n35', params: { ctr: 1 }, nodes: [0, 1, 2, 3, 4, 5].map(n) }]),
  stress: (q, r) => (r[q.id] ? { level: Math.max(Math.abs(r[q.id].pinI[0]) / 0.06, Math.abs(r[q.id].pinI[4]) / 0.1), slow: 1, why: `${format(Math.abs(r[q.id].pinI[0]), 'A', 3)} went through its LED. Add a resistor` } : null),
  readings: (q, r) => { const x = r[q.id]; return x ? [['LED current', x.pinI[0], 'A'], ['Collector current', x.pinI[4], 'A'], ['Collector to emitter', x.pinV[4] - x.pinV[3], 'V']] : []; } }), name: '4N35 optocoupler', chip: false };
