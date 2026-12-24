// 74HC148: 8 to 3 priority encoder. Inputs and outputs are active low.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'ENC', title: '74HC148', vcc: 15, gnd: 7,
  names: ['4 (low)', '5 (low)', '6 (low)', '7 (low)', 'EI (low)', 'A2', 'A1', 'GND', 'A0', '0 (low)', '1 (low)', '2 (low)', '3 (low)', 'GS', 'EO', 'VCC'],
  engine: logicChip({ type: 'chip-hc148', pins: 16, vcc: 15, gnd: 7, inputs: [9, 10, 11, 12, 0, 1, 2, 3, 4], outputs: [8, 6, 5, 13, 14],
    logic(i) { if (i[8]) return [true, true, true, true, true]; const n = i.lastIndexOf(false, 7); return n < 0 ? [true, true, true, true, false] : [!(n & 1), !(n & 2), !(n & 4), false, true]; } }),
});
