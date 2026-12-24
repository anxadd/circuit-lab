// 74HC139: two 2 to 4 decoders. The chosen output goes low.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'DEC', title: '74HC139', vcc: 15, gnd: 7,
  names: ['1G (low)', '1A', '1B', '1Y0', '1Y1', '1Y2', '1Y3', 'GND', '2Y3', '2Y2', '2Y1', '2Y0', '2B', '2A', '2G (low)', 'VCC'],
  engine: logicChip({ type: 'chip-hc139', pins: 16, vcc: 15, gnd: 7, inputs: [0, 1, 2, 14, 13, 12], outputs: [3, 4, 5, 6, 11, 10, 9, 8],
    logic: (i) => [0, 3].flatMap((k) => [0, 1, 2, 3].map((n) => i[k] || n !== i[k + 1] + 2 * i[k + 2])) }),
});
