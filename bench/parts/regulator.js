import { to220 } from './to220.js';
import regulator, { nameOf } from '../../parts/chips/regulator.js';
import { format } from '../../parts/units.js';

// Which of in, ground, out each leg is. The three families really do differ.
const legsOf = (p) => (p.v < 0 ? [1, 0, 2] : Math.abs(p.v) < 2 ? [1, 2, 0] : [0, 1, 2]);
export default {
  type: 'regulator', name: 'Voltage regulator', prefix: 'U', group: 'Power', about: '78xx, 79xx negative, and the LM317', plugs: true, engine: regulator,
  params: [{ key: 'v', label: 'Type', choices: [[5, '7805, 5 V'], [9, '7809, 9 V'], [12, '7812, 12 V'], [1.25, 'LM317, adjustable'], [-5, '7905, −5 V'], [-12, '7912, −12 V']], default: 5 }], label: (p) => nameOf(p.v),
  pins: (p) => legsOf(p).map((k, j) => ({ x: j - 1, z: 0, name: ['in', Math.abs(p.v) < 2 ? 'adjust' : 'ground', 'out'][k] })),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'bench-regulator', params: { v: q.params.v }, nodes: [0, 1, 2].map((k) => n(legsOf(q.params).indexOf(k))), ...(Math.abs(q.params.v) < 2 ? {} : { zero: 1 }) }]),
  build(q, feet, base) { return to220(nameOf(q.params.v), base, q.broken); },
  stress(q, r) { const x = r[q.id]; if (!x) return null; const p = Math.abs(x.power); return { level: p / 2, slow: 4, why: `it had to burn ${format(p, 'W', 3)}. Without a heatsink it manages about 2 W` }; },
  readout: (q, r) => { const x = r[q.id]; return x ? [['In', x.pinV[0] - x.pinV[1], 'V'], ['Out', x.pinV[2] - x.pinV[1], 'V'], ['Giving', -x.pinI[2], 'A'], ['Heat', Math.abs(x.power), 'W']] : []; },
};
