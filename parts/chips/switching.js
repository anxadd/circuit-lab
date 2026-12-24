// The electrical side of everything that switches: logic chips, the 555, relays.
//
// A switching part is a set of simple connections that depends on its state:
//   elements(state, params) -> [[pin, pin, conductance, voltage drop]]
// sense() reads bits off the pins and react() decides the new outputs. The live
// engine calls them (see engine/live.js).
export function switching({ type, count, home, sense, react, elements, delay }) {
  const list = (s, p) => elements(s.part.logic || { bits: null, out: [] }, p);
  return {
    type, nonlinear: false, floats: true, params: [], pins: Array.from({ length: count }, (_, k) => ({ name: String(k + 1) })), delay, sense, react,
    links: () => Array.from({ length: count }, (_, k) => k).filter((k) => k !== home).map((k) => ({ a: k, b: home, kind: 'conducts' })),
    stamp(s, p) { for (const [a, b, g, e] of list(s, p)) { s.conductance(a, b, g); if (e) s.current(a, b, -g * e); } for (let k = 0; k < count; k++) if (k !== home) s.conductance(k, home, 1e-9); },
    currents(s, p) { const out = new Array(count).fill(0), put = (a, b, i) => { out[a] += i; out[b] -= i; }; for (const [a, b, g, e] of list(s, p)) put(a, b, g * (s.v(a, b) - (e || 0))); for (let k = 0; k < count; k++) if (k !== home) put(k, home, 1e-9 * s.v(k, home)); return out; },
  };
}

// 74HC family. Inputs switch at half the supply with a little hysteresis, and
// outputs pull to either rail through 50 ohms (30 for the 4511's drivers).
//   logic(inputs, was, state) -> outputs, where was = inputs before the change
//   trip   where inputs switch, going down and up, as a share of the supply
//   ttl    a 74LS part: switches near 1.3 V, and an open input counts as high
//   open   outputs that only pull low (open collector)
export function logicChip({ type, pins, vcc, gnd, inputs, outputs, logic, ohms = 50, ttl = false, trip = ttl ? [0.22, 0.3] : [0.45, 0.55], open = [], extra = [], delay = 1e-8 }) {
  return Object.assign(switching({
    type, count: pins, home: gnd, delay,
    sense(v, p, L) { const top = v[vcc] - v[gnd], on = top > (L.bits?.[0] ? 1.7 : 2); return [on, top < -0.6, ...inputs.map((k, j) => on && v[k] - v[gnd] > top * trip[L.bits?.[j + 2] ? 0 : 1])]; },
    react(bits, was, L) { if (!bits[0]) { for (const k of ['q', 'r', 'm']) delete L[k]; return outputs.map(() => null); } return logic(bits.slice(2), was?.[0] ? was.slice(2) : null, L); },
    elements: (L) => [[vcc, gnd, L.bits?.[1] ? 0.4 : 4e-6], ...(ttl ? inputs.map((k) => [k, vcc, 1 / 2e4]) : []), ...extra, ...outputs.flatMap((k, j) => (L.out[j] == null || (L.out[j] && open.includes(k)) ? [] : [[k, L.out[j] ? vcc : gnd, 1 / ohms]]))],
  }), { inputs, outputs });
}

// NE555, pins 1 to 8 in order. Two comparators on a 5k-5k-5k divider set and
// reset a flip-flop that drives the output and the discharge transistor.
export const timer555 = Object.assign(switching({
  type: 'chip-555', count: 8, home: 0, delay: 1e-7,
  sense: (v) => { const g = v[0], top = v[7] - g; return [top > 3, top < -0.6, v[1] - g < (v[4] - g) / 2, v[5] - g > v[4] - g, v[3] - g < 0.7]; },
  react(b, was, L) { if (!b[0]) { L.q = false; return [null]; } if (b[4]) L.q = false; else if (b[2]) L.q = true; else if (b[3]) L.q = false; return [!!L.q]; },
  elements: (L) => [[7, 4, 1 / 5000], [4, 0, 1 / 10000], [7, 0, L.bits?.[1] ? 0.4 : 2e-4], ...(L.out[0] == null ? [] : L.out[0] ? [[7, 2, 0.1, 1.4]] : [[2, 0, 0.1], [6, 0, 1 / 15]])],
}), { inputs: [1, 3, 5], outputs: [2] });

// Relay: coil a, coil b, common, normally open, normally closed.
export const relay = switching({
  type: 'bench-relay', count: 5, home: 1, delay: 5e-3,
  sense: (v, p, L) => [Math.abs(v[0] - v[1]) > (L.bits?.[0] ? 0.75 : 3.6)], react: (b) => [b[0]],
  elements: (L) => [[0, 1, 1 / 70], [2, L.out[0] ? 3 : 4, 10]],
});

// Op-amp with real supply pins: + in, − in, out, V+, V−. The output can't reach
// the rails, can't move faster than its slew rate, and the current it gives out
// comes from the supply pins.
export function opamp({ type, high, low, slew, gbw, gain = 2e5, quiet }) {
  const w = 2 * Math.PI * gbw, [P, N, O, U, D] = [0, 1, 2, 3, 4], live = (s) => s.v(U, D) > 3;
  const rate = (s, x) => { if (!live(s)) return { f: -x * 1e5, dv: 0, dx: -1e5 }; const top = s.v(U) - high, bot = s.v(D) + low, over = x > top ? x - top : x < bot ? x - bot : 0, t = Math.tanh((w * s.v(P, N)) / slew), k = slew * 8; return { f: slew * t - (x * w) / gain - over * k, dv: w * (1 - t * t), dx: -w / gain - (over ? k : 0) }; };
  return {
    type, nonlinear: true, active: true, branches: 2, states: 1, params: [], pins: ['+ in', '− in', 'out', 'V+', 'V−'].map((name) => ({ name })),
    links: () => [P, N, O, U].map((a) => ({ a, b: D, kind: 'conducts' })), initial: () => 0, stateValue: (s) => s.i(1), stateRate: (s) => rate(s, s.i(1)).f,
    stamp(s) {
      const x = s.i(1), { f, dv, dx } = rate(s, x), { alpha, beta } = s.ddt(0), vd = s.v(P, N), i = s.i(0);
      s.equation(1, [[P, N, -dv]], [[1, alpha - dx]], f - dv * vd - dx * x - beta);
      s.branch(0, O, i < 0 ? U : D); // out of the output pin comes from V+, into it goes to V−
      if (!live(s)) s.equation(0, [], [[0, 1]], 0); else if (x > s.v(U) - high) s.equation(0, [[O, U, 1]], [[0, -75]], -high); else if (x < s.v(D) + low) s.equation(0, [[O, D, 1]], [[0, -75]], low); else s.equation(0, [[O, undefined, 1]], [[1, -1], [0, -75]], 0);
      s.conductance(P, N, 5e-7); s.conductance(P, D, 1e-9); s.conductance(O, D, 1e-9); s.conductance(U, D, quiet / 30);
    },
    currents(s) { const i = s.i(0), a = 5e-7 * s.v(P, N), b = 1e-9 * s.v(P, D), c = 1e-9 * s.v(O, D), q = (quiet / 30) * s.v(U, D); return [a + b, -a, i + c, q - (i < 0 ? i : 0), -b - c - q - (i < 0 ? 0 : i)]; },
  };
}

// 78xx regulator: in, ground, out. Needs about 2 V of headroom. A negative v is
// a 79xx. The LM317 is the 1.25 V one, with its ground pin called ADJ.
export const regulator = {
  type: 'bench-regulator', nonlinear: true, floats: true, branches: 1, params: [{ key: 'v', label: 'Output', default: 5 }], idle: (p) => (Math.abs(p.v) < 2 ? 3e-6 : 5e-4), pins: [{ name: 'in' }, { name: 'ground' }, { name: 'out' }],
  links: () => [{ a: 0, b: 1, kind: 'conducts' }, { a: 2, b: 1, kind: 'conducts' }],
  mode(s, p) { const d = p.v < 0 ? -1 : 1, vin = d * s.v(0, 1), out = -d * s.i(), want = d * p.v; return out > 1.5 * (1 + 1e-9) || (s.memory.m === 2 && d * s.v(2, 1) < want - 0.05 && vin > want + 2) ? 2 : vin - 2 < want ? (vin < 2 ? 3 : 1) : 0; },
  stamp(s, p) { const d = p.v < 0 ? -1 : 1, m = this.mode(s, p); if (m !== s.memory.m) s.markLimited(); s.memory.m = m; s.branch(0, 2, 0); if (m === 2) s.equation(0, [], [[0, 1]], -1.5 * d); else if (m === 3) s.equation(0, [], [[0, 1]], 0); else if (m === 1) s.equation(0, [[2, 0, 1]], [[0, -0.1]], -2 * d); else s.equation(0, [[2, 1, 1]], [[0, -0.01]], p.v); s.conductance(0, 1, this.idle(p)); s.conductance(2, 1, 1e-6); },
  currents(s, p) { const i = s.i(), q = this.idle(p) * s.v(0, 1), r = 1e-6 * s.v(2, 1); return [q - i, -q - r, i + r]; },
};
