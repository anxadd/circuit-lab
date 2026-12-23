// 74HC04: six inverters
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  title: '74HC04', vcc: 13, gnd: 6, gate: ['1', true],
  names: ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND', '4Y', '4A', '5Y', '5A', '6Y', '6A', 'VCC'],
  engine: logicChip({ type: 'chip-hc04', pins: 14, vcc: 13, gnd: 6, inputs: [0, 2, 4, 8, 10, 12], outputs: [1, 3, 5, 7, 9, 11], logic: (i) => i.map((b) => !b) }),
});
