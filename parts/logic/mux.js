// Multiplexer: S picks which input reaches Y. S0 is the lowest bit.
import { chip, input, output } from './chip.js';

const wide = (p) => Number(p.size || 4);
export default {
  type: 'mux', name: 'Multiplexer', prefix: 'MUX', group: 'Chips', digital: true,
  ...chip({ gap: 1, half: 1, title: (p) => `${wide(p)}:1`, sides: (p) => ({ left: Array.from({ length: wide(p) }, (_, k) => input(`I${k}`)), right: [output('Y')], bottom: Array.from({ length: Math.log2(wide(p)) }, (_, k) => input(`S${k}`)).reverse() }) }),
  params: [{ key: 'size', label: 'Inputs', choices: [[2, '2'], [4, '4'], [8, '8']], default: 4 }],
  evaluate(i, m, p) {
    // With an unknown select bit, Y is known only if every reachable input agrees.
    const n = wide(p), can = Array.from({ length: n }, (_, k) => k).filter((k) => Array.from({ length: Math.log2(n) }, (_, b) => i[`S${b}`]).every((s, b) => s == null || s === ((k >> b) & 1))).map((k) => i[`I${k}`]);
    return { Y: can.every((v) => v === can[0]) ? can[0] : null };
  },
};
