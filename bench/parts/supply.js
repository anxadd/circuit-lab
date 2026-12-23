// Bench power supply. Holds its voltage until the current limit, then holds the
// current: the CC light comes on and the voltage drops, as on a real one.
import { box, cyl, knob, cabinet, legend, screen, digits, plastic, metal, FONT, T } from '../kit.js';

export default {
  type: 'supply', foot: [27, 20], name: 'Bench power supply', prefix: 'PS', group: 'Power', about: '0 to 30 V with a current limit',
  params: [{ key: 'on', label: 'Output', choices: [['1', 'On'], ['0', 'Off']], default: '1' }, { key: 'v', label: 'Voltage', unit: 'V', default: 5, min: 0, max: 30, slide: true, step: 0.1 }, { key: 'limit', label: 'Current limit', unit: 'A', default: 0.5, min: 0.005, max: 3, slide: true, step: 0.005 }],
  label: (p) => `${p.v} V`,
  pins: () => [{ x: -9, z: 11, name: '+' }, { x: -4, z: 11, name: '−' }], post: (k) => [k ? -4 : -9, 4.2, 11.6],
  circuit: (q, n) => (q.params.on === '1' ? [{ id: q.id, type: 'bench-supply', params: { v: q.params.v, limit: q.params.limit }, nodes: [n(0), n(1)], zero: 1 }] : []),
  build() {
    const g = cabinet(27, 17.6, 18), front = 9.4, s = screen(13.4, 7.9, 512, '#060707'); s.position.set(-5.2, 12.6, front + 0.16); g.add(box(14.2, 8.7, 0.2, 0.15, plastic('#050505', 0.15), -5.2, 12.6, front), s);
    const put = (key, y, per) => { const k = knob(1.75, 2, '#2A2B2E'), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(7.8, y, front); h.add(k); k.userData.control = { drag: key, per }; g.add(h); return k; };
    g.userData.kv = put('v', 14.4, 0.1); g.userData.ki = put('limit', 8.4, 0.01);
    const pw = box(3.2, 1.9, 0.8, 0.3, plastic('#2E8F57', 0.4, { emissive: '#1E7A45', emissiveIntensity: 0.5 }), 2.6, 4.2, front + 0.3); pw.userData.control = { tap: (p) => ({ on: p.on === '1' ? '0' : '1' }) }; g.add(pw);
    for (const [x, c] of [[-9, '#C23527'], [-4, '#151617']]) { const p = cyl(0.95, 1.15, 1.7, plastic(c, 0.35), x, 4.2, 10.2), n = cyl(1.3, 1.3, 0.3, metal('#B9B6AF', 0.35), x, 4.2, 9.5), m = cyl(0.45, 0.45, 1.1, metal('#D9B457', 0.25), x, 4.2, 11.5); for (const o of [p, n, m]) o.rotation.x = Math.PI / 2; g.add(p, n, m); }
    g.add(legend(27, 18, front - 0.02, [['Volts', 7.8, 11.1], ['Amps', 7.8, 5.1], ['Output', 2.6, 2.4], ['+', -9, 6.4, 1.2], ['−', -4, 6.4, 1.2]])); g.userData.s = s; return g;
  },
  live(g, r, q) {
    const on = q.params.on === '1', x = r[q.id], v = on ? (x ? x.v : q.params.v) : 0, i = x ? Math.max(0, -x.i) : 0, cc = on && x && i > q.params.limit * 0.9999;
    g.userData.kv.rotation.y = -(q.params.v / 30 - 0.5) * 5; g.userData.ki.rotation.y = -(q.params.limit / 3 - 0.5) * 5;
    g.userData.s.userData.draw(`${on}${v.toFixed(2)}${i.toFixed(3)}${cc}`, (c, w) => { if (!on) { c.fillStyle = '#5B6473'; c.font = `600 60px ${FONT}`; c.fillText('Output off', 120, 175); return; } digits(c, v.toFixed(2).padStart(5, ' '), 24, 26, 100, '#FF4B3A'); digits(c, i.toFixed(3).padStart(5, ' '), 24, 172, 100, '#39F08A'); c.font = `600 54px ${FONT}`; c.fillStyle = '#FF4B3A'; c.fillText('V', w - 74, 128); c.fillStyle = '#39F08A'; c.fillText('A', w - 74, 274); c.font = `600 34px ${FONT}`; c.fillStyle = cc ? '#FFB02E' : '#39F08A'; c.fillText(cc ? 'CC' : 'CV', w - 74, 40); });
  },
  readout: (q, r) => (r[q.id] ? [['Output', r[q.id].v, 'V'], ['Current', -r[q.id].i, 'A'], ['State', -r[q.id].i > q.params.limit * 0.9999 ? 'at its current limit' : 'holding voltage']] : []),
};
