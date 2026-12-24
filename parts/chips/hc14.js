// 74HC14: six Schmitt-trigger inverters. They switch at 53% going up and 31% going down.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  gate: ['⎍', true], title: '74HC14', vcc: 13, gnd: 6,
  names: ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND', '4Y', '4A', '5Y', '5A', '6Y', '6A', 'VCC'],
  engine: logicChip({ type: 'chip-hc14', pins: 14, vcc: 13, gnd: 6, inputs: [0, 2, 4, 8, 10, 12], outputs: [1, 3, 5, 7, 9, 11], trip: [0.31, 0.53],
    logic: (i) => i.map((a) => !a) }),
});
