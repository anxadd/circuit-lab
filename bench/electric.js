// Electrical models that only the 3D bench needs. Bench parts behave like real
// ones: the supply has a current limit and batteries sag, so shorting one gives
// a big current instead of an impossible one.
import { LIBRARY } from '../parts/index.js';
import { LIST } from './parts/index.js';
import { neg } from '../engine/complex.js';

// Bench supply: holds its voltage until the current reaches the limit, then
// holds the current instead (the CC light on a real one).
export const RS = 0.001;
const supply = {
  type: 'bench-supply', nonlinear: true, branches: 1, pins: [{ name: '+' }, { name: '−' }],
  params: [{ key: 'v', label: 'Voltage', default: 5, min: 0 }, { key: 'limit', label: 'Current limit', default: 1, positive: true }],
  links: () => [{ a: 0, b: 1, kind: 'conducts' }],
  stamp(s, p) {
    const out = -s.i(), v = s.v(0, 1), was = !!s.memory.cc;
    let cc = was;
    if (!cc && out > p.limit * (1 + 1e-9)) cc = true; else if (cc && v > p.v - RS * p.limit + 1e-9) cc = false;
    if (cc !== was) s.markLimited();
    s.memory.cc = cc; s.branch(0, 0, 1);
    if (cc) s.equation(0, [], [[0, 1]], -p.limit); else s.equation(0, [[0, 1, 1]], [[0, -RS]], p.v);
  },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s) { s.branch(0, 0, 1); if (s.memory.cc) s.equation(0, [], [[0, 1]], 0); else s.equation(0, [[0, 1, 1]], [[0, -RS]], 0); },
  currentsAC: (s) => [s.i(), neg(s.i())],
};
// Parts that bring their own electrical model carry it as `engine`.
export const BENCH_LIBRARY = { ...LIBRARY, 'bench-supply': supply, ...Object.fromEntries(LIST.filter((p) => p.engine).map((p) => [p.engine.type, p.engine])) };
