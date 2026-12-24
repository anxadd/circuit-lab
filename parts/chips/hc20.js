// 74HC20: Two 4-input NAND gates.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '&', title: '74HC20', vcc: 13, gnd: 6,
  names: ['1A', '1B', 'NC', '1C', '1D', '1Y', 'GND', '2Y', '2A', '2B', 'NC', '2C', '2D', 'VCC'],
  engine: logicChip({ type: 'chip-hc20', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 3, 4, 8, 9, 11, 12], outputs: [5, 7],
    logic: (i) => [0, 4].map((k) => !(i[k] && i[k + 1] && i[k + 2] && i[k + 3])) }),
});
