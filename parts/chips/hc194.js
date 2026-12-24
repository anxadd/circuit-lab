// 74HC194: 4-bit universal shift register: hold, right, left or load.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'SRG', title: '74HC194', vcc: 15, gnd: 7,
  names: ['CLR (low)', 'SR', 'A', 'B', 'C', 'D', 'SL', 'GND', 'S0', 'S1', 'CLK', 'QD', 'QC', 'QB', 'QA', 'VCC'],
  engine: logicChip({ type: 'chip-hc194', pins: 16, vcc: 15, gnd: 7, inputs: [0, 10, 8, 9, 1, 6, 2, 3, 4, 5], outputs: [14, 13, 12, 11],
    logic(i, was, L) { L.r ||= [false, false, false, false]; const [clr, clk, s0, s1, sr, sl] = i; if (!clr) L.r = [false, false, false, false]; else if (was && clk && !was[1]) L.r = was[2] && was[3] ? was.slice(6) : was[2] ? [was[4], ...L.r.slice(0, 3)] : was[3] ? [...L.r.slice(1), was[5]] : L.r; return [...L.r]; } }),
});
