// Three-phase supply. The frequency can be turned too, as a variable-frequency
// drive does, so motors can be run at other speeds.
import { box, cyl, knob, cabinet, legend, screen, plastic, metal, FONT, WIDE, T } from '../kit.js';
import { rms, watts } from './transformer.js';

const NAME = ['L1', 'L2', 'L3', 'neutral'], INK = ['#A8462A', '#3A3B3E', '#8B8F96', '#2557B8'], X = [-9, -4.4, 0.2, 4.8];
export default {
  type: 'threephase', foot: [30, 20], name: 'Three-phase supply', prefix: 'AC', group: 'AC and three-phase', about: 'Up to 415 V between lines, 5 to 60 Hz',
  params: [{ key: 'on', label: 'Output', choices: [['1', 'On'], ['0', 'Off']], default: '1' }, { key: 'v', label: 'Between lines (RMS)', unit: 'V', default: 400, min: 0, max: 415, slide: true, step: 1 }, { key: 'f', label: 'Frequency', unit: 'Hz', default: 50, min: 5, max: 60, slide: true, step: 1 }], label: (p) => `${p.v} V, ${p.f} Hz`,
  pins: () => NAME.map((name, k) => ({ x: X[k], z: 12, name })), post: (k) => [X[k], 3.6, 11.8],
  circuit: (q, n) => (q.params.on === '1' ? [0, -120, 120].flatMap((phase, k) => [{ id: `${q.id}.${k + 1}`, type: 'voltage-signal', params: { wave: 'sine', amp: (q.params.v * Math.SQRT2) / Math.sqrt(3), freq: q.params.f, phase, offset: 0 }, nodes: [`${q.id}.i${k}`, n(3)], zero: 1 }, { id: `${q.id}.r${k + 1}`, type: 'resistor', params: { r: 0.1 }, nodes: [`${q.id}.i${k}`, n(k)] }]) : []),
  build() {
    const g = cabinet(30, 16, 18), f = 9.4, s = screen(14.6, 7.6, 560, '#060707'); s.position.set(-5.2, 11, f + 0.16); g.add(box(15.4, 8.4, 0.2, 0.15, plastic('#050505', 0.15), -5.2, 11, f), s); const ks = [['v', 6.6], ['f', 11.6]].map(([key, x]) => { const k = knob(1.8, 2, '#2A2B2E'), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(x, 11.4, f); h.add(k); k.userData.control = { drag: key, per: key === 'v' ? 2 : 0.3 }; g.add(h); return k; });
    const pw = box(3, 1.9, 0.8, 0.3, plastic('#2E8F57', 0.4, { emissive: '#1E7A45', emissiveIntensity: 0.5 }), 11, 4, f + 0.3); pw.userData.control = { tap: (p) => ({ on: p.on === '1' ? '0' : '1' }) }; g.add(pw); X.forEach((x, k) => { const p = cyl(0.95, 1.15, 1.7, plastic(INK[k], 0.35), x, 3.6, f + 0.9), m = cyl(0.45, 0.45, 1.1, metal('#D9B457', 0.25), x, 3.6, f + 2.1); p.rotation.x = m.rotation.x = Math.PI / 2; g.add(p, m); });
    g.add(legend(30, 16, f - 0.02, [['Volts', 6.6, 8.2], ['Hertz', 11.6, 8.2], ...['L1', 'L2', 'L3', 'N'].map((t, k) => [t, X[k], 5.7])])); g.userData = { s, ks }; return g;
  },
  live(g, r, q) { const p = q.params, on = p.on === '1'; g.userData.ks[0].rotation.y = -(p.v / 415 - 0.5) * 5; g.userData.ks[1].rotation.y = -(p.f / 60 - 0.5) * 5; g.userData.s.userData.draw(`${on}${p.v}${p.f}`, (c, w, h) => { c.fillStyle = on ? '#E9E6DF' : '#5B6473'; c.font = `400 40px ${WIDE}`; c.fillText(on ? `${p.v} V  ${p.f} Hz` : 'Output off', 22, 58); if (!on) return; [0, 1, 2].forEach((j) => { c.strokeStyle = c.shadowColor = ['#FF6A3D', '#FFD23F', '#4FC3FF'][j]; c.lineWidth = 4; c.shadowBlur = 10; c.beginPath(); for (let x = 0; x <= w; x += 3) c.lineTo(x, 180 - Math.sin((x / w) * Math.PI * 4 - (j * Math.PI * 2) / 3) * 80 * (p.v / 415)); c.stroke(); }); }); },
  stress: (q, r, st) => ({ level: Math.max(st?.avg?.i1 || 0, st?.avg?.i2 || 0, st?.avg?.i3 || 0) / 32, slow: 0.3, why: 'more than 32 A came out of one line, so its breaker tripped. Look for a short', fuse: true }), death: 'fuse',
  gauge: (q, st) => ({ v: q.params.on === '1' ? q.params.v : 0, i: ((st.avg?.i1 || 0) + (st.avg?.i2 || 0) + (st.avg?.i3 || 0)) / 3, w: Math.abs(st.power?.w || 0) }),
  sample: (m, r, q, dt, now, st) => { const s = [1, 2, 3].map((k) => r[`${q.id}.${k}`]).filter(Boolean); if (s.length) watts(st, { pinV: s.flatMap((x) => x.pinV), pinI: s.flatMap((x) => x.pinI) }, dt); rms((st.avg ||= {}), { i1: r[`${q.id}.r1`]?.i, i2: r[`${q.id}.r2`]?.i, i3: r[`${q.id}.r3`]?.i }, dt); }, readout: (q, r, st) => (st.avg?.i1 == null ? [] : [1, 2, 3].map((k) => [`Line ${k}`, st.avg[`i${k}`], 'A'])),
};
