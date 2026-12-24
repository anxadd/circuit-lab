// Two channels, 1 MΩ inputs, triggered on channel 1. The ground clip has to be
// connected or it has nothing to measure against, as on a real scope.
import { box, knob, cabinet, legend, screen, plastic, metal, cyl, FONT, T } from '../kit.js';
import { format } from '../../parts/units.js';
import { DIV_X, DIV_Y, windowOf, valueAt, measure, spectrum, nice } from '../scope-math.js';

export const CH = ['#FFD23F', '#35E0F0'], MATH = '#FF7DB8';
const steps = (list, unit) => list.map((v) => [v, `${format(v, unit)} per square`]);
export const rowsOf = (st) => st.held || st.log || [];
// Draws the screen. st holds the samples; st.cursors = [0..1, 0..1] across the
// screen when cursors are on. Returns what the panel shows beside it.
export function drawScope(c, w, h, q, st, detail) {
  const p = q.params, dx = w / DIV_X, dy = h / DIV_Y, log = rowsOf(st), size = Math.round(h / (detail === 'big' ? 24 : 15)), text = (t, x, y, col, align = 'left') => { c.fillStyle = col; c.textAlign = align; c.fillText(t, x, y); };
  c.font = `600 ${size}px ${FONT}`; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  const grid = () => { c.lineWidth = 1; for (let k = 1; k < DIV_X; k++) { c.strokeStyle = k === 5 ? '#2F5648' : '#16302A'; c.beginPath(); c.moveTo(k * dx, 0); c.lineTo(k * dx, h); c.stroke(); } for (let k = 1; k < DIV_Y; k++) { c.strokeStyle = k === 4 ? '#2F5648' : '#16302A'; c.beginPath(); c.moveTo(0, k * dy); c.lineTo(w, k * dy); c.stroke(); } };
  const pen = (col, pts) => { c.strokeStyle = c.shadowColor = col; c.lineWidth = Math.max(2, w / (detail === 'big' ? 380 : 260)); c.shadowBlur = w / 70; c.beginPath(); let on = false; for (const s of pts) { if (!s) { on = false; continue; } on ? c.lineTo(...s) : c.moveTo(...s); on = true; } c.stroke(); c.shadowBlur = 0; };
  grid(); const f = windowOf(log, p), rows = log.filter((s) => s[0] >= f.from - f.T0 / 50 && s[0] <= f.from + f.T0 * 1.02), on = [1, 2].map((k) => rows.some((s) => s[k] != null)), level = (v, vd, pos) => h / 2 - (v / vd + (pos || 0)) * dy;

  if (p.view === 'fft') {
    const all = [1, 2].map((k) => (on[k - 1] ? spectrum(log, k) : null)), live = all.filter(Boolean); if (!live.length) { text('Nothing to measure yet', w / 2, h / 2, '#C9F5DF', 'center'); return { fft: all }; }
    const most = Math.max(...live.flatMap((s) => s.peaks.filter((k) => k.v > (live[0].peaks[0]?.v || 0) * 0.02).map((k) => k.f)), live[0].step * 20), fmax = nice(most * 1.15), vmax = nice(Math.max(1e-6, ...live.map((s) => s.peaks[0]?.v || 0)) * 1.05);
    all.forEach((s, ch) => { if (!s) return; const pts = []; for (let i = 0; i < s.amp.length && i * s.step <= fmax; i++) pts.push([((i * s.step) / fmax) * w, h - 2 - (s.amp[i] / vmax) * (h - dy * 0.6)]); pen(CH[ch], pts); if (detail === 'big') s.peaks.slice(0, 4).forEach((k) => { const x = (k.f / fmax) * w; if (x < w) text(format(k.f, 'Hz', 3), Math.min(w - 40, Math.max(40, x)), Math.max(size * 2.4, h - 10 - (k.v / vmax) * (h - dy * 0.6)), CH[ch], 'center'); }); });
    text('0', 10, h - 8, '#9FC9B5'); text(format(fmax, 'Hz'), w - 10, h - 8, '#9FC9B5', 'right'); text(`Top of screen ${format(vmax * (h / (h - dy * 0.6)), 'V', 2)} peak`, 10, size * 1.3, '#C9F5DF'); return { fft: all };
  }
  if (p.view === 'xy') {
    if (!on[0] || !on[1]) { text('Connect both channels', w / 2, h / 2, '#C9F5DF', 'center'); return {}; } pen('#6BE39B', rows.map((s) => (s[1] == null || s[2] == null ? null : [w / 2 + (s[1] / p.v1 + p.pos1) * dy, level(s[2], p.v2, p.pos2)])));
    text(`Across: CH1 ${format(p.v1, 'V')}/sq`, 10, h - 10, CH[0]); text(`Up: CH2 ${format(p.v2, 'V')}/sq`, w - 10, h - 10, CH[1], 'right'); return {};
  }
  const X = (t) => ((t - f.from) / f.T0) * w; [0, 1].forEach((ch) => { if (on[ch]) pen(CH[ch], rows.map((s) => (s[1 + ch] == null ? null : [X(s[0]), level(s[1 + ch], ch ? p.v2 : p.v1, ch ? p.pos2 : p.pos1)]))); });
  const diff = p.math === 'diff' && on[0] && on[1]; if (diff) pen(MATH, rows.map((s) => (s[1] == null || s[2] == null ? null : [X(s[0]), level(s[1] - s[2], p.v1, 0)])));
  if (on[p.source === '2' ? 1 : 0]) { const y = p.source === '2' ? level(p.level, p.v2, p.pos2) : level(p.level, p.v1, p.pos1); if (y > 4 && y < h - 4) { c.fillStyle = CH[p.source === '2' ? 1 : 0]; c.beginPath(); c.moveTo(0, y - size / 2.4); c.lineTo(size / 1.6, y); c.lineTo(0, y + size / 2.4); c.fill(); } }
  [0, 1].forEach((ch) => text(on[ch] ? `CH${ch + 1}  ${format(ch ? p.v2 : p.v1, 'V')}/sq` : `CH${ch + 1} not connected`, ch ? w - 10 : 10, h - 10, CH[ch], ch ? 'right' : 'left')); if (diff) text('CH1 − CH2', w / 2, h - 10, MATH, 'center');
  text(`${format(p.tdiv, 's')}/sq`, 10, size * 1.3, '#C9F5DF'); text(st.held ? 'Frozen' : st.arm ? 'Waiting for trigger' : f.locked ? 'Triggered' : 'Auto', w - 10, size * 1.3, st.held ? '#FFAE3B' : '#C9F5DF', 'right');
  let cursors = null; if (st.cursors && detail) { const t = st.cursors.map((k) => f.from + k * f.T0); cursors = { dt: t[1] - t[0], v: [1, 2].map((ch) => t.map((k) => valueAt(log, k, ch))) }; st.cursors.forEach((k, j) => { const x = k * w; c.strokeStyle = '#EFECE5'; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); c.setLineDash([]); c.fillStyle = '#EFECE5'; c.fillRect(x - size * 0.7, 0, size * 1.4, size * 1.5); text('AB'[j], x, size * 1.15, '#111110', 'center'); [0, 1].forEach((ch) => { const v = cursors.v[ch][j]; if (v == null) return; c.fillStyle = CH[ch]; c.beginPath(); c.arc(x, level(v, ch ? p.v2 : p.v1, ch ? p.pos2 : p.pos1), size / 3, 0, 7); c.fill(); }); }); }
  return { stats: detail ? [1, 2].map((ch) => (on[ch - 1] ? measure(log, ch) : null)) : null, cursors };
}
export default {
  type: 'scope', foot: [39, 14], name: 'Oscilloscope', prefix: 'OS', group: 'Instruments', about: 'Watch voltages move',
  params: [{ key: 'tdiv', label: 'Time', choices: steps([1e-6, 1e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5], 's'), default: 0.1 }, { key: 'v1', label: 'Channel 1', choices: steps([0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200], 'V'), default: 2 }, { key: 'v2', label: 'Channel 2', choices: steps([0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200], 'V'), default: 2 }, { key: 'level', label: 'Trigger at', unit: 'V', default: 0, min: -400, max: 400, step: 0.1 }, { key: 'source', label: 'Trigger on', choices: [['1', 'Channel 1'], ['2', 'Channel 2']], default: '1' }, { key: 'edge', label: 'When it is', choices: [['rise', 'Rising'], ['fall', 'Falling']], default: 'rise' }, { key: 'pos1', label: 'Move channel 1 up', unit: 'squares', default: 0, min: -4, max: 4, slide: true, step: 0.5 }, { key: 'pos2', label: 'Move channel 2 up', unit: 'squares', default: 0, min: -4, max: 4, slide: true, step: 0.5 }, { key: 'math', label: 'Extra trace', choices: [['off', 'None'], ['diff', 'Channel 1 − channel 2']], default: 'off' }, { key: 'view', label: 'Show', choices: [['time', 'Voltage over time'], ['fft', 'Frequencies inside it (FFT)'], ['xy', 'Channel 2 against channel 1']], default: 'time' }],
  label: () => '', big: true,
  leads: [{ x: -4, z: 24, name: 'channel 1', colour: '#FFD23F' }, { x: 0, z: 24, name: 'channel 2', colour: '#35C4D6' }, { x: 4, z: 24, name: 'ground clip', colour: '#1A1C20' }], jack: (k) => [[5.8, 10.2, 14.6][k], 3.6, 8.2],
  circuit: (q, n) => [0, 1].map((k) => ({ id: `${q.id}.${k + 1}`, type: 'resistor', params: { r: 1e6 }, nodes: [n(k), n(2)] })),
  build() {
    const g = cabinet(39, 21, 13), front = 6.9, s = screen(22.8, 15.2, 640, '#020806'); s.position.set(-6.3, 12.2, front + 0.16); g.add(box(24, 16.4, 0.2, 0.2, plastic('#050505', 0.15), -6.3, 12.2, front), s);
    const put = (key, x, y, c, r = 1.5) => { const k = knob(r, 1.7, c), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(x, y, front); h.add(k); k.userData.control = { drag: key, list: true }; g.add(h); return k; };
    g.userData.knobs = [put('tdiv', 12.4, 17.4, '#2A2B2E', 1.9), put('v1', 9.4, 11, '#B98A1E'), put('v2', 15.4, 11, '#2C93A3')]; g.userData.s = s;
    g.add(legend(39, 21, front - 0.02, [['Time', 12.4, 14.3], ['Channel 1', 9.4, 8.5], ['Channel 2', 15.4, 8.5], ['1', 5.8, 5.9, 1], ['2', 10.2, 5.9, 1], ['Ground', 14.6, 5.9]]));
    for (const [x, c] of [[5.8, '#C9971A'], [10.2, '#2C93A3'], [14.6, '#3A3B3E']]) { const j = cyl(0.85, 0.85, 1.4, metal('#C4C1BA', 0.3), x, 3.6, front + 0.6), r = cyl(1.15, 1.15, 0.35, plastic(c, 0.5), x, 3.6, front + 0.1); j.rotation.x = r.rotation.x = Math.PI / 2; g.add(j, r); }
    return g;
  },
  live(g, r, q, dt, st) { const p = q.params, ch = this.params; g.userData.knobs.forEach((k, j) => { const spec = ch[j]; k.rotation.y = -(spec.choices.findIndex(([v]) => v === p[spec.key]) / spec.choices.length - 0.5) * 5; }); g.userData.s.userData.draw(`${st.logged || 0}${!!st.held}${!!st.arm}${JSON.stringify(p)}`, (c, w, h) => drawScope(c, w, h, q, st)); },
  // Keeps the last few screens of samples. `arm` freezes on the next full screen
  // that starts with a trigger.
  sample(m, r, q, dt, time, st) {
    if (st.arm && st.log?.length) { const f = windowOf(st.log, q.params); if (f.locked && f.from > st.arm) { st.held = st.log.slice(); st.arm = 0; } }
    const a = r[`${q.id}.1`], b = r[`${q.id}.2`]; const log = (st.log ||= []), gap = (q.params.tdiv * DIV_X) / 1500, last = log[log.length - 1]; if (last && last[0] > time) log.length = 0; if (last && time - last[0] < gap) return; log.push([time, a ? a.v : null, b ? b.v : null]); st.logged = (st.logged || 0) + 1; if (log.length > 7000 || (log.length > 50 && time - log[0][0] > q.params.tdiv * DIV_X * 4)) log.splice(0, log.length > 7000 ? 1000 : Math.max(1, log.findIndex((s) => time - s[0] <= q.params.tdiv * DIV_X * 3))); },
  readout: (q, r) => ['1', '2'].map((k) => [`Channel ${k}`, r[`${q.id}.${k}`] ? r[`${q.id}.${k}`].v : null, 'V']),
};
