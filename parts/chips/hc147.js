// 74HC147: decimal to BCD priority encoder. Inputs and outputs are active low.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'ENC', title: '74HC147', vcc: 15, gnd: 7,
  names: ['4 (low)', '5 (low)', '6 (low)', '7 (low)', '8 (low)', 'C', 'B', 'GND', 'A', '9 (low)', '1 (low)', '2 (low)', '3 (low)', 'D', 'NC', 'VCC'],
  engine: logicChip({ type: 'chip-hc147', pins: 16, vcc: 15, gnd: 7, inputs: [10, 11, 12, 0, 1, 2, 3, 4, 9], outputs: [8, 6, 5, 13],
    logic(i) { const n = i.lastIndexOf(false) + 1; return [1, 2, 4, 8].map((b) => !(n & b)); } }),
});
