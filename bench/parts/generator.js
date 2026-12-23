import { box, knob, cabinet, legend, screen, cyl, metal, plastic, FONT, T } from '../kit.js';
import { format } from '../../parts/units.js';
import { waveAt } from '../../parts/waveforms.js';

const wave = (p) => ({ wave: p.wave, amp: p.amp, freq: p.freq, phase: 0, offset: p.offset, duty: p.duty, low: 0, high: 0, delay: 0, width: 1 });
export default {
  type: 'generator', foot: [27, 17], name: 'Signal generator', prefix: 'FG', group: 'Instruments', about: 'Sine, square and triangle',
  params: [{ key: 'on', label: 'Output', choices: [['1', 'On'], ['0', 'Off']], default: '1' }, { key: 'wave', label: 'Shape', choices: [['sine', 'Sine'], ['square', 'Square'], ['triangle', 'Triangle']], default: 'sine' }, { key: 'freq', label: 'Frequency', unit: 'Hz', default: 2, positive: true, min: 0.01, max: 1e6, quick: [1, 50, 1000, 10000] }, { key: 'amp', label: 'Amplitude (peak)', unit: 'V', default: 5, min: 0, max: 15, slide: true, step: 0.1 }, { key: 'offset', label: 'DC offset', unit: 'V', default: 0, min: -10, max: 10, slide: true, step: 0.1 }, { key: 'duty', label: 'Square: high for', unit: '%', default: 50, min: 1, max: 99, slide: true }],
  label: (p) => `${format(p.freq, 'Hz')} ${p.wave}`,
  leads: [{ x: -2, z: 22, name: 'output', colour: '#D4362B' }, { x: 2, z: 22, name: 'ground', colour: '#1A1C20' }], jack: (k) => [8.6 + (k ? 0.6 : -0.6), 3.4, 9.6],
  circuit: (q, n) => (q.params.on === '1' ? [{ id: q.id, type: 'voltage-signal', params: wave(q.params), nodes: [`${q.id}.in`, n(1)], zero: 1 }, { id: `${q.id}.r`, type: 'resistor', params: { r: 50 }, nodes: [`${q.id}.in`, n(0)] }] : []),
  build() {
    const g = cabinet(27, 12.6, 16), front = 8.4, s = screen(13.4, 8.4, 448, '#04080D'); s.position.set(-5, 7.4, front + 0.16); g.add(box(14.2, 9.2, 0.2, 0.15, plastic('#050505', 0.15), -5, 7.4, front), s);
    const k = knob(1.75, 1.9, '#2A2B2E'), h = new T.Group(); k.rotation.x = Math.PI / 2; h.position.set(6, 9.6, front); h.add(k); k.userData.control = { drag: 'freq', log: true }; g.add(h);
    const b = box(2.4, 1.6, 0.7, 0.25, plastic('#B9B6AF', 0.45), 10.4, 9.6, front + 0.25); b.userData.control = { tap: (p) => ({ wave: { sine: 'square', square: 'triangle', triangle: 'sine' }[p.wave] }) }; g.add(b);
    const j = cyl(0.85, 0.85, 1.4, metal('#C4C1BA', 0.3), 8.6, 3.4, front + 0.6); j.rotation.x = Math.PI / 2; g.add(j, legend(27, 13, front - 0.02, [['Frequency', 6, 6.8], ['Shape', 10.4, 8], ['Output', 5.4, 3.4]])); g.userData.s = s; g.userData.k = k; return g;
  },
  live(g, r, q) { const p = q.params; g.userData.k.rotation.y = -Math.log10(p.freq); g.userData.s.userData.draw(JSON.stringify(p), (c, w, h) => { c.strokeStyle = '#16232E'; for (let k = 1; k < 8; k++) { c.beginPath(); c.moveTo((k * w) / 8, 90); c.lineTo((k * w) / 8, h); c.stroke(); } c.fillStyle = p.on === '1' ? '#E9E6DF' : '#6E6B66'; c.font = `600 58px ${FONT}`; c.fillText(format(p.freq, 'Hz'), 18, 60); c.font = `500 34px ${FONT}`; c.textAlign = 'right'; c.fillText(p.on === '1' ? `${format(p.amp, 'V')} peak` : 'Output off', w - 16, 56); if (p.on !== '1') return; c.strokeStyle = '#FFD23F'; c.lineWidth = 5; c.shadowColor = '#FFD23F'; c.shadowBlur = 14; c.beginPath(); const top = p.amp || 1; for (let x = 0; x <= w; x++) { const v = waveAt({ ...wave(p), freq: 1, offset: 0 }, (x / w) * 2, true) / top; c.lineTo(x, 182 - v * 62); } c.stroke(); }); },
  readout: (q, r) => (r[q.id] ? [['Now at', r[q.id].v, 'V'], ['Giving', -r[q.id].i, 'A']] : []),
};
