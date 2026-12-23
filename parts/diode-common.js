// Everything a two-pin junction part needs, given its model:
//   model(params) -> { is, n, rs, bv, ibv, nbv }   (nbv defaults to n, as in SPICE)
// Series resistance rs is folded into one equation for the current, so there is
// no hidden node. Switching delay and capacitance are not modelled.
import { VT, hold, junction } from './junction.js';
import { GMIN } from '../engine/solve.js';
import { neg } from '../engine/complex.js';

function curve(m, v, gmin) {
  const f = junction(v, m.is, m.n * VT, gmin);
  if (m.bv) {
    const nz = (m.nbv || m.n) * VT, z = m.ibv * Math.exp(Math.min(-(v + m.bv) / nz, 700));
    f.i -= z - m.ibv * Math.exp(-m.bv / nz); f.g += z / nz;
  }
  return f;
}

export const junctionPart = (model) => ({
  nonlinear: true, branches: 1,
  links: () => [{ a: 0, b: 1, kind: 'conducts' }],
  stamp(s, p) {
    const m = model(p), old = s.memory.v ?? 0;
    let v = s.v(0, 1) - m.rs * s.i();
    if (m.bv && v < Math.min(0, -m.bv + 10 * (m.nbv || m.n) * VT)) v = -hold(s, -(v + m.bv), -(old + m.bv), (m.nbv || m.n) * VT, m.ibv * 1e-9) - m.bv;
    else v = hold(s, v, old, m.n * VT, m.is);
    s.memory.v = v;
    const { i, g } = curve(m, v, s.gmin);
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, -g]], [[0, 1 + g * m.rs]], i - g * v);
  },
  currents: (s) => [s.i(), -s.i()],
  stampAC(s, p) {
    const m = model(p), { g } = curve(m, s.opV(0, 1) - m.rs * s.opI(), GMIN);
    s.branch(0, 0, 1);
    s.equation(0, [[0, 1, -g]], [[0, 1 + g * m.rs]], 0);
  },
  currentsAC: (s) => [s.i(), neg(s.i())],
});
