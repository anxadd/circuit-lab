// Two channels, 1 MΩ inputs, triggered on channel 1. The ground clip has to be
// connected or it has nothing to measure against, as on a real scope.
import { box, knob, screen, decal, plastic, metal, cyl, FONT, T } from '../kit.js';
import { format } from '../../parts/units.js';

export const CH = ['#FFD23F', '#35E0F0'], DIV_X = 10, DIV_Y = 8;
const steps = (list, unit) => list.map((v) => [v, `${format(v, unit)} per square`]);
export function drawScope(c, w, h, q, st, detail) {
  const p = q.params, dx = w / DIV_X, dy = h / DIV_Y, log = st.log || [], T0 = p.tdiv * DIV_X;
  c.lineWidth = 1; for (let k = 1; k < DIV_X; k++) { c.strokeStyle = k === 5 ? '#2F5648' : '#16302A'; c.beginPath(); c.moveTo(k * dx, 0); c.lineTo(k * dx, h); c.stroke(); } for (let k = 1; k < DIV_Y; k++) { c.strokeStyle = k === 4 ? '#2F5648' : '#16302A'; c.beginPath(); c.moveTo(0, k * dy); c.lineTo(w, k * dy); c.stroke(); }
  const end = log.length ? log[log.length - 1][0] : 0; let from = Math.max(log[0]?.[0] ?? 0, end - T0), locked = false;
  for (let k = log.length - 1; k > 0 && !locked; k--) if (log[k][0] <= end - T0 && log[k - 1][1] < p.level && log[k][1] >= p.level) { const [a, b] = [log[k - 1], log[k]]; from = a[0] + ((p.level - a[1]) / (b[1] - a[1] || 1)) * (b[0] - a[0]); locked = true; }
  const stats = [];
  for (const ch of [0, 1]) {
    const vd = ch ? p.v2 : p.v1; let hi = -Infinity, lo = Infinity, pen = false; c.strokeStyle = CH[ch]; c.lineWidth = Math.max(2, w / 260); c.lineJoin = 'round'; c.shadowColor = CH[ch]; c.shadowBlur = w / 60; c.beginPath();
    for (const s of log) { if (s[0] < from - T0 / 50 || s[0] > from + T0 * 1.02) continue; const v = s[1 + ch]; if (v == null) continue; hi = Math.max(hi, v); lo = Math.min(lo, v); const x = ((s[0] - from) / T0) * w, y = h / 2 - (v / vd) * dy; if (pen) c.lineTo(x, y); else { c.moveTo(x, y); pen = true; } }
    c.stroke(); c.shadowBlur = 0; stats.push(pen ? [hi, lo] : null);
  }
  c.font = `600 ${Math.round(h / 15)}px ${FONT}`; c.textBaseline = 'alphabetic';
  stats.forEach((s, ch) => { c.fillStyle = CH[ch]; c.textAlign = ch ? 'right' : 'left'; c.fillText(s ? `CH${ch + 1}  ${format(ch ? p.v2 : p.v1, 'V')}/sq${detail ? `   peak to peak ${format(s[0] - s[1], 'V', 3)}` : ''}` : `CH${ch + 1} not connected`, ch ? w - 10 : 10, h - 10); });
  c.fillStyle = '#C9F5DF'; c.textAlign = 'left'; c.fillText(`${format(p.tdiv, 's')}/sq`, 10, h / 13); c.textAlign = 'right'; c.fillText(st.gone ? '' : locked ? 'Triggered' : 'Auto', w - 10, h / 13);
}
export default {
  type: 'scope', name: 'Oscilloscope', prefix: 'OS', group: 'Instruments', about: 'Watch voltages move',
  params: [{ key: 'tdiv', label: 'Time', choices: steps([1e-6, 1e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5], 's'), default: 0.1 }, { key: 'v1', label: 'Channel 1', choices: steps([0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10], 'V'), default: 2 }, { key: 'v2', label: 'Channel 2', choices: steps([0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10], 'V'), default: 2 }, { key: 'level', label: 'Trigger at', unit: 'V', default: 0, min: -30, max: 30, slide: true, step: 0.1 }],
  label: () => '', big: true,
  leads: [{ x: -4, z: 24, name: 'channel 1', colour: '#FFD23F' }, { x: 0, z: 24, name: 'channel 2', colour: '#35C4D6' }, { x: 4, z: 24, name: 'ground clip', colour: '#1A1C20' }], jack: (k) => [[2, 7, 12][k], 3, 9.6],
  circuit: (q, n) => [0, 1].map((k) => ({ id: `${q.id}.${k + 1}`, type: 'resistor', params: { r: 1e6 }, nodes: [n(k), n(2)] })),
  build() {
    const g = new T.Group(); g.add(box(46, 25, 16, 1, plastic('#E3E7ED', 0.5), 0, 13.2, 0), box(44.6, 23.6, 0.5, 0.3, plastic('#1A1E27', 0.6), 0, 13.2, 8.05));
    const s = screen(27, 18, 640, '#03100C'); s.position.set(-7.6, 14.8, 8.36); g.add(s, box(28, 19, 0.3, 0.2, plastic('#05080B', 0.2), -7.6, 14.8, 8.2));
    const put = (key, x, y, c) => { const k = knob(1.8, 1.8, c), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(x, y, 8.3); h.add(k); k.userData.control = { drag: key, list: true }; g.add(h); return k; };
    g.userData.knobs = [put('tdiv', 14.6, 21, '#2B313D'), put('v1', 11.6, 14.6, '#C9971A'), put('v2', 17.8, 14.6, '#35B8CC')]; g.userData.s = s;
    const w = decal(44, 23, 880, (c) => { c.fillStyle = '#C9D3E4'; c.textAlign = 'center'; c.font = `600 24px ${FONT}`; c.fillText('Time', 732, 146); c.fillText('Volts 1', 672, 276); c.fillText('Volts 2', 796, 276); }); w.rotation.x = 0; w.position.set(0, 13.2, 8.34); g.add(w);
    for (const [x, c] of [[2, '#E8B92A'], [7, '#35B8CC'], [12, '#23272F']]) { const j = cyl(1, 1, 1.5, metal('#C9CED6', 0.3), x, 3, 8.8), r = cyl(1.3, 1.3, 0.4, plastic(c, 0.5), x, 3, 8.4); j.rotation.x = r.rotation.x = Math.PI / 2; g.add(j, r); }
    return g;
  },
  live(g, r, q, dt, st) { const p = q.params, ch = this.params; g.userData.knobs.forEach((k, j) => { const spec = ch[j]; k.rotation.y = -(spec.choices.findIndex(([v]) => v === p[spec.key]) / spec.choices.length - 0.5) * 5; }); g.userData.s.userData.draw(`${st.logged || 0}${JSON.stringify(p)}`, (c, w, h) => drawScope(c, w, h, q, st)); },
  // Keeps the last few screens of samples
  sample(m, r, q, dt, time, st) { const a = r[`${q.id}.1`], b = r[`${q.id}.2`]; const log = (st.log ||= []), gap = (q.params.tdiv * DIV_X) / 1500, last = log[log.length - 1]; if (last && last[0] > time) log.length = 0; if (last && time - last[0] < gap) return; log.push([time, a ? a.v : null, b ? b.v : null]); st.logged = (st.logged || 0) + 1; if (log.length > 7000 || (log.length > 50 && time - log[0][0] > q.params.tdiv * DIV_X * 4)) log.splice(0, log.length > 7000 ? 1000 : Math.max(1, log.findIndex((s) => time - s[0] <= q.params.tdiv * DIV_X * 3))); },
  readout: (q, r) => ['1', '2'].map((k) => [`Channel ${k}`, r[`${q.id}.${k}`] ? r[`${q.id}.${k}`].v : null, 'V']),
};
