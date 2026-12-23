// Bipolar transistor: the Gummel-Poon equations without high-current effects,
// capacitance or lead resistance. PNP is the same with every sign flipped.
import { VT, hold, junction } from './junction.js';
import { GMIN } from '../engine/solve.js';
import * as C from '../engine/complex.js';

const [B, K, E] = [0, 1, 2]; // pins: base, collector, emitter

function model(p, vbe, vbc, gmin) {
  const f = junction(vbe, p.is, VT, gmin), r = junction(vbc, p.is, VT, gmin), ea = p.va > 0 ? 1 / p.va : 0, k = 1 - vbc * ea;
  return {
    ic: (f.i - r.i) * k - r.i / p.br, ib: f.i / p.bf + r.i / p.br,
    cbe: f.g * k, cbc: -r.g * k - (f.i - r.i) * ea - r.g / p.br, // slopes of ic
    bbe: f.g / p.bf, bbc: r.g / p.br, // slopes of ib
  };
}
function slopes(s, m) {
  s.transconductance(K, E, B, E, m.cbe); s.transconductance(K, E, B, K, m.cbc);
  s.transconductance(B, E, B, E, m.bbe); s.transconductance(B, E, B, K, m.bbc);
}

export const bjt = (type, name, sign, arrow) => ({
  type, name, prefix: 'Q', group: 'Semiconductors', nonlinear: true, active: true,
  pins: [{ name: 'base', x: -2, y: 0 }, { name: 'collector', x: 1, y: -2 * sign }, { name: 'emitter', x: 1, y: 2 * sign }],
  box: [-2, -2, 1.4, 2], main: { v: [K, E], i: K },
  params: [
    { key: 'bf', label: 'Current gain β', unit: '', default: 100, positive: true },
    { key: 'va', label: 'Early voltage', unit: 'V', default: 0, min: 0, hint: '0 leaves the Early effect out, as most textbook problems do. A real one is about 100 V.' },
    { key: 'is', label: 'Saturation current', unit: 'A', default: 1e-14, positive: true },
    { key: 'br', label: 'Reverse gain', unit: '', default: 1, positive: true },
  ],
  label: (p) => `β ${p.bf}`,
  draw: () => `<circle cx="4" cy="0" r="21"/><path d="M-40 0H-6M-6 -13V13M-6 -6L20 -22V-40M-6 6L20 22V40"/><path d="${arrow}"/>`,
  traces: [{ name: 'Vbe', unit: 'V', p: B, q: E }, { name: 'Vce', unit: 'V', p: K, q: E }, { name: 'Ib', unit: 'A', current: B }, { name: 'Ic', unit: 'A', current: K }],
  facts(p, r) {
    const vbe = sign * (r.pinV[B] - r.pinV[E]), vbc = sign * (r.pinV[B] - r.pinV[K]), on = (v) => p.is * Math.exp(v / VT) > 1e-9, a = on(vbe), b = on(vbc);
    return [['Region', a && b ? 'saturated' : a ? 'active' : b ? 'reverse active' : 'cut off']];
  },

  links: () => [{ a: B, b: E, kind: 'conducts' }, { a: B, b: K, kind: 'conducts' }],
  stamp(s, p) {
    const old = s.memory.v || [0, 0];
    const vbe = hold(s, sign * s.v(B, E), old[0], VT, p.is), vbc = hold(s, sign * s.v(B, K), old[1], VT, p.is);
    s.memory.v = [vbe, vbc];
    const m = model(p, vbe, vbc, s.gmin);
    slopes(s, m);
    s.current(K, E, sign * (m.ic - m.cbe * vbe - m.cbc * vbc));
    s.current(B, E, sign * (m.ib - m.bbe * vbe - m.bbc * vbc));
  },
  currents(s, p) {
    const m = model(p, sign * s.v(B, E), sign * s.v(B, K), s.gmin);
    return [sign * m.ib, sign * m.ic, -sign * (m.ib + m.ic)];
  },
  stampAC(s, p) { slopes(s, model(p, sign * s.opV(B, E), sign * s.opV(B, K), GMIN)); },
  currentsAC(s, p) {
    const m = model(p, sign * s.opV(B, E), sign * s.opV(B, K), GMIN), be = s.v(B, E), bc = s.v(B, K);
    const ic = C.add(C.mul(be, m.cbe), C.mul(bc, m.cbc)), ib = C.add(C.mul(be, m.bbe), C.mul(bc, m.bbc));
    return [ib, ic, C.neg(C.add(ib, ic))];
  },
});
