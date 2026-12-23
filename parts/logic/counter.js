// Synchronous 4-bit counter. Counts 0 to N−1 and wraps. CLR' clears at once.
// CO is 1 on the last count while enabled, for chaining to the next EN.
import { chip, input, output, edgeParam, ticked } from './chip.js';

const bits = (q) => (q == null ? [null, null, null, null] : [0, 1, 2, 3].map((k) => (q >> k) & 1));

export default {
  type: 'counter', name: 'Counter', prefix: 'CNT', group: 'Chips', digital: true, shown: ['Q0', 'Q1', 'Q2', 'Q3'],
  ...chip({ gap: 1, half: 2, title: (p) => `${p.dir === 'down' ? 'down' : 'up'} 0–${p.mod - 1}`, sides: () => ({ left: [input('CLK', { edge: true }), input('EN', { optional: true, idle: 1 }), input("CLR'", { optional: true, idle: 1 })], right: [output('Q0'), output('Q1'), output('Q2'), output('Q3'), output('CO')] }) }),
  params: [
    { key: 'mod', label: 'Number of counts', unit: '', default: 10, min: 2, max: 16, whole: true },
    { key: 'dir', label: 'Direction', choices: [['up', 'Up'], ['down', 'Down']], default: 'up' }, edgeParam,
  ],
 
  start: () => ({ q: 0 }),
  evaluate(i, m, p) {
    const t = ticked(i.CLK, m, p), last = p.dir === 'down' ? 0 : p.mod - 1;
    if (t !== false && i.EN !== 0) m.q = t === null || i.EN == null || m.q == null ? null : p.dir === 'down' ? (m.q + p.mod - 1) % p.mod : (m.q + 1) % p.mod;
    if (i["CLR'"] === 0) m.q = 0; else if (i["CLR'"] == null && m.q !== 0) m.q = null;
    const [Q0, Q1, Q2, Q3] = bits(m.q), end = m.q == null ? null : m.q === last ? 1 : 0;
    return { Q0, Q1, Q2, Q3, CO: i.EN === 0 || end === 0 ? 0 : i.EN == null || end == null ? null : 1 };
  },
};
