import { to220 } from './to220.js';
import { legs3 } from './shapes.js';
import { format } from '../../parts/units.js';

export default {
  type: 'triac', name: 'TRIAC', prefix: 'TR', group: 'Power electronics', about: 'Like an SCR, but both ways: for AC', plugs: true, params: [], label: () => 'BT136', pins: legs3(['MT1', 'MT2', 'gate']),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'triac', params: { igt: 0.01, ih: 0.006, vbo: 600 }, nodes: [n(1), n(2), n(0)] }]), build: (q, feet, base) => to220('BT136', base, q.broken),
  stress: (q, r) => (r[q.id] ? { level: Math.max(Math.abs(r[q.id].pinI[0]) / 4, Math.abs(r[q.id].pinI[1])), slow: 1.5, why: `${format(Math.max(Math.abs(r[q.id].pinI[0]), Math.abs(r[q.id].pinI[1])), 'A', 3)} went through it, and it handles 4 A` } : null),
  readout: (q, r) => { const x = r[q.id]; return x ? [['Across it', x.pinV[0] - x.pinV[2], 'V'], ['Current', x.pinI[0], 'A'], ['Gate current', x.pinI[1], 'A']] : []; },
};
