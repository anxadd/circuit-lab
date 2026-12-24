// 78xx voltage regulator
import * as C from '../../engine/complex.js';
import { regulator } from './switching.js';

export const nameOf = (v) => (Math.abs(v) < 2 ? 'LM317' : `${v < 0 ? 79 : 78}${String(Math.abs(v)).padStart(2, '0')}`);
export default {
  ...regulator, name: 'Voltage regulator', prefix: 'U', group: 'Chips', labelTop: true, label: (p) => nameOf(p.v), box: [-3, -1, 3, 2],
  params: [{ key: 'v', label: 'Type', choices: [[5, '7805, 5 V'], [9, '7809, 9 V'], [12, '7812, 12 V'], [1.25, 'LM317, adjustable'], [-5, '7905, −5 V'], [-12, '7912, −12 V']], default: 5 }],
  pins: [{ name: 'in', x: -3, y: 0 }, { name: 'ground', x: 0, y: 2 }, { name: 'out', x: 3, y: 0 }], main: { v: [2, 1], i: 2 },
  traces: [{ name: 'out', unit: 'V', p: 2, q: 1 }, { name: 'in', unit: 'V', p: 0, q: 1 }],
  draw: () => '<path d="M-60 0H-40M40 0H60M0 40V20"/><rect x="-40" y="-20" width="80" height="40" rx="3"/>', marks: [{ x: -1.55, y: 0, t: 'in' }, { x: 1.4, y: 0, t: 'out' }, { x: 0, y: 0.62, t: 'gnd' }],
  facts: (p, r) => [['State', Math.abs(r.pinV[0] - r.pinV[1]) < Math.abs(p.v) + 2 ? 'input too low to regulate' : Math.abs(r.pinI[2]) >= 1.499 ? 'at its current limit' : 'regulating']],
  stampAC(s, p) { const m = s.memory.m; s.branch(0, 2, 0); if (m >= 2) s.equation(0, [], [[0, 1]], 0); else if (m === 1) s.equation(0, [[2, 0, 1]], [[0, -0.1]], 0); else s.equation(0, [[2, 1, 1]], [[0, -0.01]], 0); s.conductance(0, 1, this.idle(p)); s.conductance(2, 1, 1e-6); },
  currentsAC(s, p) { const i = s.i(), q = C.mul(s.v(0, 1), this.idle(p)), r = C.mul(s.v(2, 1), 1e-6); return [C.sub(q, i), C.neg(C.add(q, r)), C.add(i, r)]; },
};
