// Handheld multimeter. In mA mode it is nearly a short circuit, as in real life,
// so touching it across a supply blows its fuse.
import { box, cyl, screen, digits, decal, plastic, FONT, T } from '../kit.js';

const MODES = [['off', 'Off'], ['v', 'Volts DC'], ['va', 'Volts AC'], ['ma', 'Milliamps DC'], ['maa', 'Milliamps AC'], ['ohm', 'Ohms'], ['dio', 'Diode test']], TURN = { off: 0, v: 0.62, va: 1.24, ma: 1.86, maa: 2.48, ohm: 3.1, dio: 3.72 }, FUSE = 0.4;
// What the display shows: [text, unit]
export function reading(q, r, m) {
  const x = r[q.id], mode = q.params.mode;
  if (mode === 'off') return ['', ''];
  if (mode === 'ma' || mode === 'maa') { if (q.broken) return ['FUSE', '']; const i = (mode === 'maa' ? m?.rms || 0 : x?.i || 0) * 1000; return [Math.abs(i) >= 1000 ? 'OL' : i.toFixed(Math.abs(i) < 10 ? 3 : Math.abs(i) < 100 ? 2 : 1), 'mA']; }
  if (mode === 'ohm') { const o = r[`${q.id}.t`]; if (!o || Math.abs(o.i) < 2.5e-8) return ['OL', 'MΩ']; const v = Math.max(0, (x?.v ?? 0) / -o.i); return v < 1000 ? [v.toFixed(1), 'Ω'] : v < 1e6 ? [(v / 1000).toPrecision(4), 'kΩ'] : v < 4e7 ? [(v / 1e6).toPrecision(4), 'MΩ'] : ['OL', 'MΩ']; }
  if (mode === 'dio') { const v = x?.v ?? 3; return v > 2.8 ? ['OL', 'V'] : [v.toFixed(3), 'V']; }
  const v = mode === 'va' ? m?.rms || 0 : m?.mean ?? x?.v ?? 0; return Math.abs(v) < 0.4 ? [(v * 1000).toFixed(1), 'mV'] : [v.toFixed(Math.abs(v) < 10 ? 3 : 2), 'V'];
}
export default {
  type: 'multimeter', foot: [17, 33], name: 'Multimeter', prefix: 'MM', group: 'Instruments', about: 'Drag its probes to any point', meter: true,
  params: [{ key: 'mode', label: 'Dial', choices: MODES, default: 'v' }], label: (p) => MODES.find(([k]) => k === p.mode)[1],
  leads: [{ x: -4, z: 34, name: 'red probe', colour: '#D4362B' }, { x: 4, z: 34, name: 'black probe', colour: '#1A1C20' }], jack: (k) => [k ? 3.6 : -3.6, 4.3, 14.8],
  circuit(q, n, st) {
    const m = q.params.mode;
    if (m === 'off' || (m.startsWith('ma') && st.broken)) return [];
    if (m.startsWith('ma')) return [{ id: q.id, type: 'resistor', params: { r: 1 }, nodes: [n(0), n(1)] }];
    if (m === 'dio') return [{ id: q.id, type: 'resistor', params: { r: 1e7 }, nodes: [n(0), n(1)] }, { id: `${q.id}.t`, type: 'voltage-dc', params: { v: 3 }, nodes: [`${q.id}.in`, n(1)] }, { id: `${q.id}.k`, type: 'resistor', params: { r: 2200 }, nodes: [`${q.id}.in`, n(0)] }]; // about 1 mA, like a real one
    const across = { id: q.id, type: 'resistor', params: { r: 1e7 }, nodes: [n(0), n(1)] };
    return m === 'ohm' ? [{ ...across, params: { r: 1e9 } }, { id: `${q.id}.t`, type: 'voltage-dc', params: { v: 1 }, nodes: [`${q.id}.in`, n(1)] }, { id: `${q.id}.k`, type: 'resistor', params: { r: 1000 }, nodes: [`${q.id}.in`, n(0)] }] : [across];
  },
  build() {
    const g = new T.Group(), b = new T.Group(); b.rotation.x = 0; g.add(b);
    b.add(box(17, 3.6, 33, 1.2, plastic('#D9861A', 0.7), 0, 1.9, 0), box(15, 1, 31, 0.7, plastic('#232426', 0.75), 0, 3.6, 0));
    const s = screen(12.6, 6.6, 420, '#B9C6A6'); s.rotation.x = -Math.PI / 2; s.position.set(0, 4.16, -10.4); b.add(s, box(13.6, 0.2, 7.6, 0.1, plastic('#0C0E12', 0.3), 0, 4.05, -10.4));
    const dial = new T.Group(); dial.position.set(0, 4.1, 2.2); dial.add(cyl(4, 4.2, 1, plastic('#12151B', 0.5), 0, 0.5, 0, 40), box(1.1, 0.7, 6.8, 0.3, plastic('#2F3541', 0.5), 0, 1.25, 0), box(0.4, 0.1, 1.5, 0, plastic('#F4F6FA', 0.5), 0, 1.65, -2.4)); dial.userData.control = { tap: (p) => ({ mode: MODES[(MODES.findIndex(([k]) => k === p.mode) + 1) % MODES.length][0] }) }; b.add(dial);
    const face = decal(14.6, 14.6, 512, (c, w) => { c.translate(w / 2, w / 2); c.fillStyle = '#E9EEF7'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [k, t] of [['off', 'OFF'], ['v', 'V⎓'], ['va', 'V~'], ['ma', 'mA'], ['maa', 'A~'], ['ohm', 'Ω'], ['dio', '▷|']]) { const a = -Math.PI / 2 + TURN[k] - 1.24; c.font = `600 40px ${FONT}`; c.fillStyle = k.startsWith('ma') ? '#FF9E4A' : '#E9EEF7'; c.fillText(t, Math.cos(a) * 208, Math.sin(a) * 208); } }); face.position.set(0, 4.13, 2.2); b.add(face);
    for (const [x, c] of [[-3.6, '#D4362B'], [3.6, '#0E1014']]) b.add(cyl(1.25, 1.25, 0.8, plastic(c, 0.5), x, 4, 12.6));
    g.userData = { s, dial }; return g;
  },
  live(g, r, q, dt, st) {
    const [t, u] = reading(q, r, st.meter); g.userData.dial.rotation.y += (-(TURN[q.params.mode] - 1.24) - g.userData.dial.rotation.y) * 0.25;
    g.userData.s.userData.draw(`${t}${u}`, (c, w, h) => { if (!u && t !== 'FUSE') return; if (t === 'FUSE') { c.fillStyle = '#1B2416'; c.font = `600 74px ${FONT}`; c.fillText('Fuse blown', 40, 135); return; } digits(c, t.replace('-', '-').padStart(t.includes('.') ? 6 : 5, ' '), 4, 34, 92, '#1B2416', 0.05); c.fillStyle = '#1B2416'; c.font = `600 50px ${FONT}`; c.textAlign = 'right'; c.fillText(u, w - 14, h - 22); });
  },
  // Averages for the DC display and RMS for the AC one, over about 0.2 s
  sample(m, r, q, dt) { const v = q.params.mode === 'maa' ? r[q.id]?.i : r[q.id]?.v; if (v == null) return; m.t = (m.t || 0) + dt; m.a = (m.a || 0) + v * dt; m.b = (m.b || 0) + v * v * dt; if (m.t >= 0.2 || (m.t > 0 && m.quick)) { m.mean = m.a / m.t; m.rms = Math.sqrt(Math.max(0, m.b / m.t - m.mean ** 2)); m.t = m.a = m.b = 0; } },
  stress: (q, r) => (q.params.mode.startsWith('ma') && r[q.id] ? { level: Math.abs(r[q.id].i) / FUSE, slow: 0.15, why: 'more than 400 mA went through it on the mA setting. An ammeter goes in series, never straight across a supply', fuse: true } : null), death: 'fuse',
  readout: (q, r, st) => { const [t, u] = reading(q, r, st.meter); return [['Reads', t ? `${t.replace('-', '−')} ${u}` : 'off']]; },
};
