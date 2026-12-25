// Leg orders copied from makers' datasheets, not from the app. Someone will wire
// a real part from these, so a change here needs a datasheet behind it.
import { test, ok } from './kit.js';
import { PARTS } from '../bench/parts/index.js';
import { MOST_FILE, makeBackup } from '../output/backup.js';
const T = 'Pinouts', legs = (type, set = {}) => { const d = PARTS[type]; return d.pins({ ...Object.fromEntries((d.params || []).map((p) => [p.key, p.default])), ...set }).map((p) => p.name.replace(/^pin \d+, /, '')).join(' '); };
const same = (rows) => { for (const [type, set, want] of rows) { const got = legs(type, set); ok(got === want, `${type} ${JSON.stringify(set)}: ${got}, not ${want}`); } };
test(T, 'Transistors, thyristors, regulators and sensors have their legs in the datasheet’s order', () => same([
  ['jfet', { model: '2N5457' }, 'drain source gate'], ['jfet', { model: '2N5460' }, 'source drain gate'], ['jfet', { model: '2N3819' }, 'drain gate source'],
  ['ujt', {}, 'base 1 emitter base 2'], ['triac', {}, 'MT1 MT2 gate'], ['scr', { model: 'C106D' }, 'cathode anode gate'],
  ['transistor', { model: 'BD139' }, 'emitter collector base'], ['transistor', { model: 'BD140' }, 'emitter collector base'], ['mosfet', { model: '2N7000' }, 'source gate drain'],
  ['hall', {}, '+ supply ground output'], ['pressure', {}, 'output ground + supply'], ['bridge', {}, '+ − ~ 1 ~ 2'],
]));
test(T, 'The chips easiest to get wrong have every pin where the datasheet puts it', () => same([
  ['hc7266', {}, '1A 1B 1Y 2Y 2A 2B GND 3A 3B 3Y 4Y 4A 4B VCC'],
  ['hc85', {}, 'B3 A<B in A=B in A>B in A>B A=B A<B GND B0 A0 B1 A1 A2 B2 A3 VCC'],
  ['hc181', {}, 'B0 A0 S3 S2 S1 S0 CN M F0 F1 F2 GND F3 A=B P CN+4 G B3 A3 B2 A2 B1 A1 VCC'],
  ['hc189', {}, 'A0 CS (low) WE (low) D1 O1 D2 O2 GND O3 D3 O4 D4 A3 A2 A1 VCC'],
  ['ls90', {}, 'CLKB R0(1) R0(2) NC VCC R9(1) R9(2) QC QB GND QD QA NC CLKA'], ['ls93', {}, 'CLKB R0(1) R0(2) NC VCC NC NC QC QB GND QD QA NC CLKA'],
  ['adc0804', {}, 'CS (low) RD (low) WR (low) CLK IN INTR VIN+ VIN− AGND VREF/2 GND D7 D6 D5 D4 D3 D2 D1 D0 CLK R VCC'],
  ['dac0808', {}, 'NC GND VEE IOUT D7 D6 D5 D4 D3 D2 D1 D0 VCC VREF+ VREF− COMP'],
]));
test(T, 'The biggest backup a browser can hold is still allowed in', () => ok(MOST_FILE > 5.3e6 * 3 && MOST_FILE < 50e6 && JSON.stringify(makeBackup({ getItem: () => null })).length < MOST_FILE));
test(T, 'The UJT’s leg names reach the right terminals', () => {
  const d = PARTS.ujt, at = Object.fromEntries(d.pins({}).map((p, k) => [p.name, k])), [e] = d.circuit({ id: 'Q', params: {} }, (k) => k, {}); ok(e.nodes.join() === [at.emitter, at['base 2'], at['base 1']].join(), e.nodes.join());
});
