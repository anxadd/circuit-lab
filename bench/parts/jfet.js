import { legs3, to92 } from './shapes.js';
import { format } from '../../parts/units.js';

// Typical pinch-off voltage and Idss. Real ones of one type vary by 2 or 3 times.
// Legs with the flat face towards you, left to right.
const TYPES = { '2N5457': ['njfet', 'DSG', 1.8, 0.003], '2N3819': ['njfet', 'DGS', 3, 0.01], '2N5460': ['pjfet', 'SDG', 2.5, 0.003] }, WORD = { G: 'gate', D: 'drain', S: 'source' }, order = (p) => TYPES[p.model][1];
export default {
  type: 'jfet', name: 'JFET', prefix: 'J', group: 'Semiconductors', about: 'On until its gate is pulled back', plugs: true,
  params: [{ key: 'model', label: 'Type', choices: Object.keys(TYPES).map((k) => [k, `${k}, ${TYPES[k][0] === 'njfet' ? 'N' : 'P'} channel`]), default: '2N5457' }], label: (p) => p.model, pins: (p) => legs3([...order(p)].map((c) => WORD[c]))(),
  circuit(q, n, st) { if (st.broken) return []; const [type, o, vp, idss] = TYPES[q.params.model]; return [{ id: q.id, type, params: { vp, idss, lambda: 0.01 }, nodes: ['G', 'D', 'S'].map((c) => n(o.indexOf(c))) }]; }, build: to92((p) => p.model),
  stress(q, r) { const x = r[q.id]; if (!x) return null; const i = Math.abs(x.pinI[0]) / 0.01, p = Math.abs(x.power) / 0.35; return i > p ? { level: i, slow: 1, why: `${format(Math.abs(x.pinI[0]), 'A', 3)} went into its gate. A JFET’s gate has to stay reverse biased` } : { level: p, slow: 1.5, why: `it had to burn ${format(Math.abs(x.power), 'W', 3)}, and it manages about 350 mW` }; },
  readout: (q, r) => { const x = r[q.id]; return x ? [['Gate to source', x.pinV[0] - x.pinV[2], 'V'], ['Drain to source', x.pinV[1] - x.pinV[2], 'V'], ['Drain current', x.pinI[1], 'A']] : []; },
};
