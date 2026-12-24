// LM393: two comparators whose outputs only pull low, so each needs a pull-up.
import { drawn } from './drawn.js';
import { switching } from './switching.js';

const [V, G] = [7, 3], PAIR = [[2, 1, 0], [4, 5, 6]]; // + in, − in, out
export default drawn({
  sign: '>', title: 'LM393', vcc: V, gnd: G, names: ['1 OUT', '1 − in', '1 + in', 'GND', '2 + in', '2 − in', '2 OUT', 'VCC'],
  engine: Object.assign(switching({ type: 'chip-393', count: 8, home: G, delay: 1e-6,
    sense: (v, p, L) => { const top = v[V] - v[G]; return [top > 1.9, top < -0.6, ...PAIR.map(([a, b], k) => v[a] - v[b] > (L.bits?.[k + 2] ? -5e-4 : 5e-4))]; },
    react: (b) => (b[0] ? [b[2], b[3]] : [true, true]), elements: (L) => [[V, G, L.bits?.[1] ? 0.4 : 1e-4], ...PAIR.flatMap(([, , o], k) => (L.out[k] === false ? [[o, G, 1 / 40, 0.05]] : []))] }), { inputs: [2, 1, 4, 5], outputs: [0, 6] }),
});
