// Real chips in the blueprint editor: the same answers as the bench and theory.
import { test, ok, near } from './kit.js';
import { solveDC, solveTime, solvePhasor } from '../engine/index.js';
import { LIBRARY } from '../parts/index.js';
import { toNetlist } from '../editor/document.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { PARTS } from '../bench/parts/index.js';
import { EXAMPLES } from '../bench/examples.js';
import { Runner } from '../bench/runner.js';
import { toSchematic } from '../bench/schematic.js';
import * as K from '../editor/geometry.js';
const G = 'Chips in the blueprint', V = (id, v, a) => ({ id, type: 'voltage-dc', params: { v }, nodes: [a, '0'] }), R = (id, r, a, b) => ({ id, type: 'resistor', params: { r }, nodes: [a, b] }), gnd = { id: 'G', type: 'ground', params: {}, nodes: ['0'] };
const chip = (type, wires) => { const def = LIBRARY[type]; return { id: 'U1', type, params: {}, nodes: def.names.map((n, k) => (k === def.vcc ? 'vcc' : k === def.gnd ? '0' : wires[n] ?? null)) }; }, dc = (...parts) => solveDC({ parts: [gnd, V('V1', 5, 'vcc'), ...parts] }, LIBRARY), fails = (f) => { try { f(); } catch (e) { return e.message; } return ''; };

test(G, 'Every gate chip follows its truth table on all four gates, and spare pins float', () => {
  const table = { 'chip-hc00': (a, b) => !(a && b), 'chip-hc02': (a, b) => !(a || b), 'chip-hc08': (a, b) => a && b, 'chip-hc32': (a, b) => a || b, 'chip-hc86': (a, b) => a !== b };
  for (const [type, f] of Object.entries(table)) for (let g = 1; g <= 4; g++) for (let k = 0; k < 4; k++) { const a = !!(k & 1), b = !!(k & 2), r = dc(chip(type, { [`${g}A`]: a ? 'vcc' : '0', [`${g}B`]: b ? 'vcc' : '0', [`${g}Y`]: 'y' }), R('R1', 1000, 'y', '0')); near(r.nodes.y, f(a, b) ? 5 * 1000 / 1050 : 0, 1e-3, `${type} gate ${g} ${a} ${b}`); ok(Math.abs(r.parts.V1.i) < 0.006, `${type}: spare outputs draw ${r.parts.V1.i}`); }
});
test(G, '555 blinks at the textbook rate: f = 1.44 / ((R1 + 2 R2) C)', () => {
  const n = { parts: [gnd, V('V1', 9, 'vcc'), R('RA', 10e3, 'vcc', 'd'), R('RB', 47e3, 'd', 'c'), { id: 'C1', type: 'capacitor', params: { c: 1e-6, v0: 0 }, nodes: ['c', '0'] }, chip('chip-555', { TRIG: 'c', THR: 'c', DISCH: 'd', OUT: 'o', RESET: 'vcc', 'RESET (low)': 'vcc' }), R('RL', 1000, 'o', '0')] };
  const r = solveTime(n, LIBRARY, { stop: 0.6 }), y = r.nodes.o, up = []; for (let k = 1; k < y.length; k++) if (y[k] > 4 && y[k - 1] <= 4) up.push(r.t[k]); const T = (up.at(-1) - up[1]) / (up.length - 2); near(T, Math.LN2 * (10e3 + 94e3) * 1e-6, 0.01, 'period'); ok(r.t.length < 20000, `${r.t.length} points`);
  ok(/keeps switching/.test(fails(() => solveDC(n, LIBRARY))), 'DC says why'); ok(/Use Time/.test(fails(() => solvePhasor({ parts: [...n.parts, { id: 'S', type: 'voltage-signal', params: { wave: 'sine', amp: 1, offset: 0, freq: 50, phase: 0, duty: 50 }, nodes: ['z', '0'] }, R('RZ', 100, 'z', '0')] }, LIBRARY))), 'AC says why'); ok(solveTime(n, LIBRARY, { stop: 0.1, start: 'steady' }).notes.some((q) => /switch-on/.test(q)), 'steady start');
});
test(G, 'Counter counts the clock, wraps after 15', () => {
  const r = solveTime({ parts: [gnd, V('V1', 5, 'vcc'), { id: 'CK', type: 'voltage-signal', params: { wave: 'square', amp: 2.5, offset: 2.5, freq: 1000, phase: 0, duty: 50 }, nodes: ['ck', '0'] }, chip('chip-hc161', { 'CLR (low)': 'vcc', 'LOAD (low)': 'vcc', ENP: 'vcc', ENT: 'vcc', CLK: 'ck', QA: 'a', QB: 'b', QC: 'c', QD: 'd' })] }, LIBRARY, { stop: 0.0202 }), at = (t) => { let k = r.t.findIndex((q) => q >= t); return ['a', 'b', 'c', 'd'].reduce((s, n, j) => s + (r.nodes[n][k] > 2.5 ? 1 << j : 0), 0); };
  const first = at(0.0003); for (let k = 1; k < 20; k++) ok(at(k * 1e-3 + 0.0003) === (first + k) % 16, `clock ${k}: ${at(k * 1e-3 + 0.0003)}`);
});
test(G, 'Relay and regulator: DC, both contacts, dropout', () => {
  const relay = (v) => dc(V('VC', v, 'k'), { id: 'K1', type: 'bench-relay', params: {}, nodes: ['k', '0', 'vcc', 'no', 'nc'] }, R('R1', 100, 'no', '0'), R('R2', 100, 'nc', '0')).nodes; ok(relay(5).no > 4.9 && relay(5).nc < 0.01, 'on'); ok(relay(2).nc > 4.9 && relay(2).no < 0.01, 'off');
  const reg = (v) => solveDC({ parts: [gnd, V('V1', v, 'i'), { id: 'U1', type: 'bench-regulator', params: { v: 5 }, nodes: ['i', '0', 'o'] }, R('R1', 100, 'o', '0')] }, LIBRARY).nodes.o; near(reg(12), 5, 1e-3); ok(reg(6) < 4.1 && reg(6) > 3.8, `dropout ${reg(6)}`);
  const quiet = solvePhasor({ parts: [gnd, { id: 'V1', type: 'voltage-signal', params: { wave: 'sine', amp: 1, offset: 12, freq: 50, phase: 0, duty: 50 }, nodes: ['i', '0'] }, { id: 'U1', type: 'bench-regulator', params: { v: 5 }, nodes: ['i', '0', 'o'] }, R('R1', 100, 'o', '0')] }, LIBRARY).nodes.o; ok(Math.hypot(quiet.re ?? quiet[0], quiet.im ?? quiet[1]) < 1e-3, 'ripple is held back');
});
test(G, 'Bench examples with chips read the same once drawn', () => {
  for (const name of ['Logic gates', 'Counting display']) { const r = new Runner(PARTS, LIB); r.update(EXAMPLES.find((e) => e.name === name).build()); r.tick(0.05, 1e9); const { doc } = toSchematic(r.doc || EXAMPLES.find((e) => e.name === name).build(), PARTS, LIB, r.results, (p) => r.volts(p)), d = solveDC(toNetlist(doc, LIBRARY).netlist, LIBRARY).parts; let n = 0; for (const id in d) if (r.results[id]?.i != null && /^(R|LED)/.test(id)) { n++; ok(Math.abs(d[id].i - r.results[id].i) < 2e-5, `${name} ${id}: ${d[id].i} against ${r.results[id].i}`); } ok(n > 4, `${n} compared`); }
});
test(G, 'No two pins of a chip share a spot, and pin numbers match the package', () => { for (const def of Object.values(LIBRARY).filter((d) => d.group === 'Chips')) { const p = K.pinDefs(def, {}); ok(new Set(p.map((q) => `${q.x},${q.y}`)).size === p.length, def.type); if (def.names) ok(p.length === def.names.length && p.every((q, k) => q.name.startsWith(`pin ${k + 1},`)), def.type); } });
