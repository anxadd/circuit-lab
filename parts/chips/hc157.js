// 74HC157: four 2 to 1 multiplexers with one select line.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'MUX', title: '74HC157', vcc: 15, gnd: 7,
  names: ['SEL', '1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3B', '3A', '4Y', '4B', '4A', 'G (low)', 'VCC'],
  engine: logicChip({ type: 'chip-hc157', pins: 16, vcc: 15, gnd: 7, inputs: [1, 2, 4, 5, 10, 9, 13, 12, 0, 14], outputs: [3, 6, 8, 11],
    logic: (i) => [0, 2, 4, 6].map((k) => !i[9] && i[k + (i[8] ? 1 : 0)]) }),
});
