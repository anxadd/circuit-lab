// 74LS47: drives a common-anode display. Outputs pull low to light a segment, so each needs a resistor.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: '7SEG', title: '74LS47', vcc: 15, gnd: 7,
  names: ['B', 'C', 'LT (low)', 'BI (low)', 'RBI (low)', 'D', 'A', 'GND', 'e', 'd', 'c', 'b', 'a', 'g', 'f', 'VCC'],
  engine: logicChip({ type: 'chip-ls47', pins: 16, vcc: 15, gnd: 7, inputs: [6, 0, 1, 5, 2, 3, 4], outputs: [12, 11, 10, 9, 8, 14, 13], ttl: true, open: [12, 11, 10, 9, 8, 14, 13], ohms: 15,
    logic(i) { const n = i[0] + 2 * i[1] + 4 * i[2] + 8 * i[3], [lt, bi, rbi] = i.slice(4), S = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg', 'deg', 'cdg', 'bfg', 'adfg', 'defg', '']; const on = !bi ? '' : !lt ? 'abcdefg' : !rbi && !n ? '' : S[n]; return [...'abcdefg'].map((s) => !on.includes(s)); } }),
});
