// 74HC161: 4-bit counter. Counts up on the rising edge when both enables are high.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '0–15', title: '74HC161', vcc: 15, gnd: 7,
  names: ['CLR (low)', 'CLK', 'A', 'B', 'C', 'D', 'ENP', 'GND', 'LOAD (low)', 'ENT', 'QD', 'QC', 'QB', 'QA', 'RCO', 'VCC'],
  engine: logicChip({ type: 'chip-hc161', pins: 16, vcc: 15, gnd: 7, inputs: [0, 1, 2, 3, 4, 5, 6, 8, 9], outputs: [13, 12, 11, 10, 14],
    logic(i, was, L) { L.q ||= 0; if (!i[0]) L.q = 0; else if (was && i[1] && !was[1]) { if (!was[7]) L.q = was[2] + 2 * was[3] + 4 * was[4] + 8 * was[5]; else if (was[6] && was[8]) L.q = (L.q + 1) & 15; } return [!!(L.q & 1), !!(L.q & 2), !!(L.q & 4), !!(L.q & 8), L.q === 15 && i[8]]; } }),
});
