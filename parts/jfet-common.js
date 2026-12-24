// Junction FET, by the square law SPICE uses (Shichman-Hodges), with its two
// gate junctions. It conducts with no gate voltage and pinches off at Vp.
//   Idss = β Vp²
import { VT, hold, junction } from './junction.js';
import { channel, slow } from './mosfet-common.js';
import { GMIN } from '../engine/solve.js';
import * as C from '../engine/complex.js';

const [G, D, S] = [0, 1, 2], IS = 1e-14, own = (p) => ({ vth: -p.vp, k: (2 * p.idss) / p.vp ** 2, lambda: p.lambda });
function model(p, vgs, vgd, gmin) { const ch = channel(own(p), vgs, vgs - vgd), a = junction(vgs, IS, VT, gmin), b = junction(vgd, IS, VT, gmin); return { ch, a, b }; }
export const jfet = (type, name, sign, arrow) => ({
  type, name, prefix: 'J', group: 'Semiconductors', nonlinear: true, active: true,
  pins: [{ name: 'gate', x: -2, y: 0 }, { name: 'drain', x: 1, y: -2 * sign }, { name: 'source', x: 1, y: 2 * sign }], box: [-2, -2, 1.5, 2], main: { v: [D, S], i: D },
  params: [{ key: 'vp', label: 'Pinch-off voltage', unit: 'V', default: 3, positive: true, hint: 'Enter it as a positive number.' }, { key: 'idss', label: 'Idss', unit: 'A', default: 0.01, positive: true, hint: 'Drain current with the gate joined to the source.' }, { key: 'lambda', label: 'Channel-length λ', unit: '1/V', default: 0, min: 0 }],
  label: (p) => `Idss ${Number((p.idss * 1000).toPrecision(3))} mA`,
  draw: () => `<circle cx="7" cy="0" r="22"/><path d="M-40 0H0M0 -13V13M0 -9H20V-40M0 9H20V40"/><path d="${arrow}"/>`,
  traces: [{ name: 'Vgs', unit: 'V', p: G, q: S }, { name: 'Vds', unit: 'V', p: D, q: S }, { name: 'Id', unit: 'A', current: D }],
  facts(p, r) { const vgs = sign * (r.pinV[G] - r.pinV[S]), vds = sign * (r.pinV[D] - r.pinV[S]); return [['Region', vgs > 0.5 ? 'gate conducting' : vgs <= -p.vp ? 'pinched off' : vds < vgs + p.vp ? 'ohmic' : 'saturation']]; },
  links: () => [{ a: D, b: S, kind: 'conducts' }, { a: G, b: S, kind: 'conducts' }],
  stamp(s, p) {
    const old = s.memory.v || [0, 0]; let gs = slow(s, sign * s.v(G, S), old[0]), gd = slow(s, sign * s.v(G, D), old[1]); gs = hold(s, gs, old[0], VT, IS); gd = hold(s, gd, old[1], VT, IS); s.memory.v = [gs, gd];
    const { ch, a, b } = model(p, gs, gd, s.gmin), ds = gs - gd;
    s.transconductance(D, S, G, S, ch.gm); s.conductance(D, S, ch.gds); s.conductance(G, S, a.g); s.conductance(G, D, b.g);
    s.current(D, S, sign * (ch.i - ch.gm * gs - ch.gds * ds)); s.current(G, S, sign * (a.i - a.g * gs)); s.current(G, D, sign * (b.i - b.g * gd));
  },
  currents(s, p) { const { ch, a, b } = model(p, sign * s.v(G, S), sign * s.v(G, D), s.gmin); return [sign * (a.i + b.i), sign * (ch.i - b.i), -sign * (ch.i + a.i)]; },
  stampAC(s, p) { const { ch, a, b } = model(p, sign * s.opV(G, S), sign * s.opV(G, D), GMIN); s.transconductance(D, S, G, S, ch.gm); s.conductance(D, S, ch.gds); s.conductance(G, S, a.g); s.conductance(G, D, b.g); },
  currentsAC(s, p) { const { ch, a, b } = model(p, sign * s.opV(G, S), sign * s.opV(G, D), GMIN), i = C.add(C.mul(s.v(G, S), ch.gm), C.mul(s.v(D, S), ch.gds)), x = C.mul(s.v(G, S), a.g), y = C.mul(s.v(G, D), b.g); return [C.add(x, y), C.add(i, C.neg(y)), C.neg(C.add(i, x))]; },
});
