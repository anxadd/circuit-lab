// 74LS90: divides by 2 and by 5. Join QA to CLKB to count 0 to 9. Unwired reset pins count as high, so ground them.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '÷10', title: '74LS90', vcc: 4, gnd: 9,
  names: ['CLKB', 'R0(1)', 'R0(2)', 'NC', 'VCC', 'R9(1)', 'R9(2)', 'QC', 'QB', 'GND', 'QD', 'QA', 'NC', 'CLKA'],
  engine: logicChip({ type: 'chip-ls90', pins: 14, vcc: 4, gnd: 9, inputs: [13, 0, 1, 2, 5, 6], outputs: [11, 8, 7, 10], ttl: true,
    logic(i, was, L) { L.q ||= 0; L.r ||= 0; if (i[4] && i[5]) { L.q = 1; L.r = 4; } else if (i[2] && i[3]) L.q = L.r = 0; else { if (was?.[0] && !i[0]) L.q ^= 1; if (was?.[1] && !i[1]) L.r = (L.r + 1) % 5; } return [!!L.q, !!(L.r & 1), !!(L.r & 2), !!(L.r & 4)]; } }),
});
