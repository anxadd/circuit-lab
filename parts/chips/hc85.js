// 74HC85: 4-bit comparator. Tie A=B in high unless another one feeds it.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'A:B', title: '74HC85', vcc: 15, gnd: 7,
  names: ['B3', 'A<B in', 'A=B in', 'A>B in', 'A>B', 'A=B', 'A<B', 'GND', 'B0', 'A0', 'B1', 'A1', 'A2', 'B2', 'A3', 'VCC'],
  engine: logicChip({ type: 'chip-hc85', pins: 16, vcc: 15, gnd: 7, inputs: [9, 11, 12, 14, 8, 10, 13, 0, 1, 2, 3], outputs: [4, 5, 6],
    logic(i) { const n = (k) => i[k] + 2 * i[k + 1] + 4 * i[k + 2] + 8 * i[k + 3], a = n(0), b = n(4), [lt, eq, gt] = i.slice(8); return a > b ? [true, false, false] : a < b ? [false, false, true] : eq ? [false, true, false] : [!lt, false, !gt]; } }),
});
