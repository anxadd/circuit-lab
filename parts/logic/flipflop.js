// Shared by the D, JK and T flip-flops.
//   next(inputs, q) -> the value to load on the clock edge
// PR' and CLR' act at once when 0, whatever the clock does. Unwired, they are 1.
import { chip, input, output, edgeParam, ticked } from './chip.js';
import { not } from './gates.js';

export const startParam = { key: 'q0', label: 'Starts at', choices: [['0', '0'], ['1', '1'], ['x', 'Unknown, like a real chip']], default: '0' };
export const startValue = (p) => ({ 0: 0, 1: 1, x: null })[p.q0];

export function flipflop(type, name, prefix, left, next) {
  return {
    type, name, prefix, group: 'Flip-flops', digital: true, shown: ['Q'],
    ...chip({ gap: 2, half: 1, sides: () => ({ left, right: [output('Q'), output("Q'")], top: [input("PR'", { optional: true, idle: 1, text: 'P' })], bottom: [input("CLR'", { optional: true, idle: 1, text: 'C' })] }) }),
    params: [edgeParam, startParam],
    start: (p) => ({ q: startValue(p) }),
    evaluate(i, m, p) {
      const t = ticked(i.CLK, m, p), set = i["PR'"], clr = i["CLR'"];
      if (t !== false) { const n = next(i, m.q); m.q = t || n === m.q ? n : null; }
      if (set === 0 && clr === 0) { m.q = null; return { Q: 1, "Q'": 1 }; } // both forced: not a valid use
      if (clr === 0) m.q = 0; else if (set === 0) m.q = 1;
      else if ((clr == null && m.q !== 0) || (set == null && m.q !== 1)) m.q = null;
      return { Q: m.q, "Q'": not(m.q) };
    },
  };
}
export const clk = input('CLK', { edge: true, text: '' });
export { input };
