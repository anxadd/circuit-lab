// Shapes several bench parts share: small three-legged parts, little circuit
// boards that stand on pins, and motor bodies.
import { box, cyl, metal, plastic, tin, decal, FONT, WIDE, T } from '../kit.js';
import transistor from './transistor.js';

export const legs3 = (names) => () => names.map((name, k) => ({ x: k - 1, z: 0, name }));
export const to92 = (text) => (q, feet, base) => transistor.build({ ...q, params: { model: text(q.params) } }, feet, base);

// A small printed board on a row of pins
export function boardlet({ names, title, colour = '#14507A', top, deep = 5 }) {
  const n = names.length, half = (n - 1) / 2;
  return {
    pins: () => names.map((name, k) => ({ x: k - half, z: 0, name })),
    build(q, feet, base) {
      const g = new T.Group(), w = n + 1.4; for (let k = 0; k < n; k++) g.add(box(0.22, 2.6, 0.22, 0, metal('#D9B457', 0.3), k - half, base > 1 ? 0.2 : 1.1, 0));
      g.add(box(w, 0.9, 0.9, 0.05, plastic('#17181A', 0.7), 0, 1.7, 0), box(w, 0.28, deep, 0.05, plastic(q.broken ? '#33251E' : colour, 0.5), 0, 2.3, -deep / 2 + 0.7)); top?.(g, q, w);
      const t = decal(w * 0.94, 1.1, Math.round(w * 60), (c, W, H) => { c.fillStyle = '#EDEAE2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${H * 0.62}px ${FONT}`; c.fillText(title, W / 2, H / 2, W); }); t.position.set(0, 2.46, 0); g.add(t); return g;
    },
  };
}

// A motor lying on its side: finned body, feet, terminal box with a row of
// brass posts, and a shaft with a marked disc that really turns.
//   names  the terminals, front row then back row
export function motorBody({ len, r, colour, names, rows = 1, title }) {
  const per = Math.ceil(names.length / rows), gap = 2.6, top = 2 * r + 1.4, spot = (k) => [(Math.floor(k % per) - (per - 1) / 2) * gap - 1.5, top + 2.6, rows > 1 ? (k < per ? 1.5 : -1.5) : 0];
  return {
    foot: [len + 9, 2 * r + 5], post: spot, pins: () => names.map((name, k) => ({ x: spot(k)[0], z: r + 4 + (k < per ? 0 : 1), name })),
    build(q) {
      const g = new T.Group(), skin = plastic(q.broken ? '#3A2C26' : colour, 0.42), y = r + 0.9, lie = (m) => { m.rotation.z = Math.PI / 2; return m; };
      g.add(lie(cyl(r, r, len, skin, -1.5, y, 0, 48)), lie(cyl(r * 1.04, r * 1.04, 1, plastic('#3B3D40', 0.4), len / 2 - 2, y, 0, 48)), lie(cyl(r * 0.96, r * 1.03, 1.6, plastic('#3B3D40', 0.4), -len / 2 - 1.9, y, 0, 48)), lie(cyl(r * 0.36, r * 0.42, 1.2, metal('#8E959E', 0.35), len / 2 - 1, y, 0)));
      const fins = 28, fin = new T.InstancedMesh(new T.BoxGeometry(len * 0.86, r * 0.1, r * 0.045), skin, fins), m = new T.Matrix4(), e = new T.Euler(); for (let k = 0; k < fins; k++) { const a = (k / fins) * Math.PI * 2; m.makeRotationFromEuler(e.set(-a, 0, 0)); m.setPosition(-1.5, y + Math.cos(a) * (r + r * 0.03), -Math.sin(a) * (r + r * 0.03)); fin.setMatrixAt(k, m); } fin.castShadow = true; fin.raycast = () => {}; g.add(fin);
      for (const x of [-len * 0.34, len * 0.2]) g.add(box(1.8, 0.9, 2 * r + 3, 0.2, skin, x - 0.8, 0.45, 0), box(1.6, r, r * 1.3, 0.2, skin, x - 0.8, r * 0.5 + 0.3, 0));
      const W = per * gap + 1; g.add(box(W, 1.8, rows > 1 ? 5.4 : 3.4, 0.25, plastic('#26272A', 0.55), -1.5, top + 0.4, 0));
      names.forEach((n, k) => { const [x, py, z] = spot(k); g.add(cyl(0.42, 0.42, 1.5, metal('#D9B457', 0.25), x, py - 0.75, z), cyl(0.72, 0.72, 0.36, metal('#C9CED6', 0.3), x, py - 1.1, z, 6)); const t = decal(2.4, 1, 120, (c, w, h) => { c.fillStyle = '#EDEAE2'; c.font = `600 ${h * 0.86}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, w / 2, h / 2); }); t.position.set(x, top + 1.32, z + (rows > 1 ? (k < per ? 0.95 : -0.95) : 1.05)); g.add(t); });
      const plate = decal(len * 0.6, r * 0.55, 420, (c, w, h) => { c.fillStyle = '#C9C4B8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1B1B1C'; c.textAlign = 'center'; c.textBaseline = 'middle'; const lines = title(q.params); lines.forEach((t, j) => { c.font = `${j ? 500 : 400} ${h * (j ? 0.24 : 0.26)}px ${j ? FONT : WIDE}`; c.fillText(t, w / 2, (h * (j + 0.8)) / (lines.length + 0.6), w * 0.94); }); }); plate.rotation.x = 0; plate.position.set(-1.5, y, r * 1.09 + 0.05); g.add(plate);
      const rot = new T.Group(); rot.position.set(len / 2, y, 0); rot.add(lie(cyl(r * 0.13, r * 0.13, 5, metal('#C9CED6', 0.22), 0.8, 0, 0)), lie(cyl(r * 0.62, r * 0.62, 0.9, metal('#7C828A', 0.4), 2.4, 0, 0, 48))); const mark = box(0.12, r * 0.5, 0.5, 0, plastic('#FF5A1F', 0.5, { emissive: '#FF5A1F', emissiveIntensity: 0.3 }), 2.9, r * 0.33, 0); rot.add(mark); g.add(rot); g.userData.rot = rot; return g;
    },
    // The disc is slowed above a few turns a second, or it would only shimmer
    turn(g, rpm, dt) { const w = (rpm * Math.PI) / 30, seen = Math.sign(w) * Math.min(Math.abs(w), 6 + 5 * Math.log10(1 + Math.abs(w))); g.userData.rot.rotation.x -= seen * dt; g.userData.busy = Math.abs(rpm) > 0.5; },
  };
}
