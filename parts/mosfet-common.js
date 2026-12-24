// MOSFET: the square law (SPICE level 1), with the body tied to the source and
// the body diode that comes with it. No gate capacitance.
//   k is k'W/L, so in saturation Id = k/2 (Vgs - Vth)^2 (1 + λ Vds)
import { VT, hold, junction } from './junction.js';
import { GMIN } from '../engine/solve.js';
import * as C from '../engine/complex.js';

const [G, D, S] = [0, 1, 2], IS = 1e-14;

function square(p, vgs, vds) {
  const vov = vgs - p.vth, m = 1 + p.lambda * vds;
  if (vov <= 0) return { i: 0, gm: 0, gds: 0 };
  if (vds < vov) return { i: p.k * (vov - vds / 2) * vds * m, gm: p.k * vds * m, gds: p.k * (vov - vds) * m + p.k * (vov - vds / 2) * vds * p.lambda };
  return { i: (p.k / 2) * vov * vov * m, gm: p.k * vov * m, gds: (p.k / 2) * vov * vov * p.lambda };
}
// Channel current from drain to source with its slopes. The channel works both
// ways round, so for negative Vds swap the two ends.
export function channel(p, vgs, vds) {
  if (vds >= 0) return square(p, vgs, vds);
  const r = square(p, vgs - vds, -vds);
  return { i: -r.i, gm: -r.gm, gds: r.gm + r.gds };
}
function model(p, vgs, vds, gmin) {
  const ch = channel(p, vgs, vds), d = junction(-vds, IS, VT, gmin);
  return { i: ch.i - d.i, gm: ch.gm, gds: ch.gds + d.g };
}
export function slow(s, v, old) { // don't let one Newton step jump too far
  const most = Math.max(2, Math.abs(old));
  if (Math.abs(v - old) <= most) return v;
  s.markLimited();
  return old + Math.sign(v - old) * most;
}

export const mosfet = (type, name, sign, arrow) => ({
  type, name, prefix: 'M', group: 'Semiconductors', nonlinear: true, active: true,
  pins: [{ name: 'gate', x: -2, y: 0 }, { name: 'drain', x: 1, y: -2 * sign }, { name: 'source', x: 1, y: 2 * sign }],
  box: [-2, -2, 1.5, 2], main: { v: [D, S], i: D },
  params: [
    { key: 'vth', label: 'Threshold voltage', unit: 'V', default: 2, min: 0, hint: sign < 0 ? 'Enter it as a positive number.' : undefined },
    { key: 'k', label: "k'W/L", unit: 'A/V²', default: 0.1, positive: true },
    { key: 'lambda', label: 'Channel-length λ', unit: '1/V', default: 0, min: 0 },
  ],
  label: (p) => `Vth ${p.vth} V`,
  draw: () => `<circle cx="7" cy="0" r="22"/><path d="M-40 0H-8M-8 -12V12M-2 -15V-8M-2 -3.5V3.5M-2 8V15M-2 -11.5H20V-40M-2 11.5H20V40M-2 0H20V11.5"/><path d="${arrow}"/>`,
  traces: [{ name: 'Vgs', unit: 'V', p: G, q: S }, { name: 'Vds', unit: 'V', p: D, q: S }, { name: 'Id', unit: 'A', current: D }],
  facts(p, r) {
    const vgs = sign * (r.pinV[G] - r.pinV[S]), vds = sign * (r.pinV[D] - r.pinV[S]);
    return [['Region', vds < -0.3 && vgs <= p.vth ? 'body diode conducting' : vgs <= p.vth ? 'off' : vds < vgs - p.vth ? 'triode' : 'saturation']];
  },

  links: () => [{ a: D, b: S, kind: 'conducts' }, { a: G, b: S, kind: 'open' }],
  stamp(s, p) {
    const old = s.memory.v || [0, 0];
    const vgs = slow(s, sign * s.v(G, S), old[0]);
    let vds = slow(s, sign * s.v(D, S), old[1]);
    vds = -hold(s, -vds, -old[1], VT, IS);
    s.memory.v = [vgs, vds];
    const m = model(p, vgs, vds, s.gmin);
    s.transconductance(D, S, G, S, m.gm); s.conductance(D, S, m.gds);
    s.current(D, S, sign * (m.i - m.gm * vgs - m.gds * vds));
  },
  currents(s, p) { const i = sign * model(p, sign * s.v(G, S), sign * s.v(D, S), s.gmin).i; return [0, i, -i]; },
  stampAC(s, p) { const m = model(p, sign * s.opV(G, S), sign * s.opV(D, S), GMIN); s.transconductance(D, S, G, S, m.gm); s.conductance(D, S, m.gds); },
  currentsAC(s, p) {
    const m = model(p, sign * s.opV(G, S), sign * s.opV(D, S), GMIN), i = C.add(C.mul(s.v(G, S), m.gm), C.mul(s.v(D, S), m.gds));
    return [0, i, C.neg(i)];
  },
});
