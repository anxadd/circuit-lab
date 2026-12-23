// Small LED meter. Handy when a lab needs five ammeters at once.
import { box, screen, digits, plastic, FONT, T } from '../kit.js';
import { digitsOf } from '../digits.js';

export default {
  type: 'panel', foot: [9.4, 5.2], name: 'Panel meter', prefix: 'M', group: 'Instruments', about: 'Small ammeter or voltmeter', meter: true,
  params: [{ key: 'kind', label: 'Measures', choices: [['ma', 'Milliamps, in series'], ['v', 'Volts, across']], default: 'ma' }], label: (p) => (p.kind === 'ma' ? 'mA' : 'V'),
  leads: [{ x: -2, z: 7, name: '+ lead', colour: '#D4362B' }, { x: 2, z: 7, name: '− lead', colour: '#1A1C20' }], jack: (k) => [k ? 1.6 : -1.6, 0.9, 2.9],
  circuit: (q, n) => [{ id: q.id, type: 'resistor', params: { r: q.params.kind === 'ma' ? 0.001 : 1e7 }, nodes: [n(0), n(1)] }],
  build(q) { const g = new T.Group(), b = new T.Group(); b.position.y = 0.2; g.add(b); b.add(box(9.4, 4.6, 5, 0.35, plastic('#14171D', 0.5), 0, 2.3, 0)); const s = screen(8.2, 3.3, 380, '#12060A'); s.position.set(0, 2.5, 2.54); b.add(s); g.userData.s = s; return g; },
  live(g, r, q, dt, st) { const x = r[q.id], a = q.params.kind === 'ma', v = a ? (st.meter?.meanI ?? x?.i ?? 0) * 1000 : st.meter?.mean ?? x?.v ?? 0, z = Math.abs(v), t = z >= 9999 ? 'OL' : v.toFixed(digitsOf(v)); g.userData.s.userData.draw(`${t}${a}${q.id}`, (c, w, h) => { digits(c, t.padStart(t.includes('.') ? 5 : 4, ' '), 8, 18, 88, a ? '#FF5340' : '#4FC3FF', 0.07); c.fillStyle = a ? '#FF9A86' : '#A9E1FF'; c.font = `600 34px ${FONT}`; c.textAlign = 'right'; c.fillText(a ? 'mA' : 'V', w - 12, h - 14); c.textAlign = 'left'; c.fillText(q.id, 10, h - 8); }); },
  sample(m, r, q, dt) { const x = r[q.id]; if (!x) return; m.t = (m.t || 0) + dt; m.a = (m.a || 0) + x.v * dt; m.c = (m.c || 0) + x.i * dt; if (m.t >= 0.2) { m.mean = m.a / m.t; m.meanI = m.c / m.t; m.t = m.a = m.c = 0; } },
  readout: (q, r) => (r[q.id] ? [q.params.kind === 'ma' ? ['Current', r[q.id].i, 'A'] : ['Voltage', r[q.id].v, 'V']] : []),
};
