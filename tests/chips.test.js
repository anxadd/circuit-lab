// Chips on the bench, against their datasheet truth tables and formulas.
import { test, ok, near } from './kit.js';
import { LiveSim } from '../engine/live.js';
import { BENCH_LIBRARY as LIB } from '../bench/electric.js';
import { PARTS } from '../bench/parts/index.js';
import { EXAMPLES } from '../bench/examples.js';
import { Runner } from '../bench/runner.js';
import * as M from '../bench/model.js';
const G = 'Chips';

// A chip on its own: drive its pins by name, read any pin. Sources go through
// 1 ohm so inputs can be changed while it runs.
function rig(type, supply = 5) {
  const def = PARTS[type], names = def.pins({}).map((p) => p.name.replace(/^pin \d+, /, '')), at = (n) => { const k = names.indexOf(n); if (k < 0) throw new Error(`${type} has no pin ${n}`); return k; }, vcc = names.findIndex((n) => /VCC|VDD/.test(n)), gnd = at('GND'), drive = {}; let sim = null;
  const build = () => { const node = (k) => (k === gnd ? '0' : `n${k}`), parts = [{ id: 'G', type: 'ground', params: {}, nodes: ['0'] }, ...def.circuit({ id: 'U1', params: {} }, node, {}), { id: 'VS', type: 'voltage-dc', params: { v: supply }, nodes: [node(vcc), '0'] }]; for (const [n, v] of Object.entries(drive)) parts.push({ id: `S${at(n)}`, type: 'voltage-dc', params: { v: v === true ? supply : v || 0 }, nodes: [`s${at(n)}`, '0'] }, { id: `R${at(n)}`, type: 'resistor', params: { r: 1 }, nodes: [`s${at(n)}`, node(at(n))] }); sim = new LiveSim({ parts }, LIB, { carry: sim?.carry() || {}, time: sim?.time || 0 }); sim.advance(1e-6, 1e9); };
  return { set(o) { Object.assign(drive, o); build(); return this; }, bit(n) { const v = sim.now().parts.U1.pinV[at(n)]; if (v > supply * 0.9) return 1; if (v < supply * 0.1) return 0; return `${v} V`; }, pulse(n) { this.set({ [n]: false }); this.set({ [n]: true }); return this; } };
}
const bits = (n, k) => [...Array(n).keys()].map((j) => !!((k >> j) & 1));

test(G, 'Every gate in 74HC00, 02, 04, 08, 32 and 86 matches its truth table', () => {
  const f = { hc00: (a, b) => !(a && b), hc02: (a, b) => !(a || b), hc08: (a, b) => a && b, hc32: (a, b) => a || b, hc86: (a, b) => a !== b };
  for (const [t, g] of Object.entries(f)) { const r = rig(t); for (let k = 0; k < 4; k++) { const [a, b] = bits(2, k); r.set(Object.fromEntries([1, 2, 3, 4].flatMap((u) => [[`${u}A`, a], [`${u}B`, b]]))); for (const u of [1, 2, 3, 4]) ok(r.bit(`${u}Y`) === Number(g(a, b)), `${t} gate ${u}, ${a} ${b}: ${r.bit(`${u}Y`)}`); } }
  const r = rig('hc04'); for (const a of [false, true]) { r.set(Object.fromEntries([1, 2, 3, 4, 5, 6].map((u) => [`${u}A`, a]))); for (let u = 1; u <= 6; u++) ok(r.bit(`${u}Y`) === Number(!a), `hc04 ${u}`); }
});
test(G, 'D flip-flop: takes D on the rising edge only; clear and preset override', () => {
  const r = rig('hc74').set({ '1CLR (low)': true, '1PRE (low)': true, '1D': true, '1CLK': false }); ok(r.bit('1Q') === 0, 'start'); r.set({ '1CLK': true }); ok(r.bit('1Q') === 1 && r.bit('1Q̅') === 0, 'edge'); r.set({ '1D': false }); ok(r.bit('1Q') === 1, 'D alone'); r.set({ '1CLK': false }); ok(r.bit('1Q') === 1, 'falling'); r.set({ '1CLK': true }); ok(r.bit('1Q') === 0, 'second'); r.set({ '1PRE (low)': false }); ok(r.bit('1Q') === 1, 'preset'); r.set({ '1PRE (low)': true, '1CLR (low)': false }); ok(r.bit('1Q') === 0, 'clear');
});
test(G, 'JK flip-flop: hold, reset, set, toggle, on the falling edge', () => {
  const r = rig('hc112').set({ '2CLR (low)': true, '2PRE (low)': true, '2J': false, '2K': false, '2CLK': true }), go = (j, k) => { r.set({ '2J': j, '2K': k }); r.set({ '2CLK': false }); const q = r.bit('2Q'); r.set({ '2CLK': true }); ok(r.bit('2Q') === q, 'rising edge changed it'); return q; };
  ok([go(false, false), go(true, false), go(false, false), go(true, true), go(true, true), go(false, true)].join('') === '011010', 'sequence');
});
test(G, 'Counter runs 0 to 15 and round, with carry at 15; load and clear work', () => {
  const r = rig('hc161').set({ 'CLR (low)': true, 'LOAD (low)': true, ENP: true, ENT: true, A: true, B: false, C: true, D: false, CLK: false }), q = () => r.bit('QA') + 2 * r.bit('QB') + 4 * r.bit('QC') + 8 * r.bit('QD');
  for (let k = 0; k < 18; k++) { ok(q() === k % 16 && r.bit('RCO') === Number(k % 16 === 15), `${k}: ${q()}`); r.pulse('CLK'); } r.set({ 'LOAD (low)': false }).pulse('CLK'); ok(q() === 5, 'load'); r.set({ 'CLR (low)': false }); ok(q() === 0, 'clear');
});
test(G, 'Decoder and multiplexer select the right line for every input', () => {
  const d = rig('hc138').set({ G1: true, 'G2A (low)': false, 'G2B (low)': false }); for (let k = 0; k < 8; k++) { const [A, B, C] = bits(3, k); d.set({ A, B, C }); for (let y = 0; y < 8; y++) ok(d.bit(`Y${y}`) === Number(y !== k), `138: ${k} Y${y}`); } d.set({ G1: false }); ok(d.bit('Y7') === 1, 'disabled');
  const m = rig('hc153').set({ '1G (low)': false, '2G (low)': false }); for (let k = 0; k < 4; k++) for (let on = 0; on < 4; on++) { const [A, B] = bits(2, k); m.set({ A, B, ...Object.fromEntries([0, 1, 2, 3].flatMap((j) => [[`1C${j}`, j === on], [`2C${j}`, j !== on]])) }); ok(m.bit('1Y') === Number(k === on) && m.bit('2Y') === Number(k !== on), `153: ${k} ${on}`); }
});
test(G, '7-segment driver shows 0 to 9 and nothing above', () => {
  const want = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg'], r = rig('cd4511').set({ 'LT (low)': true, 'BL (low)': true, LE: false }); for (let k = 0; k < 12; k++) { const [A, B, C, D] = bits(4, k); r.set({ A, B, C, D }); const on = [...'abcdefg'].filter((s) => r.bit(s) === 1).join(''); ok(on === (want[k] || ''), `${k}: ${on}`); }
});
test(G, 'NE555 flashes at 1.44 / ((R1 + 2 R2) C)', () => {
  const d = M.remove(EXAMPLES.find((e) => e.name === 'Timer with a 555').build(), 'OS1', PARTS), r = new Runner(PARTS, LIB); r.update(d); if (r.error) throw r.error; const t = []; let was = null; r.sim.advance(5, 1e9, () => { const q = r.sim.c.parts.find((p) => p.id === 'U1').logic.out[0]; if (was === false && q) t.push(r.sim.time); was = q; });
  ok(t.length > 5, `${t.length} pulses`); near(t[4] - t[3], Math.LN2 * (10000 + 66000) * 1e-5, 0.01, 'period');
});
test(G, '741 amplifier: gain −10, and it clips about 2 V from the rails', () => {
  const d = EXAMPLES.find((e) => e.name === 'Op-amp amplifier').build(), peak = (amp) => { const r = new Runner(PARTS, LIB); r.update(M.setParam(d, 'FG1', { amp })); if (r.error) throw r.error; let hi = -99, lo = 99; r.sim.advance(0.06, 1e9, () => { if (r.sim.time < 0.02) return; const v = r.sim.now().parts.U1.pinV[2]; hi = Math.max(hi, v); lo = Math.min(lo, v); }); return [hi, lo]; };
  const a = peak(0.5); near(a[0], 0.5 * 10000 / 1050, 0.01); near(a[1], -0.5 * 10000 / 1050, 0.01); const c = peak(3); near(c[0], 10, 0.05); near(c[1], -10, 0.05);
});
test(G, 'Counting display goes 0 to 9 and back to 0 on button presses', () => {
  const r = new Runner(PARTS, LIB); r.update(EXAMPLES.find((e) => e.name === 'Counting display').build()); if (r.error) throw r.error; const seen = () => { r.tick(0.02, 1e9); return [...'abcdefg'].filter((s) => r.results[`DS1.${s}`]?.i > 0.002).join(''); }, want = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg'];
  for (let k = 0; k < 12; k++) { const s = seen(); ok(s === want[k % 10], `press ${k}: ${s}, wanted ${want[k % 10]}`); r.press('SW1', true); r.tick(0.02, 1e9); r.press('SW1', false); }
});
test(G, 'Logic gates example lights AND, OR and XOR correctly', () => {
  const r = new Runner(PARTS, LIB); r.update(EXAMPLES.find((e) => e.name === 'Logic gates').build()); for (let k = 0; k < 4; k++) { const [a, b] = bits(2, k); r.press('SW1', a); r.press('SW2', b); r.tick(0.01, 1e9); if (r.error) throw r.error; const on = [1, 2, 3].map((n) => Number(r.results[`LED${n}`].i > 0.003)).join(''); ok(on === [a && b, a || b, a !== b].map(Number).join(''), `${a} ${b}: ${on}`); }
});
const small = (list) => { const r = new Runner(PARTS, LIB); const d = { ...M.newBench(), items: [], wires: [] }; const n = new LiveSim({ parts: [{ id: 'G', type: 'ground', params: {}, nodes: ['0'] }, ...list] }, LIB); void r; void d; n.advance(0.05, 1e9); return n.now().parts; }, src = (v, a) => ({ id: `V${a}`, type: 'voltage-dc', params: { v }, nodes: [a, '0'] }), res = (r, a, b = '0') => ({ id: `R${a}`, type: 'resistor', params: { r }, nodes: [a, b] });
test(G, 'Regulator: holds 5 V, drops out 2 V above the input limit, limits current', () => { const run = (v, r) => small([src(v, 'a'), { id: 'U1', type: 'bench-regulator', params: { v: 5 }, nodes: ['a', '0', 'b'] }, res(r, 'b')]).U1; near(run(9, 100).pinV[2], 5, 0.001); near(run(6, 100).pinV[2], 4, 0.01); near(-run(12, 0.1).pinI[2], 1.5, 0.001); });
test(G, 'Relay switches over at its pull-in voltage and holds until it drops out', () => { const run = (v) => small([src(v, 'a'), src(10, 'c'), { id: 'K1', type: 'bench-relay', params: {}, nodes: ['a', '0', 'c', 'no', 'nc'] }, res(1000, 'no'), res(1000, 'nc')]); near(run(5).Rno.v, 10, 0.001); near(run(5).Rnc.v + 1, 1, 0.001); near(run(2).Rnc.v, 10, 0.001); });
test(G, 'Three inverters in a ring oscillate instead of hanging', () => { const n = new LiveSim({ parts: [{ id: 'G', type: 'ground', params: {}, nodes: ['0'] }, src(5, 'v'), { id: 'U1', type: 'chip-hc04', params: {}, nodes: ['a', 'b', 'b', 'c', 'c', 'a', '0', 'd', '0', 'e', '0', 'f', '0', 'v'] }] }, LIB); let flips = 0, was = null; n.advance(6e-7, 1e9, () => { const q = n.now().parts.U1.pinV[0] > 2.5; if (was !== null && q !== was) flips++; was = q; }); near(flips, 20, 0.15); });
test(G, 'Backwards power destroys a chip and says so', () => { let got = null; const d = EXAMPLES.find((e) => e.name === 'Logic gates').build(), ps = d.wires.filter((w) => /^PS1:/.test(w.a)); ps[0].a = 'PS1:1'; ps[1].a = 'PS1:0'; const r = new Runner(PARTS, LIB, { onBreak: (q, why) => { got ||= [q.type, why]; } }); r.update(d); for (let k = 0; k < 100 && !got; k++) r.tick(0.05, 1e9); ok(got && /^hc/.test(got[0]) && /backwards/.test(got[1]), JSON.stringify(got)); });
test(G, 'Every part can be placed on the board, turned four ways, run and saved', () => { for (const p of Object.values(PARTS)) { if (p.type === 'board') continue; let d = M.newBench(), r = null; for (let x = -9; x < 10 && !r?.doc; x++) for (let z = -8; z < 9 && !r?.doc; z++) r = M.addItem(d, PARTS, p.type, x, z); if (p.foot) r = M.addItem(d, PARTS, p.type, 60, 0); ok(r?.doc, `${p.type}: ${r?.error}`); const run = new Runner(PARTS, LIB); for (let k = 0; k < 4; k++) { const q = M.find(r.doc, r.id), [x, , z] = q.legs ? M.where(r.doc, q.legs[0], PARTS) : [q.x, 0, q.z], n = M.moveItem(r.doc, PARTS, r.id, x, z, k); if (!n.doc) continue; run.update(M.readBench(JSON.parse(JSON.stringify(n.doc)), PARTS)); if (run.error) throw run.error; run.tick(0.02, 1e9); } } });
