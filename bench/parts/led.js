import { standing, mesh, cyl, glow, mat, T } from '../kit.js';
import { format } from '../../parts/units.js';

const TINT = { red: '#FF2A1A', yellow: '#FFC400', green: '#1DFF5A', blue: '#2A6BFF', white: '#F4F6FF' };
export default {
  type: 'led', name: 'LED', prefix: 'LED', group: 'Basics', about: 'Lights up; the flat side is −', bendy: true, span: 1, ends: ['+ (anode)', '− (cathode)'],
  params: [{ key: 'colour', label: 'Colour', choices: Object.keys(TINT).map((c) => [c, c[0].toUpperCase() + c.slice(1)]), default: 'red' }],
  label: (p) => p.colour,
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'led', params: { colour: q.params.colour }, nodes: [n(0), n(1)] }]),
  build(q, feet) {
    const { group, body } = standing(feet, 1.5, 0.9), c = q.broken ? '#2B2623' : TINT[q.params.colour];
    const skin = new T.MeshStandardMaterial({ color: c, roughness: 0.14, transparent: true, opacity: q.broken ? 0.95 : 0.82, emissive: q.broken ? '#000' : c, emissiveIntensity: 0.05 });
    const dome = mesh(new T.SphereGeometry(0.98, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 1.9, 0), tubeM = cyl(0.98, 0.98, 1.8, skin, 0, 1, 0), rim = cyl(1.16, 1.16, 0.36, skin, 0, 0.18, 0);
    const cup = cyl(0.42, 0.2, 0.5, mat('cup', () => new T.MeshStandardMaterial({ color: '#C9CED6', metalness: 1, roughness: 0.3 })), 0.1, 1.2, 0), flat = cyl(0.12, 0.12, 0.37, mat('ledflat', () => new T.MeshStandardMaterial({ color: '#111', roughness: 0.8 })), 1.1, 0.19, 0);
    body.add(cup, tubeM, dome, rim, flat);
    const halo = glow(TINT[q.params.colour], 13); halo.position.y = 1.6; body.add(halo); group.userData = { skin, halo }; return group;
  },
  live(g, r, q) { const i = Math.max(0, q.broken ? 0 : r[q.id]?.i || 0), b = Math.min(1.4, (i / 0.015) ** 0.55); g.userData.skin.emissiveIntensity = 0.05 + b * 0.95; g.userData.skin.color.set(q.broken ? '#2B2623' : TINT[q.params.colour]).multiplyScalar(1 - Math.min(0.75, b * 0.75)); g.userData.halo.material.opacity = b * 0.7; },
  stress: (q, r) => (r[q.id] ? { level: r[q.id].i / 0.03, slow: 0.5, why: `${format(r[q.id].i, 'A', 3)} went through it. LEDs die above about 30 mA, so it needs a resistor in series` } : null),
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A']] : []),
};
