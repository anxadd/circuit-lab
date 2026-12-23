// CD4511: drives a common-cathode 7-segment digit from a 4-bit number. Blank above 9.
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

const DIGIT = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '0011111', '1110000', '1111111', '1110011'];
export default dip({
  type: 'cd4511', title: 'CD4511', about: 'Number to 7-segment', vcc: 15, gnd: 7, max: 18,
  names: ['B', 'C', 'LT (low)', 'BL (low)', 'LE', 'D', 'A', 'GND', 'e', 'd', 'c', 'b', 'a', 'g', 'f', 'VDD'],
  engine: logicChip({ type: 'chip-cd4511', pins: 16, vcc: 15, gnd: 7, ohms: 30, inputs: [6, 0, 1, 5, 2, 3, 4], outputs: [12, 11, 10, 9, 8, 14, 13],
    logic([a, b, c, d, lt, bl, le], was, L) { if (!le || L.q == null) L.q = a + 2 * b + 4 * c + 8 * d; if (!lt) return Array(7).fill(true); return [...(bl && DIGIT[L.q] ? DIGIT[L.q] : '0000000')].map((x) => x === '1'); } }),
});
