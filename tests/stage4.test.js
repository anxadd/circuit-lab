// Logic parts against their textbook truth tables and sequences.
import { LogicSim, truthTable } from '../logic/sim.js';
import { LIBRARY as LIB, LOGIC_PARTS } from '../parts/index.js';
import { pinDefs } from '../editor/geometry.js';
import { test, ok, refuses } from './kit.js';

// part('and', 'G1', {A: 'a', Y: 'y'}, {inputs: 2})
const part = (type, id, wires, params = {}) => { const def = LIB[type], full = { ...Object.fromEntries(def.params.map((s) => [s.key, s.default])), ...params }; return { id, type, params: full, nodes: pinDefs(def, full).map((d) => wires[d.name] ?? null) }; };
const sw = (id, node, on = '0') => part('logic-switch', id, { out: node }, { on }), lamp = (id, node) => part('logic-lamp', id, { in: node }), clock = (freq = 1) => part('logic-clock', 'CLK1', { out: 'clk' }, { freq });
const sim = (...parts) => new LogicSim({ parts }, LIB), val = (s, node) => s.nets.find((n) => n.name === node).value;
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);

const RULE = { and: (v) => v.every(Boolean), or: (v) => v.some(Boolean), nand: (v) => !v.every(Boolean), nor: (v) => !v.some(Boolean), xor: (v) => v.reduce((a, b) => a + b, 0) % 2 === 1, xnor: (v) => v.reduce((a, b) => a + b, 0) % 2 === 0 };
test('Gates', 'All six gates with 2, 3 and 4 inputs match their definitions', () => {
  for (const [type, rule] of Object.entries(RULE)) for (const n of [2, 3, 4]) {
    const names = 'ABCD'.slice(0, n).split(''), t = truthTable({ parts: [...names.map((x) => sw(`S${x}`, x)), part(type, 'G1', { ...Object.fromEntries(names.map((x) => [x, x])), Y: 'y' }, { inputs: n }), lamp('Y1', 'y')] }, LIB);
    ok(t.rows.length === 2 ** n, 'rows'); for (const r of t.rows) same(r[n], Number(rule(r.slice(0, n))), `${type}${n} ${r.slice(0, n)}`);
  }
});
test('Gates', 'NOT, and unknown inputs only matter when they can change the answer', () => {
  const s = sim(sw('S1', 'a'), part('not', 'N1', { A: 'a', Y: 'na' }), part('and', 'G1', { A: 'a', B: 'open', Y: 'y0' }), part('or', 'G2', { A: 'a', B: 'open', Y: 'y1' }));
  same([val(s, 'na'), val(s, 'y0'), val(s, 'y1')], [1, 0, null], 'a = 0'); s.toggle('S1'); same([val(s, 'na'), val(s, 'y0'), val(s, 'y1')], [0, null, 1], 'a = 1'); ok(s.notes.some((n) => /G1 input B/.test(n)), 'no note');
});
test('Gates', 'Full adder from five gates', () => {
  const t = truthTable({ parts: [sw('A', 'a'), sw('B', 'b'), sw('C', 'c'), part('xor', 'X1', { A: 'a', B: 'b', Y: 'p' }), part('xor', 'X2', { A: 'p', B: 'c', Y: 's' }), part('and', 'A1', { A: 'a', B: 'b', Y: 'g' }), part('and', 'A2', { A: 'p', B: 'c', Y: 'h' }), part('or', 'O1', { A: 'g', B: 'h', Y: 'co' }), lamp('SUM', 's'), lamp('CO', 'co')] }, LIB);
  for (const [a, b, c, s, co] of t.rows) ok(a + b + c === s + 2 * co, `${a}+${b}+${c}`);
});
test('Mux', '2, 4 and 8 inputs: the selected one gets through, for every combination', () => {
  for (const n of [2, 4, 8]) { const bits = Math.log2(n);
    for (let sel = 0; sel < n; sel++) for (const hot of [0, 1]) {
      const p = [part('mux', 'M1', { ...Object.fromEntries(Array.from({ length: n }, (_, k) => [`I${k}`, `i${k}`])), ...Object.fromEntries(Array.from({ length: bits }, (_, b) => [`S${b}`, `s${b}`])), Y: 'y' }, { size: n })];
      for (let k = 0; k < n; k++) p.push(sw(`I${k}`, `i${k}`, String(k === sel ? hot : 1 - hot))); for (let b = 0; b < bits; b++) p.push(sw(`Q${b}`, `s${b}`, String((sel >> b) & 1)));
      same(val(sim(...p), 'y'), hot, `${n}:1 select ${sel}`);
    } }
});
test('7-segment', 'Decoder lights the right segments for 0 to 9, blanks 10 to 15', () => {
  // Standard table, segments a to g
  const T = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
  for (let n = 0; n < 16; n++) { const s = sim(...['A', 'B', 'C', 'D'].map((x, b) => sw(x, x, String((n >> b) & 1))), part('seg-decoder', 'D1', { A: 'A', B: 'B', C: 'C', D: 'D', ...Object.fromEntries('abcdefg'.split('').map((x) => [x, x])) })); same('abcdefg'.split('').map((x) => val(s, x)).join(''), T[n] || '0000000', `digit ${n}`); }
});
const ff = (type, pins, params) => sim(...Object.keys(pins).map((k) => sw(`S${k}`, k, String(pins[k]))), sw('SCK', 'clk'), part(type, 'F1', { ...Object.fromEntries(Object.keys(pins).map((k) => [k, k])), CLK: 'clk', Q: 'q', "Q'": 'nq' }, params));
const pulse = (s) => { s.toggle('SCK'); s.toggle('SCK'); return val(s, 'q'); };
test('Flip-flops', 'D follows D only on the clock edge', () => {
  const s = ff('d-ff', { D: 1 }); same(val(s, 'q'), 0, 'before'); s.toggle('SCK'); same([val(s, 'q'), val(s, 'nq')], [1, 0], 'rising'); s.toggle('SD'); same(val(s, 'q'), 1, 'D changed while high'); s.toggle('SCK'); same(val(s, 'q'), 1, 'falling'); s.toggle('SCK'); same(val(s, 'q'), 0, 'next rising');
  const f = ff('d-ff', { D: 1 }, { edge: 'fall' }); f.toggle('SCK'); same(val(f, 'q'), 0, 'falling type, rising'); f.toggle('SCK'); same(val(f, 'q'), 1, 'falling type, falling');
});
test('Flip-flops', 'JK: hold, reset, set, toggle from both states', () => {
  for (const [j, k, next] of [[0, 0, (q) => q], [0, 1, () => 0], [1, 0, () => 1], [1, 1, (q) => 1 - q]]) for (const q0 of ['0', '1']) same(pulse(ff('jk-ff', { J: j, K: k }, { q0 })), next(Number(q0)), `J${j} K${k} from ${q0}`);
});
test('Flip-flops', 'T toggles only when T is 1', () => { const s = ff('t-ff', { T: 1 }); same([pulse(s), pulse(s), pulse(s)], [1, 0, 1], 'toggling'); s.toggle('ST'); same([pulse(s), pulse(s)], [1, 1], 'holding'); });
test('Flip-flops', 'Unknown start stays unknown until it is cleared or loaded', () => {
  const t = ff('t-ff', { T: 1 }, { q0: 'x' }); same([pulse(t), pulse(t)], [null, null], 'toggling an unknown'); const d = ff('d-ff', { D: 1 }, { q0: 'x' }); same(val(d, 'q'), null, 'before'); same(pulse(d), 1, 'loaded');
});
test('Flip-flops', "PR' and CLR' act without the clock", () => { const s = ff('d-ff', { D: 0, "PR'": 1, "CLR'": 1 }); s.toggle("SPR'"); same(val(s, 'q'), 1, 'preset'); s.toggle("SPR'"); same(val(s, 'q'), 1, 'released'); s.toggle("SCLR'"); same(val(s, 'q'), 0, 'clear'); });
test('Flip-flops', 'SR latch sets, resets, holds, and shows ? for S = R = 1', () => {
  const s = sim(sw('S', 's'), sw('R', 'r'), part('sr-latch', 'L1', { S: 's', R: 'r', Q: 'q', "Q'": 'nq' })), go = (...ids) => { ids.forEach((i) => s.toggle(i)); return val(s, 'q'); };
  same(go('S'), 1, 'set'); same(go('S'), 1, 'hold'); same(go('R'), 0, 'reset'); same(go('R'), 0, 'hold'); same(go('S', 'R'), null, 'both');
});
test('Flip-flops', 'Latch built from two NOR gates works like the chip', () => {
  const s = sim(sw('S', 's'), sw('R', 'r'), part('nor', 'G1', { A: 'r', B: 'nq', Y: 'q' }), part('nor', 'G2', { A: 's', B: 'q', Y: 'nq' })), go = (i) => { s.toggle(i); return val(s, 'q'); };
  same(val(s, 'q'), null, 'never set'); same(go('S'), 1, 'set'); same(go('S'), 1, 'hold'); same(go('R'), 0, 'reset'); same(go('R'), 0, 'hold');
});
const count = (s, id, n) => { const out = []; for (let k = 0; k < n; k++) { s.step(); s.step(); out.push(s.parts.find((p) => p.id === id).memory.q); } return out; };
test('Counters', 'Counts up and down with any modulus', () => {
  const make = (p) => sim(clock(), part('counter', 'C1', { CLK: 'clk', Q0: 'a', Q1: 'b', Q2: 'c', Q3: 'd', CO: 'co' }, p));
  same(count(make({ mod: 10 }), 'C1', 12), [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2], 'decade'); same(count(make({ mod: 6, dir: 'down' }), 'C1', 7), [5, 4, 3, 2, 1, 0, 5], 'down'); same(count(make({ mod: 16 }), 'C1', 17).at(-1), 1, 'sixteen');
});
test('Counters', 'Two decades chained through CO count to 99 and wrap', () => {
  const s = sim(clock(), part('counter', 'C1', { CLK: 'clk', Q0: 'a', CO: 'co' }), part('counter', 'C2', { CLK: 'clk', EN: 'co', Q0: 'z', CO: 'c2' })), q = (id) => s.parts.find((p) => p.id === id).memory.q;
  for (let n = 1; n <= 101; n++) { s.step(); s.step(); same(10 * q('C2') + q('C1'), n % 100, `after ${n}`); }
});
test('Counters', 'Ripple counter from JK flip-flops', () => {
  const one = part('logic-constant', 'K1', { out: 'h' }), f = (k, ck) => part('jk-ff', `F${k}`, { J: 'h', K: 'h', CLK: ck, Q: `q${k}`, "Q'": `n${k}` }, { edge: 'fall' }), s = sim(clock(), one, f(0, 'clk'), f(1, 'q0'), f(2, 'q1'));
  for (let n = 1; n <= 17; n++) { s.step(); s.step(); same(val(s, 'q0') + 2 * val(s, 'q1') + 4 * val(s, 'q2'), n % 8, `after ${n}`); }
});
test('Counters', 'Shift register moves one place per clock', () => {
  const f = (k, d) => part('d-ff', `F${k}`, { D: d, CLK: 'clk', Q: `q${k}` }), s = sim(clock(), sw('S1', 'in', '1'), f(0, 'in'), f(1, 'q0'), f(2, 'q1')), seen = [];
  for (let n = 0; n < 4; n++) { s.step(); s.step(); if (n === 0) s.toggle('S1'); seen.push([0, 1, 2].map((k) => val(s, `q${k}`)).join('')); } same(seen, ['100', '010', '001', '000'], 'pattern');
});
test('Clock', 'Two clocks keep their own time', () => { const s = sim(clock(1), part('logic-clock', 'CLK2', { out: 'fast' }, { freq: 3 }), lamp('Y1', 'clk'), lamp('Y2', 'fast')); for (let k = 0; k < 400; k++) s.step(); const n = s.history.filter((h, k) => k && /CLK2/.test(h.event)).length, m = s.history.filter((h, k) => k && /CLK1/.test(h.event)).length; ok(Math.abs(n / m - 3) < 0.05, `${n} to ${m}`); ok(s.time > 60, 'time'); });
test('Logic refusals', 'Two outputs wired together', () => refuses(() => sim(sw('S1', 'a'), sw('S2', 'a'), lamp('Y1', 'a')), 'clash', ['S1', 'S2']));
test('Logic refusals', 'A loop that oscillates', () => { const s = sim(sw('S1', 'en'), part('nand', 'G1', { A: 'en', B: 'y', Y: 'y' }), lamp('Y1', 'y')); same(val(s, 'y'), 1, 'held'); refuses(() => s.toggle('S1'), 'race', ['G1']); });
test('Logic refusals', 'Truth table of a circuit with memory', () => refuses(() => truthTable({ parts: [sw('S1', 'd'), sw('S2', 'k'), part('d-ff', 'F1', { D: 'd', CLK: 'k', Q: 'q' }), lamp('Y1', 'q')] }, LIB), 'memory', ['F1']));
test('Logic refusals', 'Truth table with no inputs, and nothing placed', () => { refuses(() => truthTable({ parts: [part('logic-constant', 'K1', { out: 'a' }), lamp('Y1', 'a')] }, LIB), 'no-input'); refuses(() => sim(), 'empty'); });
test('Logic parts', 'Every part draws and has whole-grid pins that don’t overlap', () => { for (const d of LOGIC_PARTS) for (const s of d.params.find((q) => q.choices && /inputs|size/.test(q.key))?.choices || [[null]]) { const p = Object.fromEntries(d.params.map((q) => [q.key, q.default])); if (s[0]) p[d.params[0].key] = s[0]; const pins = pinDefs(d, p); ok(new Set(pins.map((q) => `${q.x},${q.y}`)).size === pins.length && pins.every((q) => Number.isInteger(q.x) && Number.isInteger(q.y)), d.type); ok(!/NaN|undefined/.test(d.draw(p)), `${d.type} drawing`); } });

import { EXAMPLES } from '../editor/examples.js';
import { toNetlist, readDoc, emptyDoc, addPart, addWire, relocate } from '../editor/document.js';
const example = (name) => { const d = EXAMPLES.map((e) => e.build()).find((x) => x.name === name); return toNetlist(d, LIB).netlist; };
test('Stage 4 examples', 'Half adder', () => same(truthTable(example('Half adder'), LIB).rows, [[0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1]], 'table'));
test('Stage 4 examples', 'NOR latch: unknown, set, hold, reset', () => { const s = new LogicSim(example('NOR latch'), LIB), q = () => s.state().Q.pins.in; same(q(), null, 'start'); s.toggle('S'); same(q(), 1, 'set'); s.toggle('S'); same(q(), 1, 'hold'); s.toggle('R'); same(q(), 0, 'reset'); });
test('Stage 4 examples', 'Counter shows each digit on the display', () => { const s = new LogicSim(example('Decade counter with display'), LIB), lit = () => Object.entries(s.state().DIS1.pins).filter(([, v]) => v).map(([k]) => k).join(''); const want = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']; for (let n = 0; n < 12; n++) { same(lit(), want[n % 10], `count ${n}`); s.step(); s.step(); } });
test('Stage 4 examples', 'Ripple counter counts to 7 and wraps', () => { const s = new LogicSim(example('Ripple counter'), LIB); for (let n = 0; n < 10; n++) { const v = s.state(); same(v.Q0.pins.in + 2 * v.Q1.pins.in + 4 * v.Q2.pins.in, n % 8, `count ${n}`); s.step(); s.step(); } });
test('Stage 4 examples', 'Multiplexer passes the selected input', () => { const s = new LogicSim(example('4-to-1 multiplexer'), LIB), y = () => s.state().Y.pins.in; same(y(), 0, '00'); s.toggle('S0'); same(y(), 1, '01'); s.toggle('S1'); same(y(), 0, '11'); });
test('Stage 4 drawing', 'Changing the number of inputs keeps the wires on their pins', () => {
  let d = addPart(emptyDoc('logic'), LIB, 'and', 8, 0).doc; d = addPart(d, LIB, 'logic-switch', 0, 0).doc; d = addWire(d, LIB, [2, 0], [6, 1]);
  const n = relocate(d, LIB, 'AND1', { params: { inputs: 4 } }), p = toNetlist(n, LIB).netlist.parts, g = p.find((q) => q.id === 'AND1'), s = p.find((q) => q.id === 'S1'); ok(g.nodes.length === 5 && g.nodes[1] === s.nodes[0] && new Set(g.nodes).size === 5, JSON.stringify(g.nodes));
});
test('Stage 4 drawing', 'Files that mix logic and ordinary parts are refused', () => { const a = addPart(emptyDoc('logic'), LIB, 'and', 0, 0).doc, b = addPart(emptyDoc(), LIB, 'resistor', 9, 0).doc; let msg = ''; try { readDoc({ ...a, parts: [...a.parts, ...b.parts] }, LIB); } catch (e) { msg = e.message; } ok(/mixes/.test(msg), msg); ok(readDoc(JSON.parse(JSON.stringify(a)), LIB).kind === 'logic', 'kind lost'); });

// Which pins share a node, by name, so two drawings can be compared
const joins = (d) => { const m = {}; for (const p of toNetlist(d, LIB).netlist.parts) p.nodes.forEach((n, k) => { if (n != null) (m[n] ||= []).push(`${p.id}.${pinDefs(LIB[p.type], p.params)[k].name}`); }); return JSON.stringify(Object.values(m).filter((x) => x.length > 1).map((x) => x.sort().join(' ')).sort()); };
test('Stage 4 drawing', 'Turning or resizing any part in any example never makes or breaks a connection', () => {
  let done = 0, declined = 0;
  for (const e of EXAMPLES) { const d = e.build(), was = joins(d);
    for (const p of d.parts) {
      const sizes = LIB[p.type].params.find((s) => /^(inputs|size)$/.test(s.key));
      const tries = [1, 2, 3].map((k) => ({ rot: (p.rot + k) & 3 })).concat((sizes?.choices || []).filter(([v]) => v > Number(p.params[sizes.key])).map(([v]) => ({ params: { ...p.params, [sizes.key]: v } })));
      for (const t of tries) { const m = relocate(d, LIB, p.id, t); if (!m) { declined++; continue; } done++; ok(joins(m) === was, `${d.name}: ${p.id} ${JSON.stringify(t)}\n${was}\n${joins(m)}`); }
    } }
  ok(done > 200 && declined < done * 0.15, `${done} done, ${declined} declined`);
});
