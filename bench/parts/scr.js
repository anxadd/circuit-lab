import { to220 } from './to220.js';
import { legs3 } from './shapes.js';
import { format } from '../../parts/units.js';

const TYPES = { C106D: { igt: 2e-4, ih: 3e-3, vbo: 400, amps: 4 }, BT151: { igt: 5e-3, ih: 7e-3, vbo: 500, amps: 7.5 } };
export default {
  type: 'scr', name: 'SCR (thyristor)', prefix: 'SCR', group: 'Power electronics', about: 'A pulse turns it on, and it stays on', plugs: true,
  params: [{ key: 'model', label: 'Type', choices: [['C106D', 'C106D, 4 A, sensitive gate'], ['BT151', 'BT151, 7.5 A']], default: 'C106D' }], label: (p) => p.model, pins: legs3(['cathode', 'anode', 'gate']),
  circuit(q, n, st) { const { igt, ih, vbo } = TYPES[q.params.model]; return st.broken ? [] : [{ id: q.id, type: 'scr', params: { igt, ih, vbo }, nodes: [n(1), n(2), n(0)] }]; }, build: (q, feet, base) => to220(q.params.model, base, q.broken),
  stress(q, r) { const x = r[q.id]; if (!x) return null; const top = TYPES[q.params.model].amps, i = Math.abs(x.pinI[0]) / top, g = Math.abs(x.pinI[1]) / 0.5; return g > i ? { level: g, slow: 1, why: `${format(Math.abs(x.pinI[1]), 'A', 3)} went into its gate. Use a gate resistor` } : { level: i, slow: 1.5, why: `${format(Math.abs(x.pinI[0]), 'A', 3)} went through it` }; },
  readout: (q, r) => { const x = r[q.id]; return x ? [['Anode to cathode', x.pinV[0] - x.pinV[2], 'V'], ['Current', x.pinI[0], 'A'], ['Gate current', x.pinI[1], 'A'], ['State', Math.abs(x.pinI[0]) > TYPES[q.params.model].ih / 2 ? 'on' : 'off']] : []; },
};
