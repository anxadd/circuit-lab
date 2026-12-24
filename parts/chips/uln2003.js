// ULN2003: seven Darlington switches that pull low, for relays and motors. COM
// joins the diodes that catch the kick from a coil.
import { drawn } from './drawn.js';
import { switching } from './switching.js';

const N = 7, G = 7, COM = 8, out = (k) => 15 - k;
export default drawn({
  sign: '▷7', title: 'ULN2003', vcc: COM, gnd: G, names: ['1A', '2A', '3A', '4A', '5A', '6A', '7A', 'GND', 'COM', '7Y', '6Y', '5Y', '4Y', '3Y', '2Y', '1Y'],
  engine: Object.assign(switching({ type: 'chip-uln2003', count: 16, home: G, delay: 1e-6,
    sense: (v, p, L) => [...Array.from({ length: N }, (_, k) => v[k] - v[G] > (L.bits?.[k] ? 1.9 : 2.2)), ...Array.from({ length: N }, (_, k) => v[out(k)] - v[COM] > 0.8), ...Array.from({ length: N }, (_, k) => v[out(k)] - v[G] > 0.7)],
    react: (b) => b, elements: (L) => Array.from({ length: N }, (_, k) => [[k, G, 1 / 5000], ...(L.out[k] && L.out[14 + k] ? [[out(k), G, 1, 0.7]] : []), ...(L.out[7 + k] ? [[out(k), COM, 1, 0.8]] : [])]).flat() }),
  { inputs: [0, 1, 2, 3, 4, 5, 6], outputs: [15, 14, 13, 12, 11, 10, 9] }),
  facts: (p, r) => Array.from({ length: N }, (_, k) => [`${k + 1}Y`, r.pinV[k] - r.pinV[G] > 2 ? 'pulling low' : 'off']),
});
