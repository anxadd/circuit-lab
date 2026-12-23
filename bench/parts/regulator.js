import { to220 } from './to220.js';
import regulator from '../../parts/chips/regulator.js';
import { format } from '../../parts/units.js';

export default {
  type: 'regulator', name: 'Voltage regulator', prefix: 'U', group: 'Power', about: '7805: steady 5 V from a higher voltage', plugs: true, engine: regulator,
  params: [{ key: 'v', label: 'Type', choices: [[5, '7805, 5 V'], [9, '7809, 9 V'], [12, '7812, 12 V']], default: 5 }], label: (p) => `78${String(p.v).padStart(2, '0')}`,
  pins: () => ['in', 'ground', 'out'].map((name, k) => ({ x: k - 1, z: 0, name })),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'bench-regulator', params: { v: q.params.v }, nodes: [n(0), n(1), n(2)], zero: 1 }]),
  build(q, feet, base) { return to220(`78${String(q.params.v).padStart(2, '0')}`, base, q.broken); },
  stress(q, r) { const x = r[q.id]; if (!x) return null; const p = Math.abs(x.power); return { level: p / 2, slow: 4, why: `it had to burn ${format(p, 'W', 3)}. Without a heatsink it manages about 2 W` }; },
  readout: (q, r) => { const x = r[q.id]; return x ? [['In', x.pinV[0] - x.pinV[1], 'V'], ['Out', x.pinV[2] - x.pinV[1], 'V'], ['Giving', -x.pinI[2], 'A'], ['Heat', Math.abs(x.power), 'W']] : []; },
};
