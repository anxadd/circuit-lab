import { cyl, box, plastic, metal, T } from '../kit.js';

export default {
  type: 'probe', foot: [16, 4], name: 'Logic probe', prefix: 'LP', group: 'Instruments', about: 'Says high, low or changing', params: [], label: () => '', leads: [{ x: -2, z: 6, name: 'tip', colour: '#F2B91D' }, { x: 2, z: 6, name: 'ground', colour: '#1A1C20' }], jack: (k) => [k ? 7.8 : -7.8, 1.7, 0],
  circuit: (q, n) => [{ id: q.id, type: 'resistor', params: { r: 1e6 }, nodes: [n(0), n(1)] }],
  build() { const g = new T.Group(), b = cyl(1.5, 1.5, 13, plastic('#26272A', 0.5), 0, 1.7, 0); b.rotation.z = Math.PI / 2; g.add(b); const t = cyl(0.15, 0.9, 2.4, metal('#C9CED6', 0.25), -7.6, 1.7, 0); t.rotation.z = Math.PI / 2; g.add(t); g.userData.m = ['#FF2412', '#1DFF5A', '#FFC400'].map((c, k) => { const m = new T.MeshStandardMaterial({ color: '#3A3632', emissive: c, emissiveIntensity: 0 }); g.add(box(1.4, 0.3, 1, 0.1, m, -3 + k * 2.6, 3.15, 0)); return m; }); return g; },
  live(g, r, q, dt, st) { const s = state(st, r, q); g.userData.m.forEach((m, k) => { m.emissiveIntensity = s === ['high', 'low', 'changing'][k] || (k < 2 && s === 'changing') ? 1.6 : 0; }); },
  sample(m, r, q, dt, now, st) { const v = r[q.id]?.v; if (v == null) return; const b = v > 2 ? 1 : v < 0.8 ? 0 : null; if (b != null) { if (st.bit != null && st.bit !== b) st.flip = now; st.bit = b; } st.mid = b == null; st.now = now; }, readout: (q, r, st) => [['Reads', state(st, r, q)], ['Voltage', r[q.id]?.v ?? null, 'V']],
};
const state = (st, r, q) => (!r[q.id] ? 'nothing' : st.flip != null && st.now - st.flip < 0.25 && st.now >= st.flip ? 'changing' : st.mid ? 'neither' : st.bit ? 'high' : 'low');
