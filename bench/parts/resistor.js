import { axial, lathe, cyl, plastic, metal } from '../kit.js';
import { format } from '../../parts/units.js';

const INK = ['#141414', '#7A4420', '#C8201E', '#E8731A', '#EFC81B', '#2E8B3D', '#2557B8', '#7B3FA0', '#80868E', '#F2F2EE'], GOLD = '#C59B3C', SILVER = '#B9BEC6';
// Colour bands. Two digits fit a gold 5% part; three need the 1% kind. Values
// that aren't a real band value show the nearest one.
export function bands(r) {
  const p = Math.floor(Math.log10(r) + 1e-9), three = Math.round(r / 10 ** (p - 2)), two = three % 10 === 0;
  const digits = (two ? [Math.round(three / 10)] : [three]).join('').padStart(two ? 2 : 3, '0').split('').map(Number), mult = p - digits.length + 1 + (three === 1000 ? 1 : 0);
  const d = three === 1000 ? [1, 0] : digits;
  return [...d.map((k) => INK[k]), mult >= 0 ? INK[Math.min(9, mult)] : mult === -1 ? GOLD : SILVER, two ? GOLD : INK[1]];
}
const SHAPE = [[0, -1.25], [0.32, -1.25], [0.47, -1.1], [0.47, -0.75], [0.37, -0.6], [0.37, 0.6], [0.47, 0.75], [0.47, 1.1], [0.32, 1.25], [0, 1.25]];

export default {
  type: 'resistor', name: 'Resistor', prefix: 'R', group: 'Basics', about: 'Limits current', bendy: true, span: 5,
  params: [{ key: 'r', label: 'Resistance', unit: 'Ω', default: 1000, positive: true, min: 0.01, quick: [100, 220, 330, 1000, 4700, 10000, 100000] }, { key: 'watts', label: 'Power rating', choices: [[0.25, '¼ W'], [0.5, '½ W'], [1, '1 W'], [5, '5 W']], default: 0.25 }],
  label: (p) => format(p.r, 'Ω'),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'resistor', params: { r: q.params.r }, nodes: [n(0), n(1)] }]),
  build(q, feet) {
    const big = { 0.25: 1, 0.5: 1.3, 1: 1.65, 5: 2.1 }[q.params.watts] || 1, { group, body } = axial(feet, 0.55 * big, 2.5 * big), skin = plastic(q.broken ? '#2A211B' : q.params.watts >= 1 ? '#8FA3AE' : bands(q.params.r).length > 4 ? '#6FA5C4' : '#D9BE93', 0.5);
    const b = lathe('res', SHAPE, skin); b.rotation.z = Math.PI / 2; b.scale.setScalar(big); body.add(b);
    if (!q.broken) bands(q.params.r).forEach((c, k, all) => { const last = k === all.length - 1, x = last ? 0.95 : -0.92 + k * 0.44, r = Math.abs(x) > 0.7 ? 0.485 : 0.385; const ring = cyl(r, r, 0.17, c === GOLD || c === SILVER ? metal(c, 0.35) : plastic(c, 0.5), x * big, 0, 0); ring.rotation.z = Math.PI / 2; ring.scale.set(big, big, big); body.add(ring); });
    group.userData.hot = b; return group;
  },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].power) / q.params.watts, slow: 2.5, why: `it had to burn ${format(Math.abs(r[q.id].power), 'W', 3)}, and it's rated for ${q.params.watts} W` } : null),
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A'], ['Heat', Math.abs(r[q.id].power), 'W']] : []),
};
