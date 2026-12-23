// Turns a 4-bit number into the seven segments. A is the lowest bit. Outputs
// are 1 for lit. BCD mode blanks 10 to 15; hex mode shows A b C d E F.
import { chip, input, output } from './chip.js';

const SEG = 'abcdefg'.split('');
//             0     1     2     3     4     5     6     7     8     9     A     b     C     d     E     F
const LIT = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', SEG.join(''), 'abcdfg', 'abcefg', 'cdefg', 'adef', 'bcdeg', 'adefg', 'aefg'];

export default {
  type: 'seg-decoder', name: '7-segment decoder', prefix: 'DEC', group: 'Chips', digital: true,
  ...chip({ gap: 1, half: 2, title: (p) => (p.mode === 'hex' ? 'hex to 7-seg' : 'BCD to 7-seg'), sides: () => ({ left: ['A', 'B', 'C', 'D'].map((n) => input(n)), right: SEG.map((n) => output(n)) }) }),
  params: [{ key: 'mode', label: 'Above 9', choices: [['bcd', 'Blank'], ['hex', 'Show A to F']], default: 'bcd' }],
  evaluate(i, m, p) {
    const v = [i.A, i.B, i.C, i.D];
    if (v.includes(null)) return Object.fromEntries(SEG.map((s) => [s, null]));
    const n = v[0] + 2 * v[1] + 4 * v[2] + 8 * v[3], lit = n > 9 && p.mode !== 'hex' ? '' : LIT[n];
    return Object.fromEntries(SEG.map((s) => [s, lit.includes(s) ? 1 : 0]));
  },
};
