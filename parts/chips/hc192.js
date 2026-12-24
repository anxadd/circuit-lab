// 74HC192: up and down counter with two clocks. Hold the clock you aren’t using high.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '±1', title: '74HC192', vcc: 15, gnd: 7,
  names: ['B', 'QB', 'QA', 'DOWN', 'UP', 'QC', 'QD', 'GND', 'D', 'C', 'LOAD (low)', 'CO', 'BO', 'CLR', 'A', 'VCC'],
  engine: logicChip({ type: 'chip-hc192', pins: 16, vcc: 15, gnd: 7, inputs: [4, 3, 13, 10, 14, 0, 9, 8], outputs: [2, 1, 5, 6, 11, 12],
    logic(i, was, L) { L.q ||= 0; const [up, dn, clr, ld] = i; if (clr) L.q = 0; else if (!ld) L.q = i[4] + 2 * i[5] + 4 * i[6] + 8 * i[7]; else if (was && up && !was[0] && dn) L.q = (L.q > 8 ? 0 : L.q + 1); else if (was && dn && !was[1] && up) L.q = (L.q ? L.q - 1 : 9); return [1, 2, 4, 8].map((b) => !!(L.q & b)).concat(!(L.q === 9 && !up), !(L.q === 0 && !dn)); } }),
});
