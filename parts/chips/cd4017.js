// CD4017: counts to ten with one output high at a time.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '1–10', title: 'CD4017', vcc: 15, gnd: 7,
  names: ['Q5', 'Q1', 'Q0', 'Q2', 'Q6', 'Q7', 'Q3', 'GND', 'Q8', 'Q4', 'Q9', 'CO', 'CE (low)', 'CLK', 'RST', 'VDD'],
  engine: logicChip({ type: 'chip-cd4017', pins: 16, vcc: 15, gnd: 7, inputs: [13, 12, 14], outputs: [2, 1, 3, 6, 9, 0, 4, 5, 8, 10, 11], ohms: 400,
    logic(i, was, L) { L.q ||= 0; if (i[2]) L.q = 0; else if (was && i[0] && !i[1] && !(was[0] && !was[1])) L.q = (L.q + 1) % 10; return [...Array.from({ length: 10 }, (_, k) => k === L.q), L.q < 5]; } }),
});
