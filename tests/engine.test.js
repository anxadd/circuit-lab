// Every expected value here comes from a textbook formula or hand working, not
// from the simulator.
import { solveDC, solveTime, solvePhasor, sweep, describeResponse } from '../engine/index.js';
import { abs, deg, sub, add } from '../engine/complex.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { test, near, within, ok, refuses, net, noGround } from './kit.js';

const sine = (amp, freq, phase = 0, offset = 0) => ({ wave: 'sine', amp, freq, phase, offset });
const step = (high, delay = 0) => ({ wave: 'pulse', low: 0, high, delay, width: 1e6 });
const at = (r, series, t) => { // straight line between solved points
  let k = r.t.findIndex((x) => x > t); if (k < 1) k = r.t.length - 1;
  const a = r.t[k - 1], b = r.t[k];
  return b === a ? series[k] : series[k - 1] + ((series[k] - series[k - 1]) * (t - a)) / (b - a);
};
const worst = (r, series, exact, from = 0) => { let w = 0; r.t.forEach((t, k) => { if (t > from) w = Math.max(w, Math.abs(series[k] - exact(t))); }); return w; };

// ---- KCL ----
test('KCL', 'Two currents in, one out: 6 V and 12 V feeding a node', () => {
  // Node b: (6-b)/2 + (12-b)/4 = b/3  ->  b = 72/13
  const r = solveDC(net('V1 a 0 6', 'V2 c 0 12', 'R1 a b 2', 'R2 c b 4', 'R3 b 0 3'), LIB);
  near(r.nodes.b, 72 / 13, 1e-9, 'node voltage');
  near(r.parts.R1.i, (6 - 72 / 13) / 2, 1e-9, 'I1');
  near(r.parts.R2.i, (12 - 72 / 13) / 4, 1e-9, 'I2');
  near(r.parts.R1.i + r.parts.R2.i, r.parts.R3.i, 1e-9, 'I1 + I2 = I3');
});
test('KCL', 'Current source splits 12 mA between 1 kΩ and 2 kΩ as 8 mA and 4 mA', () => {
  const r = solveDC(net('I1 a 0 0.012', 'R1 a 0 1000', 'R2 a 0 2000'), LIB);
  near(r.parts.R1.i, 0.008, 1e-9); near(r.parts.R2.i, 0.004, 1e-9); near(r.nodes.a, 8, 1e-9);
});
test('KCL', 'Unbalanced bridge, solved by hand', () => {
  // 10 V; R 1k,2k / 3k,4k; 5k across. Nodal: 17a - 2b = 100, -4a + 47b/3 ... in kΩ
  // a(1/1+1/2+1/5) - b/5 = 10 ; b(1/3+1/4+1/5) - a/5 = 10/3
  const a11 = 1.7, a12 = -0.2, a21 = -0.2, a22 = 47 / 60, det = a11 * a22 - a12 * a21;
  const a = (10 * a22 - a12 * (10 / 3)) / det, b = (a11 * (10 / 3) - a21 * 10) / det;
  const r = solveDC(net('V1 t 0 10', 'R1 t a 1000', 'R2 a 0 2000', 'R3 t b 3000', 'R4 b 0 4000', 'R5 a b 5000'), LIB);
  near(r.nodes.a, a, 1e-9); near(r.nodes.b, b, 1e-9); near(r.parts.R5.i, (a - b) / 5000, 1e-9);
});

// ---- KVL ----
test('KVL', 'Voltage divider: 9 V over 1 kΩ and 2 kΩ gives 6 V', () => {
  const r = solveDC(net('V1 a 0 9', 'R1 a b 1000', 'R2 b 0 2000', 'VM1 b 0', 'AM1 0 g', 'R9 g 0 1'), LIB);
  near(r.parts.VM1.v, 6, 1e-9); near(r.parts.R1.i, 0.003, 1e-9); near(r.parts.V1.i, -0.003, 1e-9);
});
test('KVL', 'Two-mesh circuit by mesh analysis', () => {
  // 10 = 6 i1 - 4 i2 ; -5 = -4 i1 + 7 i2 (R 2, 4 shared, 3; V2 = 5 opposes)
  const det = 6 * 7 - 16, i1 = (70 - 20) / det, i2 = (6 * -5 + 40) / det;
  const r = solveDC(net('V1 a 0 10', 'R1 a b 2', 'R2 b 0 4', 'R3 b c 3', 'V2 c 0 5'), LIB);
  near(r.parts.R1.i, i1, 1e-9, 'I1'); near(r.parts.R3.i, i2, 1e-9, 'I2');
  within(10 - r.parts.R1.v - r.parts.R2.v, 0, 1e-9, 'left loop'); within(r.parts.R2.v - r.parts.R3.v - 5, 0, 1e-9, 'right loop');
});
test('KVL', 'Power supplied equals power used', () => {
  const r = solveDC(net('V1 a 0 10', 'R1 a b 2', 'R2 b 0 4', 'R3 b c 3', 'V2 c 0 5', 'I1 c b 0.5'), LIB);
  within(Object.values(r.parts).reduce((s, p) => s + p.power, 0), 0, 1e-9, 'total power');
});

// ---- Meters and DC behaviour ----
test('DC', 'Ammeter reads series current and does not change it', () => {
  const r = solveDC(net('V1 a 0 5', 'AM1 a b', 'R1 b 0 250'), LIB);
  near(r.parts.AM1.i, 0.02, 1e-9); within(r.parts.AM1.v, 0, 1e-12);
});
test('DC', 'Capacitor blocks and inductor passes once settled', () => {
  const r = solveDC(net('V1 a 0 12', 'R1 a b 100', 'L1 b c 0.01', 'R2 c 0 200', 'C1 c 0 1e-6'), LIB);
  near(r.nodes.c, 8, 1e-9); near(r.parts.L1.i, 0.04, 1e-9); within(r.parts.C1.i, 0, 1e-15);
});
test('DC', '1 Ω next to 1 GΩ still comes out right', () => {
  const r = solveDC(net('V1 a 0 1', 'R1 a b 1', 'R2 b 0 1e9'), LIB);
  near(r.parts.R2.i, 1 / (1e9 + 1), 1e-6);
});
test('DC', 'An unwired part is left out and reported', () => {
  const r = solveDC(net('V1 a 0 1', 'R1 a 0 1', 'R7 x y 5'), LIB);
  ok(r.notes.some((n) => n.includes('R7')), 'no note about R7'); ok(!r.parts.R7, 'R7 has a result');
});

// ---- Series RLC, 10 Ω, 10 mH, 1 µF ----
const R = 10, L = 0.01, C = 1e-6, F0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
const rlc = (src) => net(['VS1 a 0', src], 'R1 a b 10', 'L1 b c 0.01', 'C1 c 0 1e-6');
test('Series RLC', 'At resonance (1591.5 Hz) current is V/R, in phase', () => {
  near(F0, 1591.549, 1e-6);
  const r = solvePhasor(rlc(sine(10, F0)), LIB);
  near(abs(r.parts.R1.i), 1, 1e-6); within(deg(r.parts.R1.i), 0, 1e-3, 'angle');
  near(abs(r.parts.C1.v), 100, 1e-6, 'capacitor voltage is Q times the source');
  near(abs(r.parts.L1.v), 100, 1e-6, 'inductor voltage');
});
test('Series RLC', 'Off resonance (1 kHz): Z = R + j(XL − XC)', () => {
  const w = 2 * Math.PI * 1000, X = w * L - 1 / (w * C);
  const r = solvePhasor(rlc(sine(10, 1000, 30)), LIB);
  near(abs(r.parts.R1.i), 10 / Math.hypot(R, X), 1e-9);
  within(deg(r.parts.R1.i), 30 - (Math.atan2(X, R) * 180) / Math.PI, 1e-6, 'current angle');
  const kvl = sub(r.parts.VS1.v, add(add(r.parts.R1.v, r.parts.L1.v), r.parts.C1.v));
  within(abs(kvl), 0, 1e-9, 'phasor KVL');
  const S = Object.values(r.parts).reduce((a, p) => add(a, p.S), 0);
  within(abs(S), 0, 1e-9, 'complex power balance');
});
test('Series RLC', 'Sweep finds the peak and both −3 dB points, bandwidth R/2πL', () => {
  const sw = sweep(rlc(sine(1, 50)), LIB, { source: 'VS1', from: 100, to: 100000 });
  const d = describeResponse(sw, (p) => p.parts.R1.i);
  near(d.peakF, F0, 1e-5, 'peak'); near(d.peak, 1 / R, 1e-6, 'peak current');
  ok(d.cutoffs.length === 2, 'expected two −3 dB points');
  const a = R / (2 * L), w0 = 2 * Math.PI * F0, hi = (a + Math.hypot(a, w0)) / (2 * Math.PI), lo = (-a + Math.hypot(a, w0)) / (2 * Math.PI);
  near(d.cutoffs[0], lo, 1e-6); near(d.cutoffs[1], hi, 1e-6); near(d.cutoffs[1] - d.cutoffs[0], R / (2 * Math.PI * L), 1e-5, 'bandwidth');
});
test('Series RLC', 'Step response rings exactly as the formula says', () => {
  const r = solveTime(rlc(step(1)), LIB, { stop: 0.01 });
  const a = R / (2 * L), wd = Math.sqrt(1 / (L * C) - a * a);
  const exact = (t) => 1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t));
  within(worst(r, r.parts.C1.v, exact), 0, 2e-3, 'largest error');
});
test('Series RLC', 'Critically damped step (R = 200 Ω) does not overshoot', () => {
  const r = solveTime(net(['VS1 a 0', step(5)], 'R1 a b 200', 'L1 b c 0.01', 'C1 c 0 1e-6'), LIB, { stop: 0.002 });
  const a = 1e4, exact = (t) => 5 * (1 - (1 + a * t) * Math.exp(-a * t));
  within(worst(r, r.parts.C1.v, exact), 0, 1e-3); ok(Math.max(...r.parts.C1.v) < 5.0005, 'overshoot');
});
test('Series RLC', 'A lossless LC loop keeps its amplitude for 20 cycles', () => {
  const r = solveTime(net('L1 a 0 0.01', ['C1 a 0 1e-6', { v0: 5 }], 'R1 a 0 1e12'), LIB, { stop: 20 / F0 });
  within(worst(r, r.nodes.a, (t) => 5 * Math.cos(2 * Math.PI * F0 * t)), 0, 0.05, 'largest error in 5 V');
});

// ---- Filters, 1 kΩ and 1 µF ----
const FC = 1 / (2 * Math.PI * 1e3 * 1e-6);
const low = (src) => net(['VS1 in 0', src], 'R1 in out 1000', 'C1 out 0 1e-6');
const high = (src) => net(['VS1 in 0', src], 'C1 in out 1e-6', 'R1 out 0 1000');
test('Low pass', 'At 159.15 Hz: gain 0.7071, phase −45°', () => {
  const r = solvePhasor(low(sine(1, FC)), LIB);
  near(abs(r.nodes.out), Math.SQRT1_2, 1e-9); within(deg(r.nodes.out), -45, 1e-6);
});
test('Low pass', 'Whole sweep matches 1/√(1+(f/fc)²), cutoff at 159.15 Hz', () => {
  const sw = sweep(low(sine(1, 50)), LIB, { source: 'VS1', from: 1, to: 1e5 });
  sw.f.forEach((f, k) => { near(abs(sw.points[k].nodes.out), 1 / Math.hypot(1, f / FC), 1e-9); within(deg(sw.points[k].nodes.out), (-Math.atan(f / FC) * 180) / Math.PI, 1e-6); });
  const d = describeResponse(sw, (p) => p.nodes.out);
  ok(d.cutoffs.length === 1, 'one cutoff'); near(d.cutoffs[0], 159.1549, 1e-5);
  near(20 * Math.log10(abs(sw.at(1e4).nodes.out) / abs(sw.at(1e5).nodes.out)), 20, 1e-3, 'falls 20 dB per decade');
});
test('Low pass', 'Time mode agrees with phasors once settled', () => {
  const r = solveTime(low(sine(1, FC)), LIB, { stop: 20 / FC });
  const exact = (t) => Math.SQRT1_2 * Math.sin(2 * Math.PI * FC * t - Math.PI / 4);
  within(worst(r, r.nodes.out, exact, 15 / FC), 0, 1e-3);
});
test('High pass', 'At 159.15 Hz: gain 0.7071, phase +45°', () => {
  const r = solvePhasor(high(sine(1, FC)), LIB);
  near(abs(r.nodes.out), Math.SQRT1_2, 1e-9); within(deg(r.nodes.out), 45, 1e-6);
});
test('High pass', 'Whole sweep matches the formula, cutoff at 159.15 Hz', () => {
  const sw = sweep(high(sine(1, 50)), LIB, { source: 'VS1', from: 1, to: 1e5 });
  sw.f.forEach((f, k) => near(abs(sw.points[k].nodes.out), (f / FC) / Math.hypot(1, f / FC), 1e-9));
  near(describeResponse(sw, (p) => p.nodes.out).cutoffs[0], 159.1549, 1e-5);
});
test('High pass', 'A sweep that stops too early gives no cutoff', () => {
  const sw = sweep(high(sine(1, 50)), LIB, { source: 'VS1', from: 1, to: 100 });
  const d = describeResponse(sw, (p) => p.nodes.out);
  ok(d.edge === 'high' && d.cutoffs.length === 0, 'claimed a cutoff');
});

// ---- Time stepping ----
test('Time', 'RC charging: 63.2% after one RC, exact all the way', () => {
  const r = solveTime(net('V1 a 0 10', 'R1 a b 1000', 'C1 b 0 1e-6'), LIB, { stop: 0.005 });
  within(worst(r, r.nodes.b, (t) => 10 * (1 - Math.exp(-t / 1e-3))), 0, 1e-3);
  near(at(r, r.nodes.b, 1e-3), 10 * (1 - Math.exp(-1)), 1e-3); near(r.parts.C1.i[0], 0.01, 1e-5, 'starting current');
});
test('Time', 'RL: current rises as V/R (1 − e^(−tR/L))', () => {
  const r = solveTime(net('V1 a 0 10', 'R1 a b 100', 'L1 b 0 0.1'), LIB, { stop: 0.005 });
  within(worst(r, r.parts.L1.i, (t) => 0.1 * (1 - Math.exp(-t / 1e-3))), 0, 1e-5); near(r.parts.L1.v[0], 10, 1e-5);
});
test('Time', 'Square wave into RC settles to the known ripple', () => {
  // ±5 V, T = 2 ms, RC = 1 ms: peak = 5 tanh(T/4RC)
  const r = solveTime(net(['VS1 a 0', { wave: 'square', amp: 5, freq: 500, phase: 0, offset: 0, duty: 50 }], 'R1 a b 1000', 'C1 b 0 1e-6'), LIB, { stop: 0.02 });
  const tail = r.nodes.b.filter((_, k) => r.t[k] > 0.016);
  near(Math.max(...tail), 5 * Math.tanh(0.5), 1e-3); near(Math.min(...tail), -5 * Math.tanh(0.5), 1e-3);
});
test('Time', 'A delayed step lands exactly on time, with both sides recorded', () => {
  const r = solveTime(net(['VS1 a 0', step(5, 0.0013)], 'R1 a 0 100'), LIB, { stop: 0.003 });
  const k = r.t.findIndex((t) => Math.abs(t - 0.0013) < 1e-15);
  ok(k > 0, 'no point at the step'); within(r.nodes.a[k], 0, 1e-12, 'before'); near(r.nodes.a[k + 1], 5, 1e-12, 'after');
});
test('Time', 'Triangle wave through a capacitor gives a square current', () => {
  const r = solveTime(net(['VS1 a 0', { wave: 'triangle', amp: 1, freq: 100, phase: 0, offset: 0 }], 'C1 a 0 1e-6'), LIB, { stop: 0.02 });
  near(at(r, r.parts.C1.i, 0.001), 4e-4, 1e-4); near(at(r, r.parts.C1.i, 0.005), -4e-4, 1e-4);
});
test('Time', 'Starting voltage and settled start are both respected', () => {
  const a = solveTime(net(['C1 a 0 1e-6', { v0: 8 }], 'R1 a 0 1000'), LIB, { stop: 0.002 });
  within(worst(a, a.nodes.a, (t) => 8 * Math.exp(-t / 1e-3)), 0, 1e-3);
  const b = solveTime(net('V1 a 0 10', 'R1 a b 1000', 'C1 b 0 1e-6'), LIB, { stop: 0.005, start: 'steady' });
  within(worst(b, b.nodes.b, () => 10), 0, 1e-6);
});
test('Time', 'Capacitors in parallel and across a sine source work', () => {
  const r = solveTime(net(['VS1 a 0', sine(1, 50)], 'C1 a 0 1e-6', 'C2 a 0 3e-6'), LIB, { stop: 0.04 });
  within(worst(r, r.parts.VS1.i, (t) => -4e-6 * 100 * Math.PI * Math.cos(100 * Math.PI * t)), 0, 2e-6);
});
test('Time', 'Very fast and very slow parts together stay accurate', () => {
  const r = solveTime(net('V1 a 0 1', 'R1 a b 1', 'C1 b 0 1e-9', 'R2 b c 1e6', 'C2 c 0 1e-6'), LIB, { stop: 3 });
  within(worst(r, r.nodes.c, (t) => 1 - Math.exp(-t / 1)), 0, 1e-3);
});
test('Phasor', 'Two sources at one frequency add up (superposition)', () => {
  const r = solvePhasor(net(['VS1 a 0', sine(10, 60)], ['VS2 b 0', sine(10, 60, 90)], 'R1 a c 1', 'R2 b c 1'), LIB);
  near(abs(r.nodes.c), 5 * Math.SQRT2, 1e-9); within(deg(r.nodes.c), 45, 1e-9);
});
test('Phasor', 'Parallel RLC with a current source', () => {
  const w = 2 * Math.PI * 1000, B = w * 1e-6 - 1 / (w * 0.01), Y = Math.hypot(0.01, B);
  const r = solvePhasor(net(['IS1 a 0', sine(0.1, 1000)], 'R1 a 0 100', 'L1 a 0 0.01', 'C1 a 0 1e-6'), LIB);
  near(abs(r.nodes.a), 0.1 / Y, 1e-9); within(deg(r.nodes.a), (-Math.atan2(B, 0.01) * 180) / Math.PI, 1e-6);
});

// ---- Nonlinear loop, using a stand-in part ----
// i = Is (e^(v/Vt) − 1). A test-only stand-in; real diodes come in stage 2.
const VT = 0.02585;
const diode = {
  type: 'test-diode', nonlinear: true, pins: [{}, {}], params: [{ key: 'is', label: 'Is', default: 1e-14 }],
  links: () => [{ a: 0, b: 1, kind: 'conducts' }],
  stamp(s, p) {
    let v = s.v(0, 1); const old = s.memory.v ?? 0, crit = VT * Math.log(VT / (Math.SQRT2 * p.is));
    if (v > crit && Math.abs(v - old) > 2 * VT) { v = old > 0 ? old + VT * Math.log(1 + Math.max(-0.99, (v - old) / VT)) : crit; s.markLimited(); }
    s.memory.v = v;
    const e = Math.exp(v / VT), g = (p.is * e) / VT + 1e-15, i = p.is * (e - 1);
    s.conductance(0, 1, g); s.current(0, 1, i - g * v);
  },
  currents(s, p) { const i = p.is * (Math.exp(s.v(0, 1) / VT) - 1); return [i, -i]; },
};
const NL = { ...LIB, 'test-diode': diode };
const byHalving = (vs, r, is) => { let a = 0, b = vs; for (let k = 0; k < 200; k++) { const m = (a + b) / 2; if ((vs - m) / r > is * (Math.exp(m / VT) - 1)) a = m; else b = m; } return a; };
test('Nonlinear loop', 'Exponential part with 1 kΩ matches the equation solved separately', () => {
  for (const vs of [0.3, 5, 100]) near(solveDC(net(`V1 a 0 ${vs}`, 'R1 a b 1000', 'D1 b 0 1e-14'), NL).nodes.b, byHalving(vs, 1000, 1e-14), 1e-6, `${vs} V`);
});
test('Nonlinear loop', 'Blocks in reverse', () => {
  near(solveDC(net('V1 a 0 -5', 'R1 a b 1000', 'D1 b 0 1e-14'), NL).nodes.b, -5, 1e-6);
});
test('Nonlinear loop', 'Half-wave rectifying in Time mode follows the equation', () => {
  const r = solveTime(net(['VS1 a 0', sine(5, 50)], 'D1 a b 1e-14', 'R1 b 0 1000'), NL, { stop: 0.02 });
  const k = r.nodes.b.indexOf(Math.max(...r.nodes.b)); near(r.nodes.b[k], 5 - byHalving(5, 1000, 1e-14), 1e-4); ok(Math.min(...r.nodes.b) > -1e-9, 'conducts in reverse');
});
test('Nonlinear loop', 'A part that never settles is refused', () => {
  const flip = { ...diode, stamp(s) { s.memory.n = (s.memory.n || 0) + 1; s.conductance(0, 1, s.memory.n % 2 ? 1 : 0.01); } };
  refuses(() => solveDC(net('V1 a 0 1', 'R1 a b 1', 'D1 b 0'), { ...LIB, 'test-diode': flip }), 'no-convergence', ['D1']);
});

// ---- Many circuits at once ----
test('Stress', '300 random RLC networks all solve, and all balance power', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) {
    const N = 3 + (k % 6), p = ['V1 x 0 5', `R90 x n${N} 100`, 'C1 n1 0 1e-7', 'L1 n2 0 1e-2'];
    for (let i = 1; i <= N; i++) p.push(`R${i} n${i} ${i === 1 ? 0 : 'n' + (i - 1)} ${10 ** (rnd() * 8 - 1)}`, `R${50 + i} n${i} n${1 + Math.floor(rnd() * N)} ${10 ** (rnd() * 6)}`);
    const n = net(...p), dc = solveDC(n, LIB), t = solveTime(n, LIB, { stop: 1e-4 });
    const P = Object.values(dc.parts).map((q) => q.power); within(P.reduce((a, b) => a + b, 0), 0, 1e-8 * Math.max(...P.map(Math.abs)), `power in network ${k}`);
    const e = t.t.length - 1, Pt = Object.values(t.parts).map((q) => q.v[e] * q.i[e]); within(Pt.reduce((a, b) => a + b, 0), 0, 1e-7 * Math.max(...Pt.map(Math.abs)), `power at the end of run ${k}`);
  }
});

// ---- Refusals ----
const no = (name, fn, code, parts) => test('Refuses', name, () => refuses(fn, code, parts));
no('nothing placed', () => solveDC({ parts: [] }, LIB), 'empty');
no('no ground', () => solveDC(noGround(net('V1 a b 5', 'R1 a b 10')), LIB), 'no-ground');
no('a section with no link to ground', () => solveDC(net('V1 a 0 5', 'R1 a 0 10', 'R2 x y 5', 'R3 y x 5'), LIB), 'floating', ['R2', 'R3']);
no('a voltmeter with a loose end', () => solveDC(net('V1 a 0 5', 'R1 a 0 10', 'VM1 a z'), LIB), 'floating', ['VM1']);
no('two batteries in parallel, even when equal', () => solveDC(net('V1 a 0 5', 'V2 a 0 5', 'R1 a 0 10'), LIB), 'voltage-loop', ['V1', 'V2']);
no('a shorted battery', () => solveDC(net('V1 0 0 5', 'R1 0 0 10'), LIB), 'voltage-loop', ['V1']);
no('an ammeter straight across a battery', () => solveDC(net('V1 a 0 5', 'AM1 a 0'), LIB), 'voltage-loop', ['V1', 'AM1']);
no('an inductor across a battery in DC', () => solveDC(net('V1 a 0 5', 'L1 a 0 0.1'), LIB), 'voltage-loop', ['L1']);
no('a current source with no path', () => solveDC(net('I1 a 0 1', 'V1 b 0 5', 'R1 b 0 1'), LIB), 'no-path', ['I1']);
no('a current source feeding only a capacitor in DC', () => solveDC(net('I1 a 0 1', 'C1 a 0 1e-6'), LIB), 'no-path', ['I1']);
no('a node between two capacitors in DC', () => solveDC(net('V1 a 0 5', 'C1 a b 1e-6', 'C2 b 0 1e-6'), LIB), 'floating', ['C1', 'C2']);
no('an empty capacitor straight across a battery in Time', () => solveTime(net('V1 a 0 5', 'C1 a 0 1e-6'), LIB, { stop: 0.01 }), 'spike', ['V1', 'C1']);
no('a square wave straight across a capacitor', () => solveTime(net(['VS1 a 0', step(5, 0.001)], 'C1 a 0 1e-6'), LIB, { stop: 0.01 }), 'spike', ['C1']);
no('a current source in series with an empty inductor', () => solveTime(net('I1 a 0 1', 'L1 a 0 0.1'), LIB, { stop: 0.01 }), 'spike', ['L1']);
no('an ideal LC driven exactly at resonance', () => solvePhasor(net(['IS1 a 0', sine(1, F0)], 'L1 a 0 0.01', 'C1 a 0 1e-6'), LIB), 'singular', ['L1']);
no('phasors for a square wave', () => solvePhasor(net(['VS1 a 0', { wave: 'square' }], 'R1 a 0 1'), LIB), 'not-sine', ['VS1']);
no('phasors at two frequencies', () => solvePhasor(net(['VS1 a 0', sine(1, 50)], ['VS2 b 0', sine(1, 60)], 'R1 a b 1'), LIB), 'two-frequencies', ['VS1', 'VS2']);
no('phasors with only DC', () => solvePhasor(net('V1 a 0 5', 'R1 a 0 1'), LIB), 'no-sine');
no('a sweep from 0 Hz', () => sweep(low(sine(1, 1)), LIB, { source: 'VS1', from: 0, to: 10 }), 'bad-value');
no('0 Ω', () => solveDC(net('V1 a 0 5', 'R1 a 0 0'), LIB), 'bad-value', ['R1']);
no('a value that is not a number', () => solveDC(net('V1 a 0 5', 'R1 a 0 abc'), LIB), 'bad-value', ['R1']);
no('10,000 cycles in one run', () => solveTime(low(sine(1, 10000)), LIB, { stop: 1 }), 'too-long', ['VS1']);
