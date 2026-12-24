import { to220 } from './to220.js';
import transistor from './transistor.js';
import { format } from '../../parts/units.js';

// Threshold, k (A/V²) and limits are typical values. Pin order, front view.
const TYPES = { '2N7000': ['SGD', 2.1, 0.1, 0.35, 0.4], IRLZ44N: ['GDS', 1.8, 20, 30, 2], IRF540N: ['GDS', 3.5, 12, 25, 2], IRF9540N: ['GDS', 3.3, 8, 18, 2, 'pmos'] }, WORD = { G: 'gate', D: 'drain', S: 'source' };
export default {
  type: 'mosfet', name: 'MOSFET', prefix: 'Q', group: 'Semiconductors', about: 'Switched by voltage, N and P channel', plugs: true,
  params: [{ key: 'model', label: 'Type', choices: Object.keys(TYPES).map((k) => [k, `${k}, ${TYPES[k][5] ? 'P' : 'N'} channel`]), default: '2N7000' }], label: (p) => p.model,
  pins: (p) => [...TYPES[p.model][0]].map((c, k) => ({ x: k - 1, z: 0, name: WORD[c] })),
  circuit(q, n, st) { if (st.broken) return []; const [o, vt, k, , , kind = 'nmos'] = TYPES[q.params.model], at = (c) => n(o.indexOf(c)); return [{ id: q.id, type: kind, params: { vth: vt, k }, nodes: [at('G'), at('D'), at('S')] }, { id: `${q.id}.g`, type: 'resistor', params: { r: 1e8 }, nodes: [at('G'), at('S')] }]; },
  build(q, feet, base) { return q.params.model === '2N7000' ? transistor.build(q, feet, base) : to220(q.params.model, base, q.broken); },
  stress(q, r) { const x = r[q.id]; if (!x) return null; const [, , , amps, watts] = TYPES[q.params.model], p = Math.abs(x.power) / watts, i = Math.abs(x.pinI[1]) / amps; return p > i ? { level: p, slow: 2, why: `it had to burn ${format(Math.abs(x.power), 'W', 3)}, and it manages about ${watts} W without a heatsink` } : { level: i, slow: 1, why: `${format(Math.abs(x.pinI[1]), 'A', 3)} went through it` }; },
  readout: (q, r) => { const x = r[q.id]; return x ? [['Gate to source', x.pinV[0] - x.pinV[2], 'V'], ['Drain to source', x.pinV[1] - x.pinV[2], 'V'], ['Drain current', x.pinI[1], 'A']] : []; },
};
