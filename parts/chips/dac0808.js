// DAC0808: 8-bit number in, current out. The output pulls Iref × number / 256
// into the chip, so it is usually followed by an op-amp or a resistor to +.
import { drawn } from './drawn.js';

const [G, EE, OUT, V, RP, RN] = [1, 2, 3, 12, 13, 14], IN = [4, 5, 6, 7, 8, 9, 10, 11];
const code = (s) => (s.part.logic?.out[0] ?? 0) / 256;
export default drawn({
  sign: 'D/A', title: 'DAC0808', vcc: V, gnd: G, analog: true, names: ['NC', 'GND', 'VEE', 'IOUT', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0', 'VCC', 'VREF+', 'VREF−', 'COMP'],
  engine: {
    type: 'chip-dac0808', nonlinear: false, floats: true, params: [], branches: 2, delay: 1.5e-7, inputs: [11, 10, 9, 8, 7, 6, 5, 4, 13, 14], outputs: [3],
    sense(v, p, L) { return [v[V] - v[G] > 4 && v[EE] - v[G] < -4, ...IN.map((k, j) => v[k] - v[G] > (L.bits?.[j + 1] ? 1.3 : 1.5))]; }, react: (b) => [b[0] ? b.slice(1).reduce((n, x) => n * 2 + x, 0) : 0],
    links: () => [{ a: RP, b: RN, kind: 'voltage' }, ...[0, G, V, RN, 15, ...IN].map((a) => ({ a, b: EE, kind: 'conducts' })), { a: OUT, b: EE, kind: 'conducts' }],
    stamp(s) { s.branch(0, RP, EE); s.equation(0, [[RP, RN, 1]], [], 0); s.branch(1, OUT, EE); s.equation(1, [], [[1, 1], [0, -code(s)]], 0); for (const k of [0, G, OUT, V, RN, 15, ...IN]) s.conductance(k, EE, 1e-8); },
    currents(s) { const out = new Array(16).fill(0); let sum = 0; for (const k of [0, G, OUT, V, RN, 15, ...IN]) { const i = 1e-8 * s.v(k, EE); out[k] += i; sum += i; } out[RP] += s.i(0); out[OUT] += s.i(1); out[EE] = -sum - s.i(0) - s.i(1); return out; },
  },
  facts: (p, r) => [['Iref', `${Number((r.pinI[RP] * 1000).toPrecision(4))} mA`], ['Pulls in', `${Number((r.pinI[OUT] * 1000).toPrecision(4))} mA`]],
});
