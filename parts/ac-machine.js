// AC machines, from the two-axis (d-q) equations written in the frame of the
// stator, so real terminal voltages of any shape can be applied. One set of
// equations covers the three-phase induction motor, the synchronous machine
// (a cage plus a DC field winding) and the capacitor motor. The iron doesn't
// saturate and has no loss.
import { machine, spin, shaft, RPM } from './machine.js';

const Q = Math.sqrt(3) / 2;
//   three   three windings (six ends), else a main and a starting winding
//   field   has a DC field winding on the rotor (two more ends)
function build({ three, field }) {
  const zero = three ? 1 : 0, A = 0, B = 1, Z = 2, ra = 2 + zero, rb = ra + 1, f = rb + 1, w = field ? f + 1 : f, th = w + 1, n = th + 1, ends = three ? 6 : 4, share = three ? 1.5 : 1, F1 = ends, F2 = ends + 1;
  const volts = [], flows = [];
  if (three) { volts[A] = [[0, 1, 2 / 3], [2, 3, -1 / 3], [4, 5, -1 / 3]]; volts[B] = [[2, 3, 1 / Math.sqrt(3)], [4, 5, -1 / Math.sqrt(3)]]; volts[Z] = [[0, 1, 1 / 3], [2, 3, 1 / 3], [4, 5, 1 / 3]]; flows.push([A, 0, 1, 1], [Z, 0, 1, 1], [A, 2, 3, -0.5], [B, 2, 3, Q], [Z, 2, 3, 1], [A, 4, 5, -0.5], [B, 4, 5, -Q], [Z, 4, 5, 1]); } else { volts[A] = [[0, 1, 1]]; volts[B] = [[2, 3, 1]]; flows.push([A, 0, 1, 1], [B, 2, 3, 1]); }
  if (field) { volts[f] = [[F1, F2, 1]]; flows.push([f, F1, F2, 1]); }
  const store = (x, p) => {
    const c = field ? Math.cos(x[th]) : 0, s = field ? Math.sin(x[th]) : 0, i = field ? p.lmf * x[f] : 0, ma = p.lm * (x[A] + x[ra]) + i * c, mb = p.lm * (x[B] + x[rb]) + i * s, out = new Array(n);
    out[A] = p.ls * x[A] + ma; out[B] = p.ls * x[B] + mb; if (three) out[Z] = p.ls * x[Z]; out[ra] = p.lr * x[ra] + ma; out[rb] = p.lr * x[rb] + mb; if (field) out[f] = p.lf * x[f] + share * p.lmf * ((x[A] + x[ra]) * c + (x[B] + x[rb]) * s); out[w] = p.j * x[w]; out[th] = x[th]; return out;
  };
  const torque = (x, p) => { const l = store(x, p); return share * (p.poles / 2) * (l[A] * x[B] - l[B] * x[A]); };
  const rate = (x, p) => { const l = store(x, p), e = (p.poles / 2) * x[w], out = new Array(n); out[A] = -p.rs * x[A]; out[B] = -(p.rb ?? p.rs) * x[B]; if (three) out[Z] = -p.rs * x[Z]; out[ra] = -p.rr * x[ra] - e * l[rb]; out[rb] = -p.rr * x[rb] + e * l[ra]; if (field) out[f] = -p.rf * x[f]; out[w] = shaft(x[w], p, torque(x, p)); out[th] = e; return out; };
  const pins = ends + (field ? 2 : 0), xs = (s) => Array.from({ length: n }, (_, k) => s.i(k));
  return { ...machine({ pins, n, volts, flows, store, rate, angle: th, extras: (s, p) => { const x = xs(s); return [x[w] * RPM, torque(x, p)]; } }), period: () => 0.02 };
}
const motor = (key, label, unit, v, more = {}) => ({ key, label, unit, default: v, positive: true, ...more });
function face(letter, sub, names, rows) { // a circle with its terminals down both sides
  const L = rows[0], R = rows[1], y = (k, m) => k - Math.floor((m - 1) / 2), pins = names.map((name) => ({ name })); L.forEach((k, j) => Object.assign(pins[k], { x: -4, y: y(j, L.length) })); R.forEach((k, j) => Object.assign(pins[k], { x: 4, y: y(j, R.length) }));
  const H = Math.max(L.length, R.length), T = -Math.floor((H - 1) / 2) - 1, Bt = H - Math.floor((H - 1) / 2);
  return { pins, box: [-4, T, 4, Bt], draw: () => `<path d="${pins.map((p) => `M${p.x * 20} ${p.y * 20}H${Math.sign(p.x) * 60}`).join('')}"/><rect x="-60" y="${T * 20}" width="120" height="${(Bt - T) * 20}" rx="6"/>`, marks: [...pins.map((p, k) => ({ x: p.x < 0 ? -2.45 : 2.45, y: p.y, t: names[k] })), { x: 0, y: (T + Bt) / 2 - 0.3, t: letter }, { x: 0, y: (T + Bt) / 2 + 0.45, t: sub }], glyph: undefined };
}
const speed = [{ name: 'speed', unit: 'rpm', extra: 0 }, { name: 'torque', unit: 'N·m', extra: 1 }], facts = (p, r) => [['Speed', `${r.extra[0].toFixed(0)} rpm`]];
const base = { group: 'Motors and sensors', prefix: 'M', rpm: (r) => r.extra[0], facts, label: () => '' }, mech = (j, b) => [motor('j', 'Inertia J', 'kg·m²', j), motor('b', 'Bearing friction b', 'N·m·s', b)], poles = { key: 'poles', label: 'Poles', choices: [[2, '2'], [4, '4'], [6, '6']], default: 4 };
export const names3 = ['U1', 'U2', 'V1', 'V2', 'W1', 'W2'];
export const induction = { ...base, ...build({ three: true }), type: 'induction-motor', name: 'Three-phase induction motor', ...face('M', '3~', names3, [[0, 2, 4], [1, 3, 5]]), main: { v: [0, 1], i: 0 },
  params: [...spin, poles, motor('rs', 'Stator resistance', 'Ω', 7.48), motor('rr', 'Rotor resistance', 'Ω', 3.68), motor('ls', 'Stator leakage', 'H', 0.0221), motor('lr', 'Rotor leakage', 'H', 0.0221), motor('lm', 'Magnetising inductance', 'H', 0.4114), ...mech(0.01, 0.001)],
  traces: [{ name: 'U voltage', unit: 'V', p: 0, q: 1 }, { name: 'U current', unit: 'A', current: 0 }, ...speed] };
export const synchronous = { ...base, ...build({ three: true, field: true }), type: 'synchronous-machine', name: 'Synchronous machine', prefix: 'SM', ...face('SM', '3~', [...names3, 'F1', 'F2'], [[0, 2, 4, 6], [1, 3, 5, 7]]), main: { v: [0, 1], i: 0 },
  params: [...spin, poles, motor('rs', 'Stator resistance', 'Ω', 7.48), motor('ls', 'Stator leakage', 'H', 0.0221), motor('lm', 'Magnetising inductance', 'H', 0.4114), motor('rf', 'Field resistance', 'Ω', 24), motor('lf', 'Field inductance', 'H', 4.6), motor('lmf', 'Field to stator', 'H', 1.035), motor('rr', 'Starting cage resistance', 'Ω', 3.68), motor('lr', 'Starting cage leakage', 'H', 0.0221), ...mech(0.01, 0.001)],
  validate: (p) => (p.lf > (1.5 * p.lmf ** 2) / p.lm ? null : 'the field inductance is too small for how strongly it is coupled.'),
  traces: [{ name: 'U voltage', unit: 'V', p: 0, q: 1 }, { name: 'U current', unit: 'A', current: 0 }, { name: 'field current', unit: 'A', current: 6 }, ...speed] };
export const capacitorMotor = { ...base, ...build({ three: false }), type: 'capacitor-motor', name: 'Single-phase motor', ...face('M', '1~', ['M1', 'M2', 'S1', 'S2'], [[0, 2], [1, 3]]), main: { v: [0, 1], i: 0 },
  params: [...spin, poles, motor('rs', 'Main winding resistance', 'Ω', 8), motor('rb', 'Starting winding resistance', 'Ω', 14), motor('rr', 'Rotor resistance', 'Ω', 8), motor('ls', 'Stator leakage', 'H', 0.025), motor('lr', 'Rotor leakage', 'H', 0.025), motor('lm', 'Magnetising inductance', 'H', 0.4), ...mech(0.003, 0.0005)],
  traces: [{ name: 'main V', unit: 'V', p: 0, q: 1 }, { name: 'main I', unit: 'A', current: 0 }, { name: 'starting I', unit: 'A', current: 2 }, ...speed] };
export { face };
