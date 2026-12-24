// The latching devices: SCR, TRIAC, DIAC and UJT. Each is on or off, and turns
// over exactly when a voltage or current crosses its limit. When on, it looks
// like a fixed drop with a small resistance. Turn-on and turn-off are instant,
// and the rate-of-rise effects of real ones are left out.
import { switching } from './chips/switching.js';

const V1 = 0.9, RON = 0.05, RG = 20, VG = 0.65, LEAK = 1e-7;
const common = (type, name, prefix, pins, more) => ({ ...more, type, name, prefix, group: 'Semiconductors', pins, labelTop: true });
// How hard the gate is driven, from its voltage: a 0.65 V drop and 20 ohms
const gate = (v) => Math.max(0, (v - VG) / RG);

const trigger = [{ key: 'igt', label: 'Gate current to turn on', unit: 'A', default: 0.005, positive: true }, { key: 'ih', label: 'Holding current', unit: 'A', default: 0.01, positive: true }, { key: 'vbo', label: 'Breaks over by itself at', unit: 'V', default: 600, positive: true }];
export const scr = common('scr', 'SCR (thyristor)', 'SCR', [{ name: 'anode', x: -2, y: 0 }, { name: 'gate', x: 1, y: 2 }, { name: 'cathode', x: 2, y: 0 }], {
  ...switching({ type: 'scr', count: 3, home: 2, delay: 1e-6,
    sense(v, p, L) { const a = v[0] - v[2], g = v[1] - v[2], on = !!L.out[0]; return [on ? a > V1 + (gate(g) > p.igt ? 0 : RON * p.ih) : a > 1.2 && (gate(g) > p.igt || a > p.vbo), g > VG]; },
    react: (b) => [b[0], b[1]], elements: (L) => [L.out[0] ? [0, 2, 1 / RON, V1] : [0, 2, LEAK], L.out[1] ? [1, 2, 1 / RG, VG] : [1, 2, 1e-5]] }),
  params: trigger, box: [-2, -1, 2, 2], main: { v: [0, 2], i: 0 }, label: () => '',
  draw: () => '<path d="M-40 0H-10M10 0H40M10 -12V12M10 6L20 18V40"/><path d="M-10 -12L10 0L-10 12Z"/>',
  traces: [{ name: 'Vak', unit: 'V', p: 0, q: 2 }, { name: 'I', unit: 'A', current: 0 }, { name: 'Vgk', unit: 'V', p: 1, q: 2 }, { name: 'Ig', unit: 'A', current: 1 }],
  facts: (p, r) => [['State', Math.abs(r.pinI[0]) > p.ih * 0.5 ? 'on' : 'off']],
});
export const triac = common('triac', 'TRIAC', 'TR', [{ name: 'MT2', x: -2, y: 0 }, { name: 'gate', x: 1, y: 2 }, { name: 'MT1', x: 2, y: 0 }], {
  ...switching({ type: 'triac', count: 3, home: 2, delay: 1e-6,
    sense(v, p, L) { const a = v[0] - v[2], g = v[1] - v[2], on = L.out[0] || 0, fire = gate(Math.abs(g)) > p.igt || Math.abs(a) > p.vbo, keep = V1 + (gate(Math.abs(g)) > p.igt ? 0 : RON * p.ih); // a driven gate keeps it on below the holding current
      return [on > 0 ? a > keep : fire && a > 1.2, on < 0 ? a < -keep : fire && a < -1.2, g > VG, g < -VG]; },
    react: (b) => [b[0] ? 1 : b[1] ? -1 : 0, b[2] ? 1 : b[3] ? -1 : 0],
    elements: (L) => [L.out[0] ? [0, 2, 1 / RON, V1 * L.out[0]] : [0, 2, LEAK], L.out[1] ? [1, 2, 1 / RG, VG * L.out[1]] : [1, 2, 1e-5]] }),
  params: trigger, box: [-2, -1.2, 2, 2], main: { v: [0, 2], i: 0 }, label: () => '',
  draw: () => '<path d="M-40 0H-12M12 0H40M12 -22V22M-12 -22V22M12 12L20 22V40"/><path d="M-12 -21L12 -10.5L-12 0ZM12 21L-12 10.5L12 0Z"/>',
  traces: [{ name: 'V', unit: 'V', p: 0, q: 2 }, { name: 'I', unit: 'A', current: 0 }, { name: 'Ig', unit: 'A', current: 1 }],
  facts: (p, r) => [['State', Math.abs(r.pinI[0]) > p.ih * 0.5 ? 'on' : 'off']],
});
export const diac = common('diac', 'DIAC', 'DI', [{ name: 'A1', x: -2, y: 0 }, { name: 'A2', x: 2, y: 0 }], {
  ...switching({ type: 'diac', count: 2, home: 1, delay: 1e-7,
    sense(v, p, L) { const a = v[0] - v[1], on = L.out[0] || 0, keep = p.vbo - p.dv + 20 * 1e-3; return [on > 0 ? a > keep : a > p.vbo, on < 0 ? a < -keep : a < -p.vbo]; },
    react: (b) => [b[0] ? 1 : b[1] ? -1 : 0], elements: (L, p) => [L.out[0] ? [0, 1, 1 / 20, (p.vbo - p.dv) * L.out[0]] : [0, 1, LEAK]] }),
  params: [{ key: 'vbo', label: 'Breakover voltage', unit: 'V', default: 32, positive: true }, { key: 'dv', label: 'Drops by, once on', unit: 'V', default: 8, positive: true }],
  box: [-2, -1.2, 2, 1.2], label: (p) => `${p.vbo} V`, draw: () => '<path d="M-40 0H-12M12 0H40M12 -22V22M-12 -22V22"/><path d="M-12 -21L12 -10.5L-12 0ZM12 21L-12 10.5L12 0Z"/>',
  traces: [{ name: 'V', unit: 'V', p: 0, q: 1 }, { name: 'I', unit: 'A', current: 0 }], validate: (p) => (p.dv < p.vbo ? null : 'the drop has to be smaller than the breakover voltage.'),
});
// Off, the emitter only leaks. It fires at η Vbb + 0.6 V and stays on until its
// current falls below the valley.
export const ujt = common('ujt', 'UJT', 'Q', [{ name: 'emitter', x: -2, y: 0 }, { name: 'base 2', x: 1, y: -2 }, { name: 'base 1', x: 1, y: 2 }], {
  ...switching({ type: 'ujt', count: 3, home: 2, delay: 1e-7,
    sense: (v, p, L) => { const e = v[0] - v[2]; return [L.out[0] ? e > 1.5 + 10 * p.iv : e > p.eta * (v[1] - v[2]) + 0.6]; }, react: (b) => [b[0]],
    elements: (L, p) => [[1, 2, 1 / p.rbb], L.out[0] ? [0, 2, 1 / 10, 1.5] : [0, 2, 1e-8]] }),
  params: [{ key: 'eta', label: 'Stand-off ratio η', unit: '', default: 0.65, min: 0.3, max: 0.95 }, { key: 'rbb', label: 'Resistance between the bases', unit: 'Ω', default: 7000, positive: true }, { key: 'iv', label: 'Valley current', unit: 'A', default: 0.004, positive: true }],
  box: [-2, -2, 1.4, 2], main: { v: [0, 2], i: 0 }, label: (p) => `η ${p.eta}`,
  draw: () => '<circle cx="4" cy="0" r="21"/><path d="M-40 0H-18L-1 4M-1 -13V13M-1 -9H20V-40M-1 9H20V40"/><path d="M-10 -3L-1 4L-12 5"/>',
  traces: [{ name: 'Ve', unit: 'V', p: 0, q: 2 }, { name: 'Ie', unit: 'A', current: 0 }], facts: (p, r) => [['State', r.pinI[0] > p.iv * 0.5 ? 'fired' : 'waiting']],
});
