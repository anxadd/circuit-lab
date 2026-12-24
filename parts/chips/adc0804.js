// ADC0804: turns a voltage into an 8-bit number. A conversion starts when WR
// goes from low to high and takes 100 µs; INTR then goes low. Tie WR to INTR and
// it keeps converting by itself. Its clock is taken as running, so the resistor
// and capacitor on CLK aren't checked.
import { drawn } from './drawn.js';
import { switching } from './switching.js';

const [V, G] = [19, 9];
export default drawn({
  sign: 'A/D', title: 'ADC0804', vcc: V, gnd: G, names: ['CS (low)', 'RD (low)', 'WR (low)', 'CLK IN', 'INTR', 'VIN+', 'VIN−', 'AGND', 'VREF/2', 'GND', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0', 'CLK R', 'VCC'],
  engine: Object.assign(switching({ type: 'chip-adc0804', count: 20, home: G, delay: 1e-4,
    sense(v, p, L) { const top = v[V] - v[G], on = top > 3.5, low = (k, j) => v[k] - v[G] < (L.bits?.[j] ? 1.6 : 1.2); L.seen = [v[5] - v[6], 2 * (v[8] - v[7])]; return [on, top < -0.6, low(0, 2), low(1, 3), low(2, 4)]; },
    react(b, was, L) {
      if (!b[0]) { delete L.q; return new Array(9).fill(null); }
      if (L.q == null || (was && was[4] && !b[4] && b[2])) { const [x, ref] = L.seen; L.q = Math.max(0, Math.min(255, Math.floor((x / Math.max(1e-6, ref)) * 256 + 0.5))); L.done = true; } else if (b[4] && b[2]) L.done = false;
      return [!L.done, ...Array.from({ length: 8 }, (_, k) => (b[2] && b[3] ? !!((L.q >> (7 - k)) & 1) : null))];
    },
    elements: (L) => [[V, G, L.bits?.[1] ? 0.4 : 2.6e-4], [V, 8, 1 / 2500], [8, 7, 1 / 2500], [7, G, 1], [5, 7, 1e-7], [6, 7, 1e-7], ...[4, 10, 11, 12, 13, 14, 15, 16, 17].flatMap((k, j) => (L.out[j] == null ? [] : [[k, L.out[j] ? V : G, 1 / 150]]))] }),
  { inputs: [0, 1, 2, 5, 6, 8], outputs: [17, 16, 15, 14, 13, 12, 11, 10, 4] }),
});
