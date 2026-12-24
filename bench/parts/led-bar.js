import { box, plastic, tin, T } from '../kit.js';
import { format } from '../../parts/units.js';

const K = [0, 1, 2, 3, 4, 5, 6, 7];
export default {
  type: 'ledbar', name: 'LED bar', prefix: 'LB', group: 'Outputs', about: 'Eight LEDs in a row', plugs: true, params: [], label: () => '', pins: () => [...K.map((k) => ({ x: k - 3.5, z: 1.5, name: `${k + 1} +` })), ...K.map((k) => ({ x: k - 3.5, z: -1.5, name: `${k + 1} −` }))],
  circuit: (q, n, st) => (st.broken ? [] : K.map((k) => ({ id: `${q.id}.${k + 1}`, type: 'led', params: { colour: 'red' }, nodes: [n(k), n(k + 8)] }))),
  build(q, feet, base) { const g = new T.Group(); g.add(box(8.2, 1.9, 2.6, 0.1, plastic('#1B1B1C', 0.6), 0, 1.4, 0)); for (const k of K) for (const z of [-1.5, 1.5]) g.add(box(0.2, 1.6, 0.12, 0, tin(), k - 3.5, base > 1 ? -0.2 : 0.6, z)); g.userData.m = K.map((k) => { const m = new T.MeshStandardMaterial({ color: '#4A1E18', roughness: 0.4, emissive: '#FF2412', emissiveIntensity: 0 }), o = new T.Mesh(new T.BoxGeometry(0.6, 0.1, 1.8), m); o.position.set(k - 3.5, 2.38, 0); g.add(o); return m; }); return g; },
  live(g, r, q) { K.forEach((k) => { const i = Math.max(0, r[`${q.id}.${k + 1}`]?.i || 0); g.userData.m[k].emissiveIntensity = Math.min(1.7, (i / 0.01) ** 0.55 * 1.4); }); }, stress(q, r) { const i = Math.max(0, ...K.map((k) => r[`${q.id}.${k + 1}`]?.i || 0)); return { level: i / 0.03, slow: 0.6, why: `${format(i, 'A', 3)} went through one of its LEDs. Each needs its own resistor` }; }, readout: (q, r) => K.map((k) => [`LED ${k + 1}`, r[`${q.id}.${k + 1}`]?.i ?? null, 'A']),
};
