// Op-amp with high gain that falls off with frequency (one pole), and an output
// that stops dead at its limits. Inputs draw no current; the output has no
// resistance. No offset, slew rate or current limit.
//   away from the limits:  dVo/dt = 2π GBW (V+ − V− − Vo / A)
// `memory.at` says where the output is: 0 free, 1 at the top limit, −1 bottom.
import * as C from '../engine/complex.js';

const [P, N, O] = [0, 1, 2];
const limit = (p, at) => (at > 0 ? p.high : p.low);

export default {
  type: 'opamp', name: 'Op-amp', prefix: 'OA', group: 'Semiconductors',
  nonlinear: true, active: true, branches: 1, states: 1,
  pins: [{ name: '+ input', x: -2, y: 1 }, { name: '− input', x: -2, y: -1 }, { name: 'output', x: 3, y: 0 }],
  box: [-2, -2, 3, 2], main: { v: [O], i: O },
  params: [
    { key: 'high', label: 'Highest output', unit: 'V', default: 13, hint: 'A 741 on ±15 V reaches about ±13 V.' },
    { key: 'low', label: 'Lowest output', unit: 'V', default: -13 },
    { key: 'a', label: 'Open-loop gain', unit: '', default: 1e5, min: 10 },
    { key: 'gbw', label: 'Gain-bandwidth', unit: 'Hz', default: 1e6, positive: true },
  ],
  validate: (p) => (p.high > p.low ? null : 'the highest output must be above the lowest.'),
  label: () => '',
  draw: () => '<path d="M-24 -36V36L36 0Z"/><path d="M-40 -20H-24M-40 20H-24M36 0H60"/>',
  marks: [{ x: -0.75, y: -1, t: '−' }, { x: -0.75, y: 1, t: '+' }],
  traces: [{ name: 'output', unit: 'V', p: O }, { name: 'input difference', unit: 'V', p: P, q: N }, { name: 'output I', unit: 'A', current: O }],
  facts: (p, r) => [['Output', Math.abs(r.pinV[O] - p.high) < 1e-6 ? 'at its upper limit' : Math.abs(r.pinV[O] - p.low) < 1e-6 ? 'at its lower limit' : 'within its limits']],

  links: () => [{ a: O, kind: 'voltage' }, { a: P, b: N, kind: 'open' }],
  initial: (p) => Math.min(p.high, Math.max(p.low, 0)),
  stateValue: (s) => s.v(O),
  stateRate(s, p) { return s.memory.at ? 0 : 2 * Math.PI * p.gbw * (s.v(P, N) - s.v(O) / p.a); },
  stamp(s, p) {
    const w = 2 * Math.PI * p.gbw, { alpha, beta } = s.ddt(0), slope = alpha / w + 1 / p.a, free = (s.v(P, N) - beta / w) / slope;
    let at = s.memory.at || 0;
    const was = at, tiny = 1e-9 * (p.high - p.low);
    if (s.memory.fresh) { s.memory.fresh = false; s.markLimited(); } // try this limit as given
    else if (!at) {
      const v = s.v(O);
      if (v > p.high + tiny) at = 1; else if (v < p.low - tiny) at = -1;
      // Just came off this same limit? Then only the opposite one can hold. (In Time it travels there instead.)
      if (s.mode === 'dc' && at && at === s.memory.left) at = -at;
      s.memory.left = 0;
    } else if (at > 0 ? free < p.high - tiny : free > p.low + tiny) { s.memory.left = at; at = 0; }
    if (at !== was) s.markLimited();
    s.memory.at = at;
    s.branch(0, O);
    if (at) s.equation(0, [[O, undefined, 1]], [], limit(p, at));
    else s.equation(0, [[O, undefined, slope], [P, N, -1]], [], -beta / w);
  },
  currents: (s) => [0, 0, s.i()],
  stuck: (m) => !!m.at,
  otherLimit: (m) => (m.at ? { at: -m.at, fresh: true } : null),
  stampAC(s, p) {
    s.branch(0, O);
    if (s.memory.at) s.equation(0, [[O, undefined, 1]], [], 0);
    else s.equation(0, [[O, undefined, C.add(C.mul(s.jw, 1 / (2 * Math.PI * p.gbw)), 1 / p.a)], [P, N, -1]], [], 0);
  },
  currentsAC: (s) => [0, 0, s.i()],
};
