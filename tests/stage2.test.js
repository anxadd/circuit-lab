// Stage 2 against formulas and textbook hand calculations.
import { solveDC, solveTime, solvePhasor, vary } from '../engine/index.js';
import { abs, add, cx, div } from '../engine/complex.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { test, near, within, ok, refuses, net } from './kit.js';
const sine = (amp, freq, offset = 0) => ({ wave: 'sine', amp, freq, phase: 0, offset }), VT = 0.0258649;

test('Diodes', 'LED colours drop their quoted voltage at 10 mA', () => {
  for (const [colour, v] of [['red', 1.9], ['yellow', 2], ['green', 2.1], ['blue', 3], ['white', 3]]) near(solveDC(net('I1 a 0 0.01', ['LED1 a 0', { colour }]), LIB).nodes.a, v, 1e-6, colour);
});
test('Diodes', 'LED with no resistor is reported as burning out', () => {
  ok(solveDC(net('V1 a 0 5', 'R1 a b 10', 'LED1 b 0'), LIB).notes.some((n) => /LED1 carries .* burn out/.test(n)), 'no warning');
  ok(!solveDC(net('V1 a 0 5', 'R1 a b 330', 'LED1 b 0'), LIB).notes.length, 'false warning');
});
test('Diodes', 'Zener gives its voltage at the quoted current', () => near(solveDC(net('I1 a 0 0.005', 'DZ1 0 a 5.1'), LIB).nodes.a, 5.1, 1e-5));
test('Diodes', 'Small-signal resistance is nVt / I', () => {
  // 1 mA of bias, tiny signal through 1 kΩ
  const r = solvePhasor(net('I1 a 0 0.001', ['DI1 a 0', { model: 'custom', is: 1e-14, n: 1, rs: 0 }], ['IS1 a 0', sine(1e-6, 1000)]), LIB);
  near(abs(r.nodes.a) / 1e-6, VT / 0.001, 1e-4); ok(r.notes.some((n) => /small signals/.test(n)), 'no small-signal note');
});
test('Diodes', 'Curve from Vary follows I = Is(e^(V/nVt) − 1)', () => {
  const r = vary(net('V1 a 0 1', ['DI1 a 0', { model: 'custom', is: 1e-14, n: 1, rs: 0 }]), LIB, { part: 'V1', param: 'v', from: 0.3, to: 0.7, count: 41 });
  r.x.forEach((v, k) => near(r.points[k].parts.DI1.i, 1e-14 * (Math.exp(v / VT) - 1) + 1e-12 * v, 1e-4));
});
test('Diodes', '200 random diode and resistor networks all solve', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) {
    const N = 3 + (k % 5), p = ['V1 x 0 ' + (rnd() * 60 - 30), 'R0 x n1 1000'];
    for (let i = 1; i <= N; i++) { const o = () => { const j = Math.floor(rnd() * (N + 1)); return j === 0 ? '0' : `n${j}`; }; p.push(`R${i} n${i} ${i === 1 ? '0' : `n${i - 1}`} ${10 ** (1 + rnd() * 5)}`); const a = o(), b = o(); if (a !== b) p.push(`DI${i} ${a} ${b}`); const c = o(), d = o(); if (c !== d) p.push(`DZ${i} ${c} ${d} ${3 + rnd() * 10}`); }
    const P = Object.values(solveDC(net(...p), LIB).parts).map((q) => q.power); within(P.reduce((a, b) => a + b, 0), 0, 1e-6 * Math.max(...P.map(Math.abs)) + 1e-12, `power in ${k}`);
  }
});
test('Transistors', 'Divider bias agrees with the textbook VBE method', () => {
  // Thevenin: Vth 2.105 V, Rth 8.246 kΩ; IB = (Vth − VBE)/(Rth + (β+1)RE)
  const r = solveDC(net('V1 c 0 12', 'R1 c b 47000', 'R2 b 0 10000', 'R3 c k 2200', 'R4 e 0 470', 'QN1 b k e 100'), LIB).parts.QN1;
  const vbe = r.pinV[0] - r.pinV[2], rth = 47e4 / 57 , ib = (120 / 57 - vbe) / (rth + 101 * 470);
  near(r.pinI[0], ib, 1e-6, 'IB'); near(r.pinI[1], 100 * ib, 1e-6, 'IC = β IB'); within(vbe, 0.67, 0.04, 'VBE');
});
test('Transistors', 'Region is named correctly', () => {
  const region = (rb) => { const n = net('V1 c 0 5', `R1 c b ${rb}`, 'R2 c k 1000', 'QN1 b k 0 100'); const r = solveDC(n, LIB).parts.QN1; return LIB['bjt-npn'].facts(n.parts.find((p) => p.id === 'QN1').params, r)[0][1]; };
  ok(region(1e6) === 'active', region(1e6)); ok(region(1e4) === 'saturated', region(1e4)); ok(region(1e12) === 'cut off', region(1e12));
});
test('Transistors', 'PNP is an exact mirror image of NPN', () => {
  const a = solveDC(net('V1 c 0 10', 'R1 c b 200000', 'R2 c k 1000', 'QN1 b k 0 100'), LIB), b = solveDC(net('V1 c 0 -10', 'R1 c b 200000', 'R2 c k 1000', 'QP1 b k 0 100'), LIB);
  near(b.nodes.k, -a.nodes.k, 1e-9); near(b.nodes.b, -a.nodes.b, 1e-9);
});
test('Transistors', 'Multivibrator oscillates near 0.693 RC per side', () => {
  const r = solveTime(net('V1 c 0 5', 'R1 c k1 1000', 'R2 c k2 1000', 'R3 c b1 47000', 'R4 c b2 47000', ['C1 k1 b2 1e-7', { v0: 1 }], 'C2 k2 b1 1e-7', 'QN1 b1 k1 0 100', 'QN2 b2 k2 0 100'), LIB, { stop: 0.05 });
  const v = r.nodes.k1, up = []; for (let k = 1; k < v.length; k++) if (v[k - 1] < 2.5 && v[k] >= 2.5) up.push(r.t[k]);
  const T = (up.at(-1) - up[1]) / (up.length - 2); ok(up.length > 5, 'does not oscillate'); within(T, 2 * 0.693 * 47e3 * 1e-7, 0.0007, 'period');
});
test('Transformer', 'Steps voltage by the turns ratio and passes no DC', () => {
  const r = solvePhasor(net(['VS1 a 0', sine(100, 50)], ['TR1 a 0 s 0 10', { r1: 0, r2: 0, k: 0.9999 }], 'R1 s 0 1e6'), LIB); near(abs(r.nodes.s), 9.999, 1e-5);
  within(solveDC(net('V1 a 0 5', 'TR1 a 0 s 0 10', 'R1 s 0 10'), LIB).nodes.s, 0, 1e-9);
});
test('Transformer', 'Reflected load: 10:1 makes 8 Ω look like about 800 Ω', () => {
  const r = solvePhasor(net(['VS1 a 0', sine(10, 1000)], ['TR1 a 0 s 0 10', { r1: 0, r2: 0, k: 0.9999, l: 100 }], 'R1 s 0 8'), LIB); const z = div(10, r.parts.TR1.pinI[0]), w = 2000 * Math.PI, want = add(cx(0, w * 100), div((w * 0.9999 * 10) ** 2, cx(8, w))); within(z.re, 800, 1, 'resistance'); near(z.re, want.re, 1e-6); near(z.im, want.im, 1e-6);
});
test('Transformer', 'Energy balances through a time run', () => {
  const r = solveTime(net(['VS1 a 0', sine(10, 50)], 'TR1 a 0 s 0 2', 'R1 s 0 10'), LIB, { stop: 0.02 });
  const k = r.t.length - 1; ok(abs(r.parts.TR1.pinI[0][k] + r.parts.TR1.pinI[1][k]) < 1e-12, 'primary current'); ok(Math.max(...r.nodes.s) > 4.5, 'no output');
});
test('Stage 2 refusals', 'Isolated secondary with no ground', () => refuses(() => solveTime(net(['VS1 a 0', sine(10, 50)], 'TR1 a 0 s t 10', 'R1 s t 100'), LIB, { stop: 0.02 }), 'floating', ['R1']));
test('Stage 2 refusals', 'Lossless primary across a battery in DC', () => refuses(() => solveDC(net('V1 a 0 5', ['TR1 a 0 s 0 10', { r1: 0 }], 'R1 s 0 10'), LIB), 'voltage-loop', ['V1', 'TR1']));
test('Stage 2 refusals', 'A bad point in a Vary run names the value', () => { const e = refuses(() => vary(net('V1 a 0 5', 'R1 a 0 10'), LIB, { part: 'R1', param: 'r', from: 10, to: -10, count: 3 }), 'bad-value', ['R1']); ok(/With R1 at 0 Ω/.test(e.message), e.message); });

// ---- The drawn examples ----
import { EXAMPLES } from '../editor/examples.js';
import { toNetlist, relocate } from '../editor/document.js';
import { sweep, describeResponse } from '../engine/index.js';
const example = (name) => { const d = EXAMPLES.map((e) => e.build()).find((x) => x.name === name); return { d, n: toNetlist(d, LIB).netlist, run: d.run }; };
test('Stage 2 examples', 'Rectifier output stays below the peak and ripples', () => { const { n, run } = example('Half-wave rectifier'), r = solveTime(n, LIB, run), v = r.parts.R1.v.filter((_, k) => r.t[k] > 0.05); ok(Math.max(...v) < 11.5 && Math.max(...v) > 11 && Math.min(...v) > 7 && Math.min(...v) < 9, `${Math.min(...v)} to ${Math.max(...v)}`); });
test('Stage 2 examples', 'LED runs near 9 mA', () => near(solveDC(example('LED and resistor').n, LIB).parts.LED1.i, 0.0094, 0.02));
test('Stage 2 examples', 'Zener output flattens near 5.1 V', () => { const { n, run } = example('Zener regulator'), r = vary(n, LIB, run.vary); near(r.points.at(-1).parts.VM1.v, 5.2, 0.02); near(r.points[40].parts.VM1.v, 4 * 1000 / 1330, 1e-3); });
test('Stage 2 examples', 'Amplifier gain is gm RC', () => { const { n, run } = example('Common-emitter amplifier'), ic = solveDC(n, LIB).parts.Q1.i, d = describeResponse(sweep(n, LIB, run), (p) => p.parts.VM1.v); near(d.peak, (ic / VT) * 2200, 0.01); });
test('Stage 2 examples', 'Moving the transistor keeps the amplifier working', () => { const { d } = example('Common-emitter amplifier'), m = relocate(d, LIB, 'Q1', { x: 6 }); ok(m, 'no route'); near(solveDC(toNetlist(m, LIB).netlist, LIB).parts.Q1.i, solveDC(toNetlist(d, LIB).netlist, LIB).parts.Q1.i, 1e-9); });
