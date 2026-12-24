import { box, cyl, metal, plastic, T } from '../kit.js';
import { rms } from './transformer.js';

const NAMES = ['primary +', 'primary −', 'secondary 1 +', 'secondary 1 −', 'secondary 2 +', 'secondary 2 −'], at = (k) => -5 + k * 2;
export default {
  type: 'lvdt', foot: [22, 7], name: 'LVDT', prefix: 'LV', group: 'Sensors', about: 'Turns a small movement into a voltage', params: [{ key: 'x', label: 'Core moved by', unit: 'mm', default: 0, min: -10, max: 10, slide: true, step: 0.1 }], label: (p) => `${p.x} mm`,
  pins: () => NAMES.map((name, k) => ({ x: at(k), z: 4.6, name })), post: (k) => [at(k), 1.9, 3], circuit: (q, n) => [{ id: q.id, type: 'lvdt', params: { x: q.params.x, range: 10 }, nodes: NAMES.map((_, k) => n(k)) }],
  build(q) { const g = new T.Group(), lie = (m) => { m.rotation.z = Math.PI / 2; return m; }; g.add(box(15, 1, 7, 0.2, plastic('#26272A', 0.6), 0, 0.5, 0), lie(cyl(1.9, 1.9, 13, metal('#C9CED6', 0.28), 0, 3, 0, 36))); for (const x of [-4.3, 0, 4.3]) g.add(lie(cyl(1.95, 1.95, 0.3, plastic(x ? '#2557B8' : '#C8291F', 0.5), x, 3, 0, 36))); NAMES.forEach((_, k) => g.add(cyl(0.35, 0.35, 0.9, metal('#D9B457', 0.25), at(k), 1.4, 3))); const rod = lie(cyl(0.45, 0.45, 9, metal('#8E959E', 0.25), 9, 3, 0)); rod.userData.control = { drag: 'x', per: 0.05 }; g.add(rod); g.userData.rod = rod; return g; },
  live(g, r, q) { g.userData.rod.position.x = 9 + q.params.x * 0.2; }, sample(m, r, q, dt, now, st) { const x = r[q.id]; if (x) rms((st.avg ||= {}), { a: x.pinV[2] - x.pinV[3], b: x.pinV[4] - x.pinV[5] }, dt); },
  readout: (q, r, st) => (st.avg?.a == null ? [] : [['Secondary 1', st.avg.a, 'V'], ['Secondary 2', st.avg.b, 'V'], ['Difference', st.avg.a - st.avg.b, 'V']]),
};
