// Level-triggered. S = R = 1 is not allowed: the outputs show ? because what
// follows depends on which input lets go first.
import { chip, input, output } from './chip.js';
import { startParam, startValue } from './flipflop.js';
import { not, and } from './gates.js';

export default {
  type: 'sr-latch', name: 'SR latch', prefix: 'SR', group: 'Flip-flops', digital: true, shown: ['Q'],
  ...chip({ gap: 2, half: 1, sides: () => ({ left: [input('S'), input('EN', { optional: true, idle: 1 }), input('R')], right: [output('Q'), output("Q'")] }) }),
  params: [startParam],
  start: (p) => ({ q: startValue(p) }),
  evaluate(i, m) {
    const s = and([i.S, i.EN]), r = and([i.R, i.EN]);
    if (s === 1 && r === 1) m.q = null;
    else if (s === 1 && r === 0) m.q = 1;
    else if (s === 0 && r === 1) m.q = 0;
    else if (s !== 0 || r !== 0) { if (!((s === 0 && m.q === 0) || (r === 0 && m.q === 1))) m.q = null; }
    return { Q: m.q, "Q'": not(m.q) };
  },
};
