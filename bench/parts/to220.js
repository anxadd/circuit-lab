// The three-legged power package with a metal tab
import { box, cyl, tin, metal, plastic, decal, FONT, T } from '../kit.js';

export function to220(text, base, broken) {
  const g = new T.Group(); for (const x of [-1, 0, 1]) g.add(box(0.28, base > 1 ? 4.2 : 3, 0.16, 0, tin(), x, base > 1 ? 0.9 : 1.6, 0));
  g.add(box(4, 3.5, 1.5, 0.12, plastic(broken ? '#3A2C26' : '#1B1B1C', 0.6), 0, 4.7, 0.1), box(4, 6, 0.5, 0.05, metal('#BDB9B1', 0.35), 0, 6, -0.55)); const h = cyl(0.72, 0.72, 0.54, plastic('#141312', 0.9), 0, 7.8, -0.55); h.rotation.x = Math.PI / 2; g.add(h);
  const t = decal(3.4, 1.6, 200, (c, w, H) => { c.fillStyle = '#D9D6CE'; c.font = `600 52px ${FONT}`; c.textAlign = 'center'; c.fillText(text, w / 2, H / 2 + 16); }); t.rotation.x = 0; t.position.set(0, 4.8, 0.87); g.add(t); return g;
}
