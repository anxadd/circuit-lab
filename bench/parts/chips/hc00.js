// 74HC00: four 2-input NAND gates
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

export default dip({
  type: 'hc00', title: '74HC00', about: 'Four NAND gates', vcc: 13, gnd: 6,
  names: ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC'],
  engine: logicChip({ type: 'chip-hc00', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 3, 4, 8, 9, 11, 12], outputs: [2, 5, 7, 10], logic: (i) => [0, 2, 4, 6].map((k) => !(i[k] && i[k + 1])) }),
});
