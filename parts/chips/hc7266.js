// 74HC7266: four XNOR gates, with the pinout of the 74LS266. Unlike the 266, it
// drives its outputs both ways, so it needs no pull-up.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  gate: ['=1', true], title: '74HC7266', vcc: 13, gnd: 6,
  names: ['1A', '1B', '1Y', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4Y', '4A', '4B', 'VCC'],
  engine: logicChip({ type: 'chip-hc7266', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 4, 5, 7, 8, 11, 12], outputs: [2, 3, 9, 10],
    logic: (i) => [0, 2, 4, 6].map((k) => i[k] === i[k + 1]) }),
});
