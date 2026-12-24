// 74HC164: 8-bit shift register, serial in.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'SRG8', title: '74HC164', vcc: 13, gnd: 6,
  names: ['A', 'B', 'QA', 'QB', 'QC', 'QD', 'GND', 'CLK', 'CLR (low)', 'QE', 'QF', 'QG', 'QH', 'VCC'],
  engine: logicChip({ type: 'chip-hc164', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 7, 8], outputs: [2, 3, 4, 5, 9, 10, 11, 12],
    logic(i, was, L) { L.r ||= new Array(8).fill(false); if (!i[3]) L.r = new Array(8).fill(false); else if (was && i[2] && !was[2]) L.r = [was[0] && was[1], ...L.r.slice(0, 7)]; return [...L.r]; } }),
});
