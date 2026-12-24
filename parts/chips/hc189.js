// 74HC189: 16 words of 4 bits. It reads out inverted, like the real one. A real one wakes up with random contents and this one with zeros.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'RAM', title: '74HC189', vcc: 15, gnd: 7,
  names: ['A0', 'CS (low)', 'WE (low)', 'D1', 'O1', 'D2', 'O2', 'GND', 'O3', 'D3', 'O4', 'D4', 'A3', 'A2', 'A1', 'VCC'],
  engine: logicChip({ type: 'chip-hc189', pins: 16, vcc: 15, gnd: 7, inputs: [0, 14, 13, 12, 1, 2, 3, 5, 9, 11], outputs: [4, 6, 8, 10],
    logic(i, was, L) { L.m ||= new Array(16).fill(0); const at = i[0] + 2 * i[1] + 4 * i[2] + 8 * i[3]; if (!i[4] && !i[5]) L.m[at] = i[6] + 2 * i[7] + 4 * i[8] + 8 * i[9]; return i[4] || !i[5] ? [null, null, null, null] : [1, 2, 4, 8].map((b) => !(L.m[at] & b)); } }),
});
