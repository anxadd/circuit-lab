// DB107: four 1 A diodes in one package, joined as a full-wave rectifier
import { dip } from './chips/dip.js';
import { format } from '../../parts/units.js';

const D = [[2, 0], [3, 0], [1, 2], [1, 3]], base = dip({ type: 'bridge', title: 'DB107', about: 'Four diodes as a full-wave rectifier', group: 'Semiconductors', vcc: 0, gnd: 1, names: ['+', '−', '~ 1', '~ 2'],
  circuit: (q, n, st) => (st.broken ? [] : D.map(([a, b], k) => ({ id: `${q.id}.${k + 1}`, type: 'diode', params: { model: '1N4007' }, nodes: [n(a), n(b)] }))),
  stress(q, r) { const i = Math.max(...[1, 2, 3, 4].map((k) => Math.abs(r[`${q.id}.${k}`]?.i || 0))); return { level: i, slow: 1.5, why: `${format(i, 'A', 3)} went through one of its diodes, and they handle 1 A` }; },
  readings: (q, r) => [1, 2, 3, 4].map((k) => [`Diode ${k}`, r[`${q.id}.${k}`]?.i ?? null, 'A']) });
export default { ...base, name: 'Bridge rectifier', prefix: 'BR', chip: false, pins: () => base.pins().map((p) => ({ ...p, name: p.name.replace(/^pin \d+, /, '') })), label: () => 'DB107' };
