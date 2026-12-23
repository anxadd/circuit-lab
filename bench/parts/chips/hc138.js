// 74HC138: 3-to-8 decoder. The chosen output goes low.
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

export default dip({
  type: 'hc138', title: '74HC138', about: '3 to 8 decoder', vcc: 15, gnd: 7,
  names: ['A', 'B', 'C', 'G2A (low)', 'G2B (low)', 'G1', 'Y7', 'GND', 'Y6', 'Y5', 'Y4', 'Y3', 'Y2', 'Y1', 'Y0', 'VCC'],
  engine: logicChip({ type: 'chip-hc138', pins: 16, vcc: 15, gnd: 7, inputs: [0, 1, 2, 3, 4, 5], outputs: [14, 13, 12, 11, 10, 9, 8, 6],
    logic: ([a, b, c, ga, gb, g]) => Array.from({ length: 8 }, (_, k) => !(g && !ga && !gb && k === a + 2 * b + 4 * c)) }),
});
