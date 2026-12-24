// Wattmeter. The current coil (M to L) goes in the line, the pressure coil (V to
// C) goes across it. Shows real power, and works out the power factor.
import { box, screen, digits, plastic, FONT, T } from '../kit.js';

export default {
  type: 'wattmeter', foot: [15, 11], name: 'Wattmeter', prefix: 'W', group: 'Instruments', about: 'Power, volts, amps and power factor', params: [], label: () => '',
  leads: [['M, current in', '#D4362B', -5], ['L, current out', '#F2B91D', -1.7], ['V, voltage +', '#2E6BD6', 1.7], ['C, voltage common', '#1A1C20', 5]].map(([name, colour, x]) => ({ x, z: 12, name, colour })), jack: (k) => [-5 + k * 3.4, 1.6, 5.7],
  circuit: (q, n) => [{ id: q.id, type: 'resistor', params: { r: 0.01 }, nodes: [n(0), n(1)] }, { id: `${q.id}.v`, type: 'resistor', params: { r: 2e6 }, nodes: [n(2), n(3)] }],
  build() { const g = new T.Group(), s = screen(12.6, 5.6, 520, '#0B120C'); g.add(box(15, 9.4, 10.4, 0.7, plastic('#3B4A3F', 0.55), 0, 4.8, 0), box(13.6, 6.6, 0.3, 0.2, plastic('#0C0E0D', 0.3), 0, 5.8, 5.2)); s.position.set(0, 5.8, 5.38); g.add(s); g.userData.s = s; return g; },
  live(g, r, q, dt, st) { const m = st.watt || {}, W = m.p ?? 0, t = Math.abs(W) >= 9999 ? 'OL' : W.toFixed(Math.abs(W) < 10 ? 3 : Math.abs(W) < 100 ? 2 : Math.abs(W) < 1000 ? 1 : 0); g.userData.s.userData.draw(`${t}${m.v?.toFixed(1)}${m.i?.toFixed(3)}`, (c, w, h) => { digits(c, t.padStart(t.includes('.') ? 6 : 5, ' '), 20, 22, 104, '#7CF29A'); c.fillStyle = '#7CF29A'; c.font = `600 50px ${FONT}`; c.textAlign = 'right'; c.fillText('W', w - 18, 120); c.font = `600 32px ${FONT}`; c.textAlign = 'left'; const a = (m.v || 0) * (m.i || 0); c.fillText(`${(m.v || 0).toFixed(1)} V   ${(m.i || 0).toFixed(3)} A   PF ${a > 1e-6 ? (Math.abs(W) / a).toFixed(2) : '--'}`, 22, h - 22); }); },
  sample(m, r, q, dt, now, st) { const i = r[q.id]?.i || 0, v = r[`${q.id}.v`]?.v || 0, k = (st.watt ||= {}); k.t = (k.t || 0) + dt; k.a = (k.a || 0) + v * i * dt; k.b = (k.b || 0) + v * v * dt; k.c = (k.c || 0) + i * i * dt; if (k.t >= 0.2) { k.p = k.a / k.t; k.v = Math.sqrt(k.b / k.t); k.i = Math.sqrt(k.c / k.t); k.t = k.a = k.b = k.c = 0; } },
  gauge: (q, st) => (st.watt?.p == null ? null : { v: st.watt.v, i: st.watt.i, w: st.watt.p }), readout: (q, r, st) => { const m = st.watt || {}; return m.p == null ? [] : [['Power', m.p, 'W'], ['Voltage', m.v, 'V'], ['Current', m.i, 'A'], ['Power factor', m.v * m.i > 1e-6 ? (Math.abs(m.p) / (m.v * m.i)).toFixed(3) : 'none']]; },
};
