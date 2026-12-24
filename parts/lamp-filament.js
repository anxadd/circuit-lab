// Filament lamp. The wire's resistance climbs with its temperature (as T^1.2,
// the usual fit for tungsten), so a cold lamp takes about 14 times its normal
// current for a moment. It loses heat by radiating.
import { FLAT } from './two-pin.js';
import { format } from './units.js';

const HOT = 2700, COLD = 300;
const model = (p, T) => { const hot = p.v ** 2 / p.w, t = Math.max(100, T), r = hot * (t / HOT) ** 1.2, a = p.w / (HOT ** 4 - COLD ** 4); return { r, dr: T > 100 ? (1.2 * r) / t : 0, out: a * (t ** 4 - COLD ** 4), dout: T > 100 ? 4 * a * t ** 3 : 0 }; }, store = (p) => (p.w * 0.12) / (HOT - COLD);
export default {
  type: 'lamp-filament', name: 'Filament lamp', prefix: 'LA', group: 'Passive', pins: FLAT, box: [-2, -1, 2, 1],
  params: [{ key: 'v', label: 'Rated voltage', unit: 'V', default: 12, positive: true }, { key: 'w', label: 'Rated power', unit: 'W', default: 5, positive: true }], label: (p) => `${format(p.v, 'V')} ${format(p.w, 'W')}`,
  draw: () => '<path d="M-40 0H-16M16 0H40M-11 -11L11 11M-11 11L11 -11"/><circle r="16"/>',
  traces: [{ name: 'V', unit: 'V', p: 0, q: 1 }, { name: 'I', unit: 'A', current: 0 }, { name: 'filament', unit: 'K', extra: 0 }], extras: (s) => [s.i(0)], facts: (p, r) => [['Filament', `${r.extra[0].toFixed(0)} K`]],
  nonlinear: true, branches: 1, states: 1, links: () => [{ a: 0, b: 1, kind: 'conducts' }], initial: () => COLD, held: () => 0, stateValue: (s) => s.i(0), stateRate(s, p) { const m = model(p, s.i(0)); return (s.v(0, 1) ** 2 / m.r - m.out) / store(p); },
  stamp(s, p) {
    const T = s.i(0) || COLD, v = s.v(0, 1), m = model(p, T), g = 1 / m.r, it = (-v * m.dr) / m.r ** 2, d = s.ddt(0), c = store(p), j = s.part.branch;
    s.conductance(0, 1, g); s._a(s.part.pins[0], j, it); s._a(s.part.pins[1], j, -it); s.current(0, 1, -it * T); // i = v / R(T)
    const f = c * (d.alpha * T + d.beta) - v * v * g + m.out, fv = -2 * v * g, ft = c * d.alpha - v * it + m.dout; s.equation(0, [[0, 1, fv]], [[0, ft]], fv * v + ft * T - f);
  },
  currents(s, p) { const i = s.v(0, 1) / model(p, s.i(0)).r; return [i, -i]; },
};
