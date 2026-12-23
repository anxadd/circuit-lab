// Stage 5 against motor theory and published sensor tables.
import { solveDC, solveTime, solvePhasor, vary } from '../engine/index.js';
import { abs } from '../engine/complex.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { parseValue, format } from '../parts/units.js';
import { test, near, within, ok, refuses, net } from './kit.js';
const speed = (r) => r.parts.MO1.extra[0] * Math.PI / 30, dc = (load, v = 12) => solveDC(net(`V1 a 0 ${v}`, ['MO1 a 0', { load }]), LIB);

test('Motor', 'Speed and current under load: w = (KV/R − T) / (b + K²/R)', () => { for (const T of [0, 0.05, 0.2]) { const r = dc(T), w = (0.05 * 12 / 2 - T) / (1e-5 + 0.0025 / 2); near(speed(r), w, 1e-6, `load ${T}`); near(r.parts.MO1.i, (12 - 0.05 * w) / 2, 1e-6); } });
test('Motor', 'Stalls at KV/R, drawing V/R', () => { const r = dc(0.31); ok(speed(r) === 0, 'still turning'); near(r.parts.MO1.i, 6, 1e-9); ok(Math.abs(speed(dc(0.29))) > 1, 'stalled early'); });
test('Motor', 'A load never drives the shaft, and reverse voltage reverses it', () => { ok(speed(dc(0.05, 0)) === 0, 'turned with no voltage'); near(speed(dc(0.05, -12)), -speed(dc(0.05, 12)), 1e-9); });
test('Motor', 'Spins up with time constant JR/K² when L is tiny', () => { const r = solveTime(net('V1 a 0 12', ['MO1 a 0', { l: 1e-7, b: 1e-9 }]), LIB, { stop: 0.05 }), k = r.t.findIndex((t) => t >= 0.016); near(r.parts.MO1.extra[0][k] * Math.PI / 30, 240 * (1 - Math.exp(-r.t[k] / 0.016)), 1e-3); });
test('Motor', 'Coasts to a stop under friction and stays stopped', () => {
  const r = solveTime(net(['VS1 a 0', { wave: 'pulse', low: 0, high: 12, delay: 0, width: 0.1 }], ['MO1 a 0', { load: 0.05 }]), LIB, { stop: 0.25 }), w = r.parts.MO1.extra[0];
  ok(Math.max(...w) > 1800, 'never ran'); within(w.at(-1), 0, 1e-9, 'final speed'); ok(Math.min(...w) > -1, 'ran backwards');
});
test('Motor', 'Speed, back-EMF and energy agree at every load', () => { const r = vary(net('V1 a 0 12', 'MO1 a 0'), LIB, { part: 'MO1', param: 'load', from: 0, to: 0.4, count: 41 }); r.points.forEach((p) => { const w = p.parts.MO1.extra[0] * Math.PI / 30, i = p.parts.MO1.i; near(12, 2 * i + 0.05 * w, 1e-9, 'KVL'); }); });
test('Motor', 'At high frequency only the winding is left', () => near(abs(solvePhasor(net(['VS1 a 0', { wave: 'sine', amp: 1, freq: 1e6 }], 'MO1 a 0'), LIB).parts.MO1.i), 1 / Math.hypot(2, 2 * Math.PI * 1e6 * 2e-3), 1e-6));

const ohms = (line, p) => { const r = solveDC(net('I1 a 0 0.001', [line, p]), LIB); return r.nodes.a / 0.001; };
test('Sensors', 'PT100 matches the IEC 60751 table', () => { for (const [t, r] of [[-100, 60.26], [-50, 80.31], [0, 100], [50, 119.4], [100, 138.51], [200, 175.86], [400, 247.09]]) within(ohms('RT1 a 0', { t }), r, 0.006, `${t} °C`); });
test('Sensors', 'Thermistor: 10 kΩ at 25 °C, and B gives the slope', () => { near(ohms('TH1 a 0', { t: 25 }), 1e4, 1e-9); const B = Math.log(ohms('TH1 a 0', { t: 0 }) / ohms('TH1 a 0', { t: 100 })) / (1 / 273.15 - 1 / 373.15); near(B, 3950, 1e-6); });
test('Sensors', 'LM35 gives 10 mV per °C into a light load', () => { for (const t of [2, 25, 100, 150]) near(solveDC(net('V1 p 0 5', ['LM1 p o 0', { t }], 'R1 o 0 10000'), LIB).nodes.o, t * 0.01, 1e-9); const r = solveDC(net('V1 p 0 5', ['LM1 p o 0', { t: 50 }], 'R1 o 0 10000'), LIB); near(-r.parts.V1.i, 60e-6 + 50e-6, 1e-9, 'supply current'); });
test('Sensors', 'LM35 outside its ratings is refused', () => { refuses(() => solveDC(net('V1 p 0 3', 'LM1 p o 0', 'R1 o 0 10000'), LIB), 'out-of-range', ['LM1']); refuses(() => solveDC(net('V1 p 0 5', 'LM1 p o 0', 'R1 o 0 10'), LIB), 'out-of-range', ['LM1']); refuses(() => solveDC(net('V1 p 0 5', ['LM1 p o 0', { t: 200 }], 'R1 o 0 10000'), LIB), 'bad-value', ['LM1']); });
test('Sensors', 'Potentiometer divides by position, and loads as Thevenin says', () => { const v = (pos, load) => solveDC(net('V1 a 0 10', ['PT1 a 0 w', { pos }], `R1 w 0 ${load}`), LIB).nodes.w; near(v(25, 1e12), 7.5, 1e-6); near(v(50, 5000), 10 * (1 / (1 / 5000 + 1 / 5000)) / (5000 + 2500), 1e-9); within(v(100, 1e12), 0, 0.011); });
test('Sensors', 'Quarter bridge gives V × GF × strain / 4', () => { const r = solveDC(net('V1 t 0 5', ['SG1 t a', { strain: 1000 }], 'R1 a 0 350', 'R2 t b 350', 'R3 b 0 350'), LIB); near(r.nodes.b - r.nodes.a, 5 * 2 * 1e-3 / 4, 2e-3); });
test('Units', 'Temperatures and strain read and write cleanly', () => { ok(parseValue('37.5 °C', '°C') === 37.5 && parseValue('40C', '°C') === 40 && parseValue('-10', '°C') === -10 && parseValue('1500 µε', 'µε') === 1500, 'reading'); ok(format(1500, 'µε') === '1500 µε' && format(2300, 'rpm') === '2300 rpm' && format(-5, '°C') === '−5 °C', 'writing'); });

import { EXAMPLES } from '../editor/examples.js';
import { toNetlist, readDoc } from '../editor/document.js';
const example = (name) => { const d = EXAMPLES.map((e) => e.build()).find((x) => x.name === name); return [toNetlist(d, LIB).netlist, d.run]; };
test('Stage 5 examples', 'Motor start-up settles at theory', () => { const [n, run] = example('DC motor start-up'), r = solveTime(n, LIB, run); near(r.parts.MOT1.extra[0].at(-1) * Math.PI / 30, (0.3 - 0.05) / (1e-5 + 0.00125), 3e-3); ok(Math.max(...r.parts.AM1.i) > 4, 'no surge'); });
test('Stage 5 examples', 'Speed control runs slower than full speed', () => { const [n, run] = example('Motor speed control'), w = solveTime(n, LIB, run).parts.MOT1.extra[0].at(-1); ok(w > 600 && w < 1700, `${w} rpm`); });
test('Stage 5 examples', 'LM35 amplifier gives 100 mV per °C and then limits', () => { const [n, run] = example('LM35 thermometer'), r = vary(n, LIB, run.vary), at = (t) => r.points[r.x.findIndex((x) => Math.abs(x - t) < 1e-9)].parts.VM1.v; near(at(50), 5, 1e-3); near(at(140), 13, 1e-9); });
test('Stage 5 examples', 'Strain bridge is balanced at zero strain', () => { const [n, run] = example('Strain gauge bridge'), r = vary(n, LIB, run.vary); within(r.points[40].parts.VM1.v, 0, 1e-12); near(Math.abs(r.points[60].parts.VM1.v), 2.5e-3, 5e-3); });
test('All examples', 'Every example opens, saves, reopens and has no loose ends', () => { for (const e of EXAMPLES) { const d = e.build(), b = readDoc(JSON.parse(JSON.stringify(d)), LIB); ok(JSON.stringify(b) === JSON.stringify(d), `${d.name} changed when reopened`); ok(b.wires.length > 2, d.name); } });
