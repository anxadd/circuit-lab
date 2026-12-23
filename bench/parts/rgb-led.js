import { mesh, cyl, glow, tube, tin, T } from '../kit.js';
import { format } from '../../parts/units.js';

const C = ['red', 'green', 'blue'], PIN = [0, 2, 3], TOP = [0.015, 0.015, 0.015];
export default {
  type: 'rgb', name: 'RGB LED', prefix: 'LED', group: 'Outputs', about: 'Three LEDs in one; long leg is −', plugs: true, params: [], label: () => 'RGB',
  pins: () => ['red +', 'common −', 'green +', 'blue +'].map((name, k) => ({ x: k - 1, z: 0, name })),
  circuit: (q, n, st) => (st.broken ? [] : C.map((c, k) => ({ id: `${q.id}.${c}`, type: 'led', params: { colour: c }, nodes: [n(PIN[k]), n(1)] }))),
  build(q, feet, base) { const g = new T.Group(); for (let k = 0; k < 4; k++) g.add(tube([[k - 1, base > 1 ? -1.2 : 0.2, 0], [k - 1, 1, 0], [(k - 1.5) * 0.45 + 0.5, 1.8, 0], [(k - 1.5) * 0.45 + 0.5, 2.3, 0]], 0.1, tin())); const m = new T.MeshStandardMaterial({ color: q.broken ? '#2B2623' : '#E9E6DF', roughness: 0.3, transparent: true, opacity: 0.86, emissive: '#000' }), b = new T.Group(); b.position.set(0.5, 2, 0); b.add(cyl(0.98, 0.98, 1.8, m, 0, 1, 0), mesh(new T.SphereGeometry(0.98, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.9, 0), cyl(1.16, 1.16, 0.36, m, 0, 0.18, 0)); const h = glow('#fff', 13); h.position.y = 1.6; b.add(h); g.add(b); g.userData = { m, h }; return g; },
  live(g, r, q) { const v = C.map((c, k) => (q.broken ? 0 : Math.min(1.2, Math.max(0, (r[`${q.id}.${c}`]?.i || 0) / TOP[k]) ** 0.6))), top = Math.max(...v); g.userData.m.emissive.setRGB(v[0], v[1] * 0.9, v[2]); g.userData.h.material.color.setRGB(v[0], v[1] * 0.9, v[2]); g.userData.h.material.opacity = Math.min(0.7, top * 0.7); },
  stress(q, r) { const i = Math.max(0, ...C.map((c) => r[`${q.id}.${c}`]?.i || 0)); return { level: i / 0.03, slow: 0.5, why: `${format(i, 'A', 3)} went through one colour. Each needs its own resistor` }; },
  readout: (q, r) => C.map((c) => [c[0].toUpperCase() + c.slice(1), r[`${q.id}.${c}`]?.i ?? null, 'A']),
};
