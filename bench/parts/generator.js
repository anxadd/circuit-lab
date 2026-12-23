import { box, knob, screen, decal, plastic, FONT, T } from '../kit.js';
import { format } from '../../parts/units.js';
import { waveAt } from '../../parts/waveforms.js';

const wave = (p) => ({ wave: p.wave, amp: p.amp, freq: p.freq, phase: 0, offset: p.offset, duty: p.duty, low: 0, high: 0, delay: 0, width: 1 });
export default {
  type: 'generator', name: 'Signal generator', prefix: 'FG', group: 'Instruments', about: 'Sine, square and triangle',
  params: [{ key: 'on', label: 'Output', choices: [['1', 'On'], ['0', 'Off']], default: '1' }, { key: 'wave', label: 'Shape', choices: [['sine', 'Sine'], ['square', 'Square'], ['triangle', 'Triangle']], default: 'sine' }, { key: 'freq', label: 'Frequency', unit: 'Hz', default: 2, positive: true, min: 0.01, max: 1e6, quick: [1, 50, 1000, 10000] }, { key: 'amp', label: 'Amplitude (peak)', unit: 'V', default: 5, min: 0, max: 15, slide: true, step: 0.1 }, { key: 'offset', label: 'DC offset', unit: 'V', default: 0, min: -10, max: 10, slide: true, step: 0.1 }, { key: 'duty', label: 'Square: high for', unit: '%', default: 50, min: 1, max: 99, slide: true }],
  label: (p) => `${format(p.freq, 'Hz')} ${p.wave}`,
  leads: [{ x: -2, z: 22, name: 'output', colour: '#D4362B' }, { x: 2, z: 22, name: 'ground', colour: '#1A1C20' }], jack: (k) => [9 + (k ? 0.7 : -0.7), 3.6, 11.4],
  circuit: (q, n) => (q.params.on === '1' ? [{ id: q.id, type: 'voltage-signal', params: wave(q.params), nodes: [`${q.id}.in`, n(1)], zero: 1 }, { id: `${q.id}.r`, type: 'resistor', params: { r: 50 }, nodes: [`${q.id}.in`, n(0)] }] : []),
  build() {
    const g = new T.Group(); g.add(box(28, 13, 20, 0.8, plastic('#D7DCE4', 0.5), 0, 7.2, 0), box(26.8, 11.8, 0.4, 0.2, plastic('#1A1E27', 0.6), 0, 7.2, 10.05));
    const s = screen(14, 8.4, 448, '#04101E'); s.position.set(-5.2, 8, 10.3); g.add(s); const k = knob(2.1, 2, '#2B313D'), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(6.6, 8.8, 10.2); h.add(k); k.userData.control = { drag: 'freq', log: true }; g.add(h);
    const b = box(2.4, 1.6, 0.7, 0.25, plastic('#2A7DE1', 0.4), 11, 9.6, 10.4); b.userData.control = { tap: (p) => ({ wave: { sine: 'square', square: 'triangle', triangle: 'sine' }[p.wave] }) }; g.add(b);
    const w = decal(26, 11, 640, (c) => { c.fillStyle = '#C9D3E4'; c.textAlign = 'center'; c.font = `600 22px ${FONT}`; c.fillText('Frequency', 482, 160); c.fillText('Shape', 592, 130); c.fillText('Output', 545, 185); }); w.rotation.x = 0; w.position.set(0, 7.2, 10.28); g.add(w); g.userData.s = s; g.userData.k = k; return g;
  },
  live(g, r, q) { const p = q.params; g.userData.k.rotation.y = -Math.log10(p.freq); g.userData.s.userData.draw(JSON.stringify(p), (c, w, h) => { c.strokeStyle = '#12304F'; for (let k = 1; k < 8; k++) { c.beginPath(); c.moveTo((k * w) / 8, 90); c.lineTo((k * w) / 8, h); c.stroke(); } c.fillStyle = p.on === '1' ? '#7FE0FF' : '#46607A'; c.font = `600 58px ${FONT}`; c.fillText(format(p.freq, 'Hz'), 18, 60); c.font = `500 34px ${FONT}`; c.textAlign = 'right'; c.fillText(p.on === '1' ? `${format(p.amp, 'V')} peak` : 'Output off', w - 16, 56); if (p.on !== '1') return; c.strokeStyle = '#FFD23F'; c.lineWidth = 5; c.shadowColor = '#FFD23F'; c.shadowBlur = 14; c.beginPath(); const top = p.amp || 1; for (let x = 0; x <= w; x++) { const v = waveAt({ ...wave(p), freq: 1, offset: 0 }, (x / w) * 2, true) / top; c.lineTo(x, 182 - v * 62); } c.stroke(); }); },
  readout: (q, r) => (r[q.id] ? [['Now at', r[q.id].v, 'V'], ['Giving', -r[q.id].i, 'A']] : []),
};
