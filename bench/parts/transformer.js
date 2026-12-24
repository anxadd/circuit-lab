// Mains transformer with a centre-tapped secondary. Its windings have their
// real resistance, so the output sags under load.
import { box, cyl, metal, plastic, decal, FONT, T } from '../kit.js';
import { format } from '../../parts/units.js';

const NAMES = ['primary 1', 'primary 2', 'secondary 1', 'centre tap', 'secondary 2'], X = [-3, 3, -5, 0, 5], ohm = (p) => p.v ** 2 / p.va;
export default {
  type: 'transformer', foot: [20, 17], name: 'Transformer', prefix: 'T', group: 'AC and three-phase', about: '230 V down to 6, 9, 12 or 24 V, centre tapped',
  params: [{ key: 'v', label: 'Secondary, end to end', choices: [[12, '6-0-6 V'], [18, '9-0-9 V'], [24, '12-0-12 V'], [48, '24-0-24 V']], default: 24 }, { key: 'va', label: 'Size', choices: [[12, '12 VA'], [50, '50 VA'], [200, '200 VA']], default: 50 }], label: (p) => `${p.v / 2}-0-${p.v / 2} V`,
  pins: () => NAMES.map((name, k) => ({ x: X[k], z: k < 2 ? -9.5 : 9.5, name })), post: (k) => [X[k], 2.8, k < 2 ? -7 : 7],
  circuit(q, n, st) { if (st.broken) return []; const { v, va } = q.params, ratio = 230 / v; return [{ id: q.id, type: 'transformer-ct', params: { ratio, l: 1200 / va + 6, k: 0.9998, r1: (0.03 * 230 ** 2) / va, r2: 0.03 * ohm(q.params) }, nodes: [n(0), n(1), n(2), n(3), n(4)] }]; },
  build(q) {
    const g = new T.Group(), s = { 12: 0.82, 50: 1, 200: 1.18 }[q.params.va] || 1; g.add(box(19, 0.6, 15, 0.2, plastic('#26272A', 0.6), 0, 0.3, 0)); const c = new T.Group(); c.scale.setScalar(s); c.position.y = 0.6; g.add(c);
    for (let k = 0; k < 9; k++) c.add(box(12, 10, 0.5, 0, metal(k % 2 ? '#7C828A' : '#8E959E', 0.5), 0, 5, -2.4 + k * 0.6)); c.add(box(8.2, 6.4, 9.6, 0.8, plastic(q.broken ? '#2A211B' : '#C98B2C', 0.35), 0, 5, 0), box(8.4, 1.2, 9.8, 0.3, plastic('#1B1B1C', 0.6), 0, 5, 0)); for (const x of [-5.2, 5.2]) for (const y of [0.9, 9.1]) { const b = cyl(0.4, 0.4, 5.8, metal('#C9CED6', 0.3), x, y, 0, 6); b.rotation.x = Math.PI / 2; c.add(b); }
    NAMES.forEach((n, k) => { const z = k < 2 ? -7 : 7; g.add(box(1.6, 1.4, 1.6, 0.15, plastic(k < 2 ? '#4A1712' : k === 3 ? '#1B1B1C' : '#1F4E7A', 0.5), X[k], 1.3, z), cyl(0.4, 0.4, 1, metal('#D9B457', 0.25), X[k], 2.3, z)); });
    const t = decal(17, 1.6, 700, (x, w, h) => { x.fillStyle = '#EDEAE2'; x.font = `600 ${h * 0.6}px ${FONT}`; x.textAlign = 'center'; const v = q.params.v / 2; [[-5, `${v} V`], [0, '0'], [5, `${v} V`]].forEach(([p, s]) => x.fillText(s, w / 2 + (p / 17) * w, h * 0.7)); }); t.position.set(0, 0.62, 5.3); g.add(t); const u = decal(10, 1.6, 420, (x, w, h) => { x.fillStyle = '#EDEAE2'; x.font = `600 ${h * 0.6}px ${FONT}`; x.textAlign = 'center'; x.fillText('230 V AC', w / 2, h * 0.7); }); u.position.set(0, 0.62, -5.3); g.add(u); return g;
  },
  redraw: (p) => [p.v, p.va], gauge: (q, st) => (st.avg?.v1 == null ? null : { v: st.avg.v1, i: st.avg.ia, w: st.power?.w || 0 }),
  stress(q, r, st) { const x = r[q.id]; if (!x) return null; const top = q.params.va / 230, m = st?.avg?.ia, i = m ?? 0; return { level: i / (top * 1.6), slow: 3, why: `its primary took ${format(i, 'A', 3)}. ${q.params.va} VA means about ${format(top, 'A', 2)}. DC on a transformer also does this` }; },
  sample: (m, r, q, dt, now, st) => { watts(st, r[q.id], dt); rms((st.avg ||= {}), { ia: r[q.id]?.pinI[0], v1: r[q.id] && r[q.id].pinV[0] - r[q.id].pinV[1], v2: r[q.id] && r[q.id].pinV[2] - r[q.id].pinV[4] }, dt); },
  readout: (q, r, st) => (r[q.id] ? [['Primary', st.avg?.v1 ?? null, 'V'], ['Secondary, end to end', st.avg?.v2 ?? null, 'V'], ['Primary current', st.avg?.ia ?? null, 'A']] : []),
};
// Keeps running RMS values of several readings, renewed about 5 times a second
export function rms(m, now, dt) { m.t = (m.t || 0) + dt; const s = (m.s ||= {}); for (const k in now) s[k] = (s[k] || 0) + (now[k] || 0) ** 2 * dt; if (m.t >= 0.2) { for (const k in s) { m[k] = Math.sqrt(s[k] / m.t); s[k] = 0; } m.t = 0; } }
// Average power into a part, from its pin voltages and currents
export function watts(st, x, dt) { const m = (st.power ||= { t: 0, s: 0, w: 0 }); if (!x) return; m.t += dt; m.s += x.pinV.reduce((a, v, k) => a + (v || 0) * x.pinI[k], 0) * dt; if (m.t >= 0.2) { m.w = m.s / m.t; m.t = m.s = 0; } }
