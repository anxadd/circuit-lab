// L293D: four half-bridges, enough to drive two DC motors both ways or one
// stepper. The outputs lose about 1.4 V at the top and 1.2 V at the bottom.
import { drawn } from './drawn.js';
import { switching } from './switching.js';

const [VM, VL, G] = [7, 15, 3], CH = [[1, 2, 0], [6, 5, 0], [9, 10, 8], [14, 13, 8]]; // in, out, enable
export default drawn({
  sign: 'H', title: 'L293D', vcc: VL, gnd: G, names: ['EN12', '1A', '1Y', 'GND', 'GND 2', '2Y', '2A', 'VMOTOR', 'EN34', '3A', '3Y', 'GND 3', 'GND 4', '4Y', '4A', 'VCC'],
  engine: Object.assign(switching({ type: 'chip-l293d', count: 16, home: G, delay: 1e-6,
    sense(v, p, L) { const top = v[VL] - v[G], hi = (k, j) => v[k] - v[G] > (L.bits?.[j] ? 1.4 : 1.6); return [top > 3.5, hi(0, 1), hi(8, 2), ...CH.map(([a], j) => hi(a, j + 3)), ...CH.map(([, y]) => v[y] - v[VM] > 0.9), ...CH.map(([, y]) => v[y] - v[G] < -0.9)]; },
    react: (b) => [...CH.map(([, , e], j) => (b[0] && b[e ? 2 : 1] ? b[j + 3] : null)), ...b.slice(7)],
    elements: (L) => [[VL, G, 1e-3], [VM, G, 1e-4], [4, G, 100], [11, G, 100], [12, G, 100], ...CH.flatMap(([a, y], j) => [[a, G, 1e-5], ...(L.out[4 + j] ? [[y, VM, 1, 0.9]] : L.out[8 + j] ? [[G, y, 1, 0.9]] : L.out[j] === true ? [[VM, y, 1, 1.4]] : L.out[j] === false ? [[y, G, 1, 1.2]] : [])])] }),
  { inputs: [0, 1, 6, 8, 9, 14], outputs: [2, 5, 10, 13] }),
});
