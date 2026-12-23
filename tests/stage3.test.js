// Stage 3 against formulas, plus circuits that must be refused.
import { solveDC, solveTime, solvePhasor, sweep, describeResponse, vary } from '../engine/index.js';
import { Circuit } from '../engine/circuit.js';
import { Stamper, solvePoint } from '../engine/solve.js';
import { checkRests } from '../engine/stability.js';
import { abs } from '../engine/complex.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { test, near, within, ok, refuses, net } from './kit.js';
const sine = (amp, freq, offset = 0) => ({ wave: 'sine', amp, freq, phase: 0, offset });

test('MOSFET', 'Square law: k = 0.1, Vgs = 3, Vth = 2 gives 50 mA', () => { const r = solveDC(net('V1 g 0 3', 'V2 d 0 10', 'MN1 g d 0'), LIB); near(r.parts.MN1.i, 0.05, 1e-6); ok(r.parts.V1.i === 0, 'gate current'); });
test('MOSFET', 'On-resistance is 1 / k(Vgs − Vth) for small Vds', () => { const r = solveDC(net('V1 g 0 12', 'I1 d 0 0.001', 'MN1 g d 0'), LIB); near(r.nodes.d / 0.001, 1 / (0.1 * 10), 1e-3); });
test('MOSFET', 'Transfer curve has the right shape', () => { const r = vary(net('V1 g 0 0', 'V2 d 0 10', 'MN1 g d 0'), LIB, { part: 'V1', param: 'v', from: 0, to: 5, count: 26 }); r.x.forEach((v, k) => within(r.points[k].parts.MN1.i, 0.05 * Math.max(0, v - 2) ** 2, 1e-7, `Vgs ${v}`)); });
test('MOSFET', 'P-channel mirrors N-channel', () => { const a = solveDC(net('V1 g 0 4', 'V2 c 0 9', 'R1 c d 50', 'MN1 g d 0'), LIB), b = solveDC(net('V1 g 0 -4', 'V2 c 0 -9', 'R1 c d 50', 'MP1 g d 0'), LIB); near(b.nodes.d, -a.nodes.d, 1e-9); });
test('MOSFET', 'Region is named correctly', () => { const f = (g, d) => LIB.nmos.facts({ vth: 2 }, { pinV: [g, d, 0] })[0][1]; ok(f(1, 5) === 'off' && f(5, 1) === 'triode' && f(5, 9) === 'saturation' && f(0, -0.7) === 'body diode conducting', 'wrong'); });

test('Op-amp', 'Follower, inverting and non-inverting gains', () => {
  near(solveDC(net('V1 a 0 3', 'OA1 a o o', 'R1 o 0 1000'), LIB).nodes.o, 3 / (1 + 1e-5), 1e-9);
  near(solveDC(net('V1 a 0 1', 'R1 a n 1000', 'R2 n o 4700', 'OA1 0 n o'), LIB).nodes.o, -4.7 / (1 + 5.7e-5), 1e-8);
  near(solveDC(net('V1 a 0 1', 'R1 n 0 1000', 'R2 n o 3000', 'OA1 a n o'), LIB).nodes.o, 4 / (1 + 4e-5), 1e-8);
});
test('Op-amp', 'Summing amplifier: 1 V + 2 V + 3 V gives −6 V', () => near(solveDC(net('V1 a 0 1', 'V2 b 0 2', 'V3 c 0 3', 'R1 a n 1000', 'R2 b n 1000', 'R3 c n 1000', 'R4 n o 1000', 'OA1 0 n o'), LIB).nodes.o, -6, 1e-4));
test('Op-amp', 'Output stops at its limit', () => { const r = solveDC(net('V1 a 0 5', 'R1 n 0 1000', 'R2 n o 9000', 'OA1 a n o'), LIB); near(r.nodes.o, 13, 1e-12); });
test('Op-amp', 'Comparator switches either side of its reference', () => { const v = (x) => solveDC(net(`V1 a 0 ${x}`, 'V2 r 0 2.5', 'OA1 a r o', 'R1 o 0 1000'), LIB).nodes.o; ok(v(2.4) === -13 && v(2.6) === 13, 'wrong side'); });
test('Op-amp', 'Bandwidth of a gain-of-10 stage is GBW / 10', () => { const n = net(['VS1 a 0', sine(1, 1)], 'R1 n 0 1000', 'R2 n o 9000', 'OA1 a n o'), d = describeResponse(sweep(n, LIB, { source: 'VS1', from: 100, to: 1e8 }), (p) => p.nodes.o); near(d.cutoffs[0], 1e5 * (1 + 1e-4), 1e-4); });
test('Op-amp', 'Op-amp with a transistor drives current from one supply', () => { const r = solveDC(net('V1 c 0 12', 'V2 r 0 2', 'OA1 r e b', 'QN1 b c e 100', 'R1 e 0 100'), LIB); near(r.nodes.e, 2, 1e-4); near(r.parts.R1.i, 0.02, 1e-4); });
test('Op-amp', 'Precision rectifier has no diode drop', () => { const r = solveTime(net(['VS1 a 0', sine(1, 50)], 'OA1 a o x', 'DI1 x o', 'R1 o 0 1000'), LIB, { stop: 0.02 }); near(Math.max(...r.nodes.o), 1, 2e-3); ok(Math.min(...r.nodes.o) > -0.001, 'negative output'); });
test('Op-amp', 'Overdriven amplifier clips flat in Time mode', () => { const r = solveTime(net(['VS1 a 0', sine(2, 50)], 'R1 a n 1000', 'R2 n o 10000', 'OA1 0 n o'), LIB, { stop: 0.04 }); ok(Math.max(...r.nodes.o) === 13 && Math.min(...r.nodes.o) === -13, `${Math.max(...r.nodes.o)}`); const flat = r.t.filter((t, k) => k && r.nodes.o[k] === 13 && r.nodes.o[k - 1] === 13).length; ok(flat > 20, 'no flat top'); });
const schmitt = (src) => net(src, 'R1 o p 10000', 'R2 p 0 10000', 'OA1 p a o', 'R3 o 0 1000');
test('Op-amp', 'Schmitt trigger flips at ±6.5 V, not at zero', () => {
  const r = solveTime(schmitt(['VS1 a 0', { wave: 'triangle', amp: 10, freq: 50, phase: 0, offset: 0 }]), LIB, { stop: 0.04 }), at = [];
  for (let k = 1; k < r.t.length; k++) if (r.nodes.o[k - 1] * r.nodes.o[k] < 0 && r.t[k] > 0.001) at.push(r.nodes.a[k]);
  ok(at.length >= 3, 'does not switch'); at.forEach((v) => near(Math.abs(v), 6.5, 0.01, 'switching point'));
});
test('Op-amp', 'Relaxation oscillator period is 2RC ln 3', () => {
  const r = solveTime(net('R1 o p 10000', 'R2 p 0 10000', 'R3 o n 10000', ['C1 n 0 1e-7', { v0: 0.1 }], 'OA1 p n o'), LIB, { stop: 0.02 }), up = [];
  for (let k = 1; k < r.t.length; k++) if (r.nodes.o[k - 1] < 0 && r.nodes.o[k] >= 0) up.push(r.t[k]);
  near((up.at(-1) - up[0]) / (up.length - 1), 2 * 1e-3 * Math.log(3), 0.01);
});
test('Stability check', 'Schmitt trigger in DC: refused inside its window, answered outside', () => {
  for (const v of [0, 1, -4, 6.4]) refuses(() => solveDC(schmitt(`V1 a 0 ${v}`), LIB), 'unstable', ['OA1']);
  ok(solveDC(schmitt('V1 a 0 8'), LIB).nodes.o === -13, 'above'); ok(solveDC(schmitt('V1 a 0 -8'), LIB).nodes.o === 13, 'below');
});
test('Stability check', 'A solver that lands on one limit still notices the other', () => {
  const c = new Circuit(schmitt('V1 a 0 1'), LIB), s = new Stamper(c), oa = c.parts.find((p) => p.id === 'OA1');
  oa.memory = { at: 1 }; s.x[c.nodeNames.indexOf('p')] = 6.5; solvePoint(s); ok(s.x[c.nodeNames.indexOf('o')] === 13, 'did not start at the top limit');
  refuses(() => checkRests(s), 'two-states', ['OA1']); ok(oa.memory.at === 1, 'state was disturbed');
});
test('Stability check', 'Transistor latch is not reported as balanced', () => refuses(() => solveDC(net('V1 c 0 5', 'R1 c a 1000', 'R2 c b 1000', 'R3 a y 10000', 'R4 b x 10000', 'QN1 x a 0 100', 'QN2 y b 0 100'), LIB), 'unstable', ['QN1', 'QN2']));
test('Stability check', 'Oscillator has no resting point', () => refuses(() => solveDC(net('R1 o p 10000', 'R2 p 0 10000', 'R3 o n 10000', 'C1 n 0 1e-7', 'OA1 p n o'), LIB), 'unstable', ['OA1']));
test('Stability check', 'Ordinary amplifiers and followers are not refused', () => {
  solveDC(net('V1 c 0 12', 'R1 c b 47000', 'R2 b 0 10000', 'R3 c k 2200', 'R4 e 0 470', 'QN1 b k e 100', 'C1 e 0 1e-4', 'L1 k z 0.01', 'R5 z 0 1e4'), LIB);
  solveDC(net('V1 a 0 1', 'OA1 a x x', 'R1 x n 1000', 'R2 n y 5000', 'OA2 0 n y', 'R3 y m 1000', 'R4 m z 1000', 'OA3 0 m z', 'C1 z 0 1e-6'), LIB);
});
test('Stage 3 refusals', 'Two op-amp outputs tied together', () => refuses(() => solveDC(net('V1 a 0 1', 'OA1 a o o', 'OA2 a o o', 'R1 o 0 1000'), LIB), 'voltage-loop', ['OA1', 'OA2']));
test('Stage 3 refusals', 'MOSFET with its gate left open', () => refuses(() => solveDC(net('V1 d 0 5', 'MN1 g d 0'), LIB), 'floating', ['MN1']));
test('Stage 3 refusals', 'Highest output below lowest', () => refuses(() => solveDC(net('V1 a 0 1', ['OA1 a o o', { high: -5, low: 5 }], 'R1 o 0 1'), LIB), 'bad-value', ['OA1']));

import { EXAMPLES } from '../editor/examples.js';
import { toNetlist } from '../editor/document.js';
const example = (name) => { const d = EXAMPLES.map((e) => e.build()).find((x) => x.name === name); return [toNetlist(d, LIB).netlist, d.run]; };
test('Stage 3 examples', 'Inverting op-amp gives −10', () => { const [n, run] = example('Inverting op-amp'), r = solveTime(n, LIB, run); near(Math.max(...r.parts.OA1.v), 10, 1e-3); });
test('Stage 3 examples', 'MOSFET switch is off below 2 V and on above', () => { const [n, run] = example('MOSFET switch'), r = vary(n, LIB, run.vary); within(r.points[38].parts.LED1.i, 0, 1e-9); near(r.points.at(-1).parts.LED1.i, 0.0143, 0.03); });
