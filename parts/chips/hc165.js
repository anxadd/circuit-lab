// 74HC165: 8-bit shift register, parallel in.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'SRG8', title: '74HC165', vcc: 15, gnd: 7,
  names: ['LOAD (low)', 'CLK', 'E', 'F', 'G', 'H', 'QH̅', 'GND', 'QH', 'SER', 'A', 'B', 'C', 'D', 'INH', 'VCC'],
  engine: logicChip({ type: 'chip-hc165', pins: 16, vcc: 15, gnd: 7, inputs: [0, 1, 14, 9, 10, 11, 12, 13, 2, 3, 4, 5], outputs: [8, 6],
    logic(i, was, L) { L.r ||= new Array(8).fill(false); if (!i[0]) L.r = i.slice(4); else if (was && (i[1] || i[2]) && !(was[1] || was[2])) L.r = [was[3], ...L.r.slice(0, 7)]; return [L.r[7], !L.r[7]]; } }),
});
