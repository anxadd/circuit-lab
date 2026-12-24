// Variable AC supply (a variac behind an isolating transformer)
import { box, cyl, knob, cabinet, legend, screen, digits, plastic, metal, FONT, T } from '../kit.js';
import { rms, watts } from './transformer.js';

const track = (st, now, dt) => rms((st.avg ||= {}), now, dt);

export default {
  type: 'mains', foot: [24, 19], name: 'AC supply', prefix: 'AC', group: 'AC and three-phase', about: '0 to 260 V, 50 Hz, one phase',
  params: [{ key: 'on', label: 'Output', choices: [['1', 'On'], ['0', 'Off']], default: '1' }, { key: 'v', label: 'Voltage (RMS)', unit: 'V', default: 230, min: 0, max: 260, slide: true, step: 1 }, { key: 'f', label: 'Frequency', unit: 'Hz', default: 50, min: 10, max: 100, slide: true, step: 1 }], label: (p) => `${p.v} V, ${p.f} Hz`,
  pins: () => [{ x: -7, z: 11, name: 'live' }, { x: -2, z: 11, name: 'neutral' }], post: (k) => [k ? -2 : -7, 3.6, 11.2],
  circuit: (q, n) => (q.params.on === '1' ? [{ id: q.id, type: 'voltage-signal', params: { wave: 'sine', amp: q.params.v * Math.SQRT2, freq: q.params.f, phase: 0, offset: 0 }, nodes: [`${q.id}.in`, n(1)], zero: 1 }, { id: `${q.id}.r`, type: 'resistor', params: { r: 0.2 }, nodes: [`${q.id}.in`, n(0)] }] : []),
  build() {
    const g = cabinet(24, 14, 17), f = 8.9, s = screen(10, 5.4, 420, '#060707'); s.position.set(-4.6, 9.8, f + 0.16); g.add(box(10.8, 6.2, 0.2, 0.15, plastic('#050505', 0.15), -4.6, 9.8, f), s); const k = knob(2.6, 2.2, '#2A2B2E'), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(6.2, 9.4, f); h.add(k); k.userData.control = { drag: 'v', per: 1 }; g.add(h);
    const pw = box(3, 1.9, 0.8, 0.3, plastic('#2E8F57', 0.4, { emissive: '#1E7A45', emissiveIntensity: 0.5 }), 6.2, 3.6, f + 0.3); pw.userData.control = { tap: (p) => ({ on: p.on === '1' ? '0' : '1' }) }; g.add(pw); for (const [x, c] of [[-7, '#8A4B20'], [-2, '#2557B8']]) { const p = cyl(0.95, 1.15, 1.7, plastic(c, 0.35), x, 3.6, f + 0.9), m = cyl(0.45, 0.45, 1.1, metal('#D9B457', 0.25), x, 3.6, f + 2.1); p.rotation.x = m.rotation.x = Math.PI / 2; g.add(p, m); }
    g.add(legend(24, 14, f - 0.02, [['Volts AC', 6.2, 5.9], ['Live', -7, 5.6], ['Neutral', -2, 5.6]])); g.userData = { s, k }; return g;
  },
  live(g, r, q) { const on = q.params.on === '1'; g.userData.k.rotation.y = -(q.params.v / 260 - 0.5) * 5; g.userData.s.userData.draw(`${on}${q.params.v}${q.params.f}`, (c, w, h) => { if (!on) { c.fillStyle = '#5B6473'; c.font = `600 50px ${FONT}`; c.fillText('Output off', 80, 130); return; } digits(c, q.params.v.toFixed(0).padStart(3, ' '), 28, 60, 116, '#FF4B3A'); c.fillStyle = '#FF4B3A'; c.font = `600 50px ${FONT}`; c.textAlign = 'right'; c.fillText('V~', w - 18, 172); c.font = `600 30px ${FONT}`; c.fillText(`${q.params.f} Hz`, w - 18, 48); }); },
  stress: (q, r, st) => (r[q.id] ? { level: (st?.avg?.ia || 0) / 10, slow: 0.3, why: 'more than 10 A came out of it, so its breaker tripped. Look for a short', fuse: true } : null), death: 'fuse',
  gauge: (q, st) => ({ v: q.params.on === '1' ? q.params.v : 0, i: st.avg?.ia || 0, w: Math.abs(st.power?.w || 0) }), sample: (m, r, q, dt, now, st) => { track(st, { ia: r[q.id]?.i }, dt); watts(st, r[q.id], dt); }, readout: (q, r, st) => (r[q.id] ? [['Set to', q.params.v, 'V'], ['Giving', st.avg?.ia ?? null, 'A']] : []),
};
