// 74HC595: serial in, 8 latched outputs. QH* feeds the next chip.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'SRG8', title: '74HC595', vcc: 15, gnd: 7,
  names: ['QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH', 'GND', 'QH*', 'CLR (low)', 'CLK', 'LATCH', 'OE (low)', 'SER', 'QA', 'VCC'],
  engine: logicChip({ type: 'chip-hc595', pins: 16, vcc: 15, gnd: 7, inputs: [13, 10, 11, 9, 12], outputs: [14, 0, 1, 2, 3, 4, 5, 6, 8],
    logic(i, was, L) { L.r ||= new Array(8).fill(false); L.q ||= new Array(8).fill(false); const old = L.r; if (!i[3]) L.r = new Array(8).fill(false); else if (was && i[1] && !was[1]) L.r = [was[0], ...L.r.slice(0, 7)]; if (was && i[2] && !was[2]) L.q = [...old]; return [...(i[4] ? new Array(8).fill(null) : L.q), L.r[7]]; } }),
});
