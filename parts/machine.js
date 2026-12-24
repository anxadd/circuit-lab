// Shared by the motors and generators. A machine has n unknowns x (currents,
// speed, angle), and one equation for each:
//   d/dt store[k](x) = volts[k] + rate[k](x)
// store holds flux linkages, momentum and angle. The slopes Newton needs are
// found by nudging each unknown, so a new machine only has to state its physics.
export const RPM = 60 / (2 * Math.PI);
// A load that always opposes the motion, like a brake. It fades out below about
// one turn a minute instead of holding the shaft dead still.
export const brake = (w, torque) => torque * Math.tanh(w / 0.1);

//   volts[k]   [[pin, pin, gain]] that drive equation k
//   flows      [[unknown, pin in, pin out, share]] how the currents reach the pins
export function machine({ pins, n, volts, flows, store, rate, start = () => 0, angle, extras }) {
  const xs = (s) => Array.from({ length: n }, (_, k) => s.i(k)), V = (s, k) => (volts[k] || []).reduce((t, [a, b, g]) => t + g * s.v(a, b), 0);
  return {
    nonlinear: true, branches: n, states: n, angle, initial: start, extras,
    links: (p, mode) => [...flows.filter(([, , , c]) => c > 0).map(([, a, b]) => ({ a, b, kind: 'conducts' })), ...Array.from({ length: pins }, (_, k) => k).slice(1).map((k) => ({ a: k, b: 0, kind: 'conducts' }))],
    stateValue: (s, p, k) => store(xs(s), p)[k], stateRate: (s, p, k) => V(s, k) + rate(xs(s), p)[k],
    stamp(s, p) {
      const x = xs(s), { alpha } = s.ddt(0), at = s.part.branch, st = s.part.state, back = store(x, p), pull = rate(x, p), rhs = new Array(n).fill(0);
      for (let j = 0; j < n; j++) {
        const e = 1e-6 * Math.max(1e-3, Math.abs(x[j])), was = x[j]; x[j] += e; const h = x[j] - was, a = store(x, p), b = rate(x, p); x[j] = was;
        for (let k = 0; k < n; k++) { const z = (alpha * (a[k] - back[k]) - (b[k] - pull[k])) / h; if (z) { s.A[at + k][at + j] += z; rhs[k] += z * was; } }
      }
      for (let k = 0; k < n; k++) { s.b[at + k] += rhs[k] - (alpha * back[k] + s.beta[st + k] - pull[k]); for (const [a, b, g] of volts[k] || []) { s._a(at + k, s.part.pins[a], -g); s._a(at + k, s.part.pins[b], g); } }
      for (const [k, a, b, c] of flows) { const j = s.part.branch + k; s._a(s.part.pins[a], j, c); s._a(s.part.pins[b], j, -c); }
      for (let k = 1; k < pins; k++) s.conductance(k, 0, 1e-9);
    },
    // A winding's current when its fluxes are held: only used to check a jump
    held: () => 0,
    currents(s) { const out = new Array(pins).fill(0); for (const [k, a, b, c] of flows) { out[a] += c * s.i(k); out[b] -= c * s.i(k); } for (let k = 1; k < pins; k++) { const i = 1e-9 * s.v(k, 0); out[k] += i; out[0] -= i; } return out; },
  };
}
export const spin = [{ key: 'drive', label: 'Shaft', choices: [['0', 'Turns a load'], ['1', 'Driven at a set speed']], default: '0' }, { key: 'load', label: 'Load torque', unit: 'N·m', default: 0, min: 0, when: (p) => p.drive !== '1', vary: [0, 10] }, { key: 'rpm', label: 'Driven at', unit: 'rpm', default: 1500, min: -6000, max: 6000, when: (p) => p.drive === '1' }];
// Speed equation: J dw/dt = torque − friction − load, or w fixed by an engine
export const shaft = (w, p, torque) => (p.drive === '1' ? 1e4 * (p.rpm / RPM - w) * p.j : torque - p.b * w - brake(w, p.load));
