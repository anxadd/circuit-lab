// One-digit display, 10 pins, 0.6 inch wide. Needs a resistor per segment.
import { box, decal, plastic, tin, T } from '../kit.js';
import { format } from '../../parts/units.js';

const PIN = { e: 0, d: 1, c: 3, dp: 4, b: 5, a: 6, f: 8, g: 9 }, SEG = Object.keys(PIN), NAMES = ['e', 'd', 'common', 'c', 'dot', 'b', 'a', 'common', 'f', 'g'];
export default {
  type: 'digit', name: '7-segment display', prefix: 'DS', group: 'Outputs', about: 'One digit, eight LEDs', plugs: true,
  params: [{ key: 'kind', label: 'Common pin', choices: [['cc', 'Cathode (−)'], ['ca', 'Anode (+)']], default: 'cc' }], label: (p) => (p.kind === 'cc' ? 'common cathode' : 'common anode'),
  pins: () => NAMES.map((n, k) => ({ x: k < 5 ? k - 2 : 7 - k, z: k < 5 ? 3 : -3, name: `pin ${k + 1}, ${n}` })),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: `${q.id}.com`, type: 'resistor', params: { r: 0.01 }, nodes: [n(2), n(7)] }, ...SEG.map((s) => ({ id: `${q.id}.${s}`, type: 'led', params: { colour: 'red' }, nodes: q.params.kind === 'cc' ? [n(PIN[s]), n(2)] : [n(2), n(PIN[s])] }))]),
  build(q, feet, base) {
    const g = new T.Group(); g.add(box(5, 3, 7.5, 0.12, plastic('#CFCBC2', 0.5), 0, 2.1, 0), box(4.86, 0.1, 7.36, 0.04, plastic('#1A1917', 0.6), 0, 3.6, 0)); for (const z of [-3, 3]) for (let x = -2; x <= 2; x++) g.add(box(0.2, 1.9, 0.12, 0, tin(), x, base > 1 ? -0.2 : 0.7, z));
    const lamp = {}, bar = (s, x, z, w, d) => { const m = new T.MeshStandardMaterial({ color: '#4A423E', roughness: 0.5, emissive: '#FF2412', emissiveIntensity: 0 }), o = new T.Mesh(new T.BoxGeometry(w, 0.05, d), m); o.position.set(x - z * 0.07, 3.68, z); lamp[s] = m; g.add(o); };
    bar('a', 0, -2.5, 2, 0.46); bar('g', 0, 0, 2, 0.46); bar('d', 0, 2.5, 2, 0.46); bar('f', -1.25, -1.25, 0.46, 2); bar('b', 1.25, -1.25, 0.46, 2); bar('e', -1.25, 1.25, 0.46, 2); bar('c', 1.25, 1.25, 0.46, 2); bar('dp', 2.15, 2.6, 0.46, 0.46); g.userData.lamp = lamp; return g;
  },
  live(g, r, q) { for (const s of SEG) { const i = Math.max(0, r[`${q.id}.${s}`]?.i || 0); g.userData.lamp[s].emissiveIntensity = Math.min(1.7, (i / 0.01) ** 0.55 * 1.4); } },
  stress(q, r) { const i = Math.max(0, ...SEG.map((s) => r[`${q.id}.${s}`]?.i || 0)); return { level: i / 0.03, slow: 0.6, why: `${format(i, 'A', 3)} went through one segment. Each one needs its own resistor` }; },
  readout: (q, r) => SEG.map((s) => [`Segment ${s}`, r[`${q.id}.${s}`]?.i ?? null, 'A']),
};
