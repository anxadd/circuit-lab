// 74HC125: four buffers that let go of the line when their enable is high.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '▷', title: '74HC125', vcc: 13, gnd: 6,
  names: ['1OE (low)', '1A', '1Y', '2OE (low)', '2A', '2Y', 'GND', '3Y', '3A', '3OE (low)', '4Y', '4A', '4OE (low)', 'VCC'],
  engine: logicChip({ type: 'chip-hc125', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 3, 4, 9, 8, 12, 11], outputs: [2, 5, 7, 10],
    logic: (i) => [0, 2, 4, 6].map((k) => (i[k] ? null : i[k + 1])) }),
});
