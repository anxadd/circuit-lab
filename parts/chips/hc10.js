// 74HC10: Three 3-input NAND gates.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '&', title: '74HC10', vcc: 13, gnd: 6,
  names: ['1A', '1B', '2A', '2B', '2C', '2Y', 'GND', '3Y', '3A', '3B', '3C', '1Y', '1C', 'VCC'],
  engine: logicChip({ type: 'chip-hc10', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 12, 2, 3, 4, 8, 9, 10], outputs: [11, 5, 7],
    logic: (i) => [0, 3, 6].map((k) => !(i[k] && i[k + 1] && i[k + 2])) }),
});
