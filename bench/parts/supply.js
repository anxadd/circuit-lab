// Bench power supply. Holds its voltage until the current limit, then holds the
// current: the CC light comes on and the voltage drops, as on a real one.
import { box, cyl, knob, screen, digits, decal, plastic, metal, FONT, T } from '../kit.js';

export default {
  type: 'supply', name: 'Bench power supply', prefix: 'PS', group: 'Power', about: '0 to 30 V with a current limit',
  params: [{ key: 'on', label: 'Output', choices: [['1', 'On'], ['0', 'Off']], default: '1' }, { key: 'v', label: 'Voltage', unit: 'V', default: 5, min: 0, max: 30, slide: true, step: 0.1 }, { key: 'limit', label: 'Current limit', unit: 'A', default: 0.5, min: 0.005, max: 3, slide: true, step: 0.005 }],
  label: (p) => `${p.v} V`,
  pins: () => [{ x: -3.5, z: 14, name: '+' }, { x: 3.5, z: 14, name: '−' }], post: (k) => [k ? 3.5 : -3.5, 4.4, 14.6],
  circuit: (q, n) => (q.params.on === '1' ? [{ id: q.id, type: 'bench-supply', params: { v: q.params.v, limit: q.params.limit }, nodes: [n(0), n(1)], zero: 1 }] : []),
  build() {
    const g = new T.Group(); g.add(box(30, 23, 24, 0.9, plastic('#2C323D', 0.55), 0, 12.2, 0), box(28.6, 21.6, 0.5, 0.2, plastic('#12151B', 0.6), 0, 12.2, 12.1));
    const s = screen(16, 9.6, 512, '#080A0E'); s.position.set(-4.6, 17.2, 12.42); g.add(s, box(16.8, 10.4, 0.2, 0.1, plastic('#05070A', 0.2), -4.6, 17.2, 12.3));
    const put = (key, y, per) => { const k = knob(2.1, 2.1, '#2B313D'); k.rotation.x = Math.PI / 2; const h = new T.Group(); h.position.set(9.6, y, 12.3); h.add(k); k.userData.control = { drag: key, per }; g.add(h); return k; };
    g.userData.kv = put('v', 20, 0.1); g.userData.ki = put('limit', 13.2, 0.01);
    const pw = box(3.4, 2.2, 0.9, 0.3, plastic('#1F8A4C', 0.4), 9.6, 5.6, 12.6); pw.userData.control = { tap: (p) => ({ on: p.on === '1' ? '0' : '1' }) }; g.add(pw);
    for (const [x, c] of [[-3.5, '#D4362B'], [3.5, '#17191E']]) { const p = cyl(1.15, 1.3, 2, plastic(c, 0.35), x, 4.4, 13.2), m = cyl(0.55, 0.55, 1.2, metal('#D9B457', 0.25), x, 4.4, 14.5); p.rotation.x = m.rotation.x = Math.PI / 2; g.add(p, m); }
    const words = decal(28, 21, 700, (c) => { c.fillStyle = '#C9D3E4'; c.textAlign = 'center'; c.font = `600 26px ${FONT}`; for (const [t, x, y] of [['VOLTS', 590, 185], ['AMPS', 590, 350], ['OUTPUT', 590, 500], ['+', 262, 400], ['−', 438, 400]]) c.fillText(t[0] + t.slice(1).toLowerCase(), x, y); }); words.rotation.x = 0; words.position.set(0, 12.2, 12.4); g.add(words);
    for (const x of [-12, 12]) for (const z of [-9, 9]) g.add(cyl(1.1, 1.1, 0.8, plastic('#101216', 0.9), x, 0.4, z));
    g.userData.s = s; return g;
  },
  live(g, r, q) {
    const on = q.params.on === '1', x = r[q.id], v = on ? (x ? x.v : q.params.v) : 0, i = x ? Math.max(0, -x.i) : 0, cc = on && x && i > q.params.limit * 0.9999;
    g.userData.kv.rotation.y = -(q.params.v / 30 - 0.5) * 5; g.userData.ki.rotation.y = -(q.params.limit / 3 - 0.5) * 5;
    g.userData.s.userData.draw(`${on}${v.toFixed(2)}${i.toFixed(3)}${cc}`, (c, w) => { if (!on) { c.fillStyle = '#5B6473'; c.font = `600 60px ${FONT}`; c.fillText('Output off', 120, 175); return; } digits(c, v.toFixed(2).padStart(5, ' '), 24, 26, 100, '#FF4B3A'); digits(c, i.toFixed(3).padStart(5, ' '), 24, 172, 100, '#39F08A'); c.font = `600 54px ${FONT}`; c.fillStyle = '#FF4B3A'; c.fillText('V', w - 74, 128); c.fillStyle = '#39F08A'; c.fillText('A', w - 74, 274); c.font = `600 34px ${FONT}`; c.fillStyle = cc ? '#FFB02E' : '#39F08A'; c.fillText(cc ? 'CC' : 'CV', w - 74, 40); });
  },
  readout: (q, r) => (r[q.id] ? [['Output', r[q.id].v, 'V'], ['Current', -r[q.id].i, 'A'], ['State', -r[q.id].i > q.params.limit * 0.9999 ? 'at its current limit' : 'holding voltage']] : []),
};
