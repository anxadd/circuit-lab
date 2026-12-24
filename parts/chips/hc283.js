// 74HC283: 4-bit full adder with carry in and out.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'Σ', title: '74HC283', vcc: 15, gnd: 7,
  names: ['S2', 'B2', 'A2', 'S1', 'A1', 'B1', 'C0', 'GND', 'C4', 'S4', 'B4', 'A4', 'S3', 'A3', 'B3', 'VCC'],
  engine: logicChip({ type: 'chip-hc283', pins: 16, vcc: 15, gnd: 7, inputs: [4, 2, 13, 11, 5, 1, 14, 10, 6], outputs: [3, 0, 12, 9, 8],
    logic(i) { const n = (k) => i[k] + 2 * i[k + 1] + 4 * i[k + 2] + 8 * i[k + 3], s = n(0) + n(4) + i[8]; return [1, 2, 4, 8, 16].map((b) => !!(s & b)); } }),
});
