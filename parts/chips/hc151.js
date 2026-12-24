// 74HC151: 8 to 1 multiplexer.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'MUX', title: '74HC151', vcc: 15, gnd: 7,
  names: ['D3', 'D2', 'D1', 'D0', 'Y', 'W', 'G (low)', 'GND', 'C', 'B', 'A', 'D7', 'D6', 'D5', 'D4', 'VCC'],
  engine: logicChip({ type: 'chip-hc151', pins: 16, vcc: 15, gnd: 7, inputs: [3, 2, 1, 0, 14, 13, 12, 11, 10, 9, 8, 6], outputs: [4, 5],
    logic(i) { const y = !i[11] && i[i[8] + 2 * i[9] + 4 * i[10]]; return [y, !y]; } }),
});
