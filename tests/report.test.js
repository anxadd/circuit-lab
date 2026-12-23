// The lab report against the KCL and KVL reports made earlier in Proteus. Every
// reading below is copied from those two documents.
import { readings, parseSupply, formatColumn, resistorLine, heading, splitHeading, meters } from '../output/report.js';
import { makeReport, columnWidths } from '../output/docx.js';
import { zip } from '../output/zip.js';
import { EXAMPLES } from '../editor/examples.js';
import { toNetlist, readDoc, rename } from '../editor/document.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { test, ok, refuses } from './kit.js';

const KCL = `10|10.8|9.21|1.55|1.55|10.8
12|12.9|11.0|1.86|1.86|12.9
14|15.1|12.9|2.17|2.17|15.1
16|17.2|14.7|2.48|2.48|17.2
18|19.4|16.6|2.79|2.79|19.4
20|21.5|18.4|3.10|3.10|21.5
22|23.7|20.3|3.41|3.41|23.7`.split('\n').map((r, k) => { const [v, ...x] = r.split('|'); return [String(k + 1), `${v} V`, ...x.map((y) => `${y} mA`)]; });
const KVL = `6|2.84|0.60|0.27|0.33|2.56|1.31
8|3.79|0.80|0.36|0.44|3.41|1.74
10|4.74|0.99|0.45|0.54|4.27|2.18
12|5.69|1.19|0.54|0.65|5.12|2.62
14|6.64|1.39|0.63|0.76|5.97|3.05
16|7.58|1.59|0.72|0.87|6.83|3.49
18|8.53|1.79|0.81|0.98|7.68|3.92`.split('\n').map((r, k) => { const x = r.split('|'); return [String(k + 1), `${x[0]} V`, ...x.slice(1, 6).map((y) => `${y} V`), `${x[6]} mA`]; });
const lab = (name) => { const d = EXAMPLES.map((e) => e.build()).find((x) => x.name === name); return { d, t: readings(toNetlist(d, LIB).netlist, LIB, { ...d.report, values: parseSupply(d.report.supply).values }) }; };
const diff = (got, want) => got.flatMap((r, i) => r.flatMap((c, j) => (c === want[i][j] ? [] : [`row ${i + 1} column ${j + 1}: ${c}, document ${want[i][j]}`])));

test('Lab report', 'KCL: all 49 cells match the original document', () => { const { d, t } = lab('KCL lab'), x = diff(t.rows, KCL); ok(!x.length && t.rows.length === 7, x.join('; ')); ok(resistorLine(d) === 'R1 = 323.3 Ω, R2 = 329 Ω, R3 = 980 Ω, R4 = 976 Ω, R5 = 325 Ω', resistorLine(d)); ok(t.heads.join() === 'Obs.,Vs,I1,I2,I3,I4,I5', t.heads.join()); });
test('Lab report', 'KVL: all 56 cells match the original document', () => { const { d, t } = lab('KVL lab'), x = diff(t.rows, KVL); ok(!x.length && t.rows.length === 7, x.join('; ')); ok(resistorLine(d) === 'R1 = 2174 Ω, R2 = 975 Ω, R3 = 387 Ω, R4 = 469 Ω, R5 = 1957 Ω', resistorLine(d)); ok(t.heads.at(-1) === 'Total current', t.heads.join()); });
test('Lab report', 'Units and rounding', () => {
  const f = (v, u) => formatColumn(v, u).join(' | '), same = (a, b) => ok(a === b, `${a} instead of ${b}`);
  same(f([2.8449, 0.6, -0.27], 'V'), '2.84 V | 0.60 V | −0.27 V'); same(f([0.00131, 0.0108, 0.0999999], 'A'), '1.31 mA | 10.8 mA | 100 mA');
  same(f([1.5, 0.25], 'A'), '1.50 A | 0.250 A'); same(f([4.2e-5], 'A'), '42.0 µA'); same(f([0.0025, 0.004], 'V'), '2.50 mV | 4.00 mV'); same(f([0, 0], 'A'), '0.00 mA | 0.00 mA'); same(f([5, 0.0021], 'V'), '5.00 V | 0.00210 V'); same(f([0.0123456, 0.999e-2], 'A'), '12.3 mA | 9.99 mA');
});
test('Lab report', 'Supply voltages can be typed any sensible way', () => { const v = (s) => JSON.stringify(parseSupply(s).values); ok(v('6, 8,10') === '[6,8,10]' && v('6 8 10') === '[6,8,10]' && v('6V, 8 V; 10v\n500m') === '[6,8,10,0.5]' && v('-5, 2.5') === '[-5,2.5]', `${v('6V, 8 V; 10v\n500m')}`); ok(/isn't a voltage/.test(parseSupply('6, abc').error) && parseSupply('').error, 'accepted nonsense'); });
test('Lab report', 'Headings: V1 gets a subscript, words do not', () => { const s = (t) => splitHeading(t).join('_'); ok(s('V1') === 'V_1' && s('Vs') === 'V_s' && s('I12') === 'I_12' && s('Total current') === 'Total current_' && s('Obs.') === 'Obs._', 'wrong split'); const { d } = lab('KVL lab'); ok(meters(d, LIB).map(heading).join() === 'V1,V2,V3,V4,V5,I1', meters(d, LIB).map(heading).join()); });
test('Lab report', 'A circuit that can’t be solved gives a reason, never a blank table', () => {
  const { d } = lab('KCL lab'), n = toNetlist(d, LIB).netlist, go = (parts, extra) => () => readings({ parts }, LIB, { ...d.report, values: [5], ...extra });
  refuses(go(n.parts.filter((p) => p.type !== 'ground')), 'no-ground'); refuses(go(n.parts, { cols: [] }), 'no-meter'); refuses(go(n.parts, { source: 'R1' }), 'no-source');
});
test('Lab report', 'Settings survive saving, opening and renaming a meter', () => { const { d } = lab('KVL lab'), b = readDoc(JSON.parse(JSON.stringify(rename(d, 'VM1', 'Vtop'))), LIB); ok(b.report.cols[0].key === 'Vtop:p0' && b.report.no === '4', JSON.stringify(b.report)); });
test('Lab report', 'The file has the headings in the right order and escapes odd text', () => {
  const file = makeReport({ no: '3', name: 'A < B & "C"\u0001', caption: 'x', resistors: 'R1 = 5 Ω', heads: ['Obs.', 'Vs', 'I1'], rows: [['1', '5 V', '1.00 mA']] }, { data: new Uint8Array([1]), w: 100, h: 50 }, { regular: new Uint8Array(1), bold: new Uint8Array(1) });
  const all = new TextDecoder().decode(file), x = all.slice(all.indexOf('<w:body>'), all.indexOf('</w:body>')), at = ['Experiment no:', 'Experiment name', 'Circuit diagram:', '<w:drawing>', 'Figure 1:', 'Circuit for x</w:t>', 'Data Table:', 'R1 = 5 Ω', 'Obs.', '1.00 mA'].map((s) => (s === 'Circuit for x</w:t>' ? x.indexOf(s) : x.indexOf(s)));
  ok(at.every((p, k) => p > 0 && (!k || p > at[k - 1])), at.join()); ok(x.includes('A &lt; B &amp; &quot;C&quot;<'), 'not escaped');
  ok(columnWidths(['Obs.', 'Vs', ...Array(14).fill('I1')]).reduce((a, b) => a + b, 0) <= 9360, 'table too wide'); ok(zip([['a', 'b']])[0] === 0x50, 'zip');
});
