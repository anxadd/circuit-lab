// 4N35: an infrared LED shining on a transistor, with no wire between the two
// sides. The transistor passes CTR times the LED current until it saturates.
// Its base lead isn't used, so it is left out of the model.
import { drawn } from './drawn.js';
import { junctionPart } from '../diode-common.js';

const [A, K, , E, C] = [0, 1, 2, 3, 4], led = junctionPart(() => ({ is: 2e-11, n: 2.3, rs: 1.5 })), SAT = 0.08;
const out = (p, i, v) => { const on = Math.max(0, i), e = Math.exp(-Math.max(-0.4, v) / SAT); return { i: p.ctr * on * (1 - e), di: i > 0 ? p.ctr * (1 - e) : 0, dv: v > -0.4 ? (p.ctr * on * e) / SAT : 0 }; };
export const engine = {
  type: 'chip-4n35', nonlinear: true, active: true, floats: true, branches: 1, params: [{ key: 'ctr', label: 'Current passed on (CTR)', unit: '', default: 1, positive: true, max: 10 }], inputs: [A, K], outputs: [C, E],
  links: () => [{ a: A, b: K, kind: 'conducts' }, { a: C, b: E, kind: 'conducts' }, { a: 2, b: E, kind: 'conducts' }, { a: 5, b: E, kind: 'conducts' }, { a: K, b: E, kind: 'conducts' }],
  stamp(s, p) { led.stamp(s, p); const i = s.i(), v = s.v(C, E), o = out(p, i, v), j = s.part.branch; for (const [k, g] of [[C, 1], [E, -1]]) s._a(s.part.pins[k], j, g * o.di); s.conductance(C, E, o.dv + 1e-9); s.current(C, E, o.i - o.di * i - o.dv * v); s.conductance(2, E, 1e-9); s.conductance(5, E, 1e-9); s.conductance(K, E, 1e-12); },
  currents(s, p) { const i = s.i(), c = out(p, i, s.v(C, E)).i + 1e-9 * s.v(C, E), n = 1e-9 * s.v(2, E), b = 1e-9 * s.v(5, E), l = 1e-12 * s.v(K, E); return [i, -i + l, n, -c - n - b - l, c, b]; },
};
const box = drawn({ sign: 'OPTO', title: '4N35', analog: true, vcc: 2, gnd: 5, names: ['LED +', 'LED −', 'NC', 'emitter', 'collector', 'base'], engine, facts: (p, r) => [['LED current', `${Number((r.pinI[0] * 1000).toPrecision(3))} mA`]] });
export default { ...box, main: { v: [C, E], i: C }, traces: [{ name: 'LED I', unit: 'A', current: 0 }, { name: 'Vce', unit: 'V', p: C, q: E }, { name: 'Ic', unit: 'A', current: C }] };
