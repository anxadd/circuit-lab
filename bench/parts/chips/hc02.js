// 74HC02: four 2-input NOR gates
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

export default dip({
  type: 'hc02', title: '74HC02', about: 'Four NOR gates', vcc: 13, gnd: 6,
  names: ['1Y', '1A', '1B', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4A', '4B', '4Y', 'VCC'],
  engine: logicChip({ type: 'chip-hc02', pins: 14, vcc: 13, gnd: 6, inputs: [1, 2, 4, 5, 7, 8, 10, 11], outputs: [0, 3, 9, 12], logic: (i) => [0, 2, 4, 6].map((k) => !(i[k] || i[k + 1])) }),
});
