// Ready-made circuits. `about` says what to look for.
import { emptyDoc, readDoc } from './document.js';
import { LIBRARY } from '../parts/index.js';

const make = (name, run, parts, wires, traces = null) => {
  const d = emptyDoc();
  return readDoc({ ...d, name, run: { ...d.run, ...run }, traces, wires, parts: parts.map(([id, type, x, y, rot, params]) => ({ id, type, x, y, rot, params })) }, LIBRARY);
};
const sig = (o) => ({ wave: 'sine', amp: 5, freq: 50, phase: 0, offset: 0, ...o });
// Source on the left, one part along the top, one down the right, voltmeter beyond it.
const filter = (name, run, top, right, src) => make(name, run, [
  ['VS1', 'voltage-signal', 0, 0, 0, src], [top[0], top[1], 5, -4, 0, top[2]], [right[0], right[1], 10, 0, 1, right[2]],
  ['VM1', 'voltmeter', 15, 0, 0, {}], ['GND1', 'ground', 5, 4, 0, {}],
], [[[0, -2], [0, -4], [3, -4]], [[7, -4], [10, -4], [10, -2]], [[0, 2], [0, 4], [10, 4], [10, 2]], [[10, -4], [15, -4], [15, -2]], [[10, 4], [15, 4], [15, 2]]], ['VM1:p0']);

const R1k = ['R1', 'resistor', { r: 1000 }], C1u = ['C1', 'capacitor', { c: 1e-6, v0: 0 }];

export const EXAMPLES = [
  { about: '9 V across 1 kΩ and 2 kΩ. VM1 reads 6 V.', build: () => make('Voltage divider', { mode: 'dc' }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 9 }], ['R1', 'resistor', 5, -4, 0, { r: 1000 }], ['R2', 'resistor', 10, 0, 1, { r: 2000 }], ['VM1', 'voltmeter', 15, 0, 0, {}], ['GND1', 'ground', 5, 4, 0, {}],
  ], [[[0, -2], [0, -4], [3, -4]], [[7, -4], [10, -4], [10, -2]], [[0, 2], [0, 4], [10, 4], [10, 2]], [[10, -4], [15, -4], [15, -2]], [[10, 4], [15, 4], [15, 2]]]) },
  { about: 'Two loops sharing R2. Check KCL at the top node and KVL round each loop.', build: () => make('Two-loop KCL and KVL', { mode: 'dc' }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 10 }], ['R1', 'resistor', 5, -4, 0, { r: 2 }], ['R2', 'resistor', 9, 0, 1, { r: 4 }], ['R3', 'resistor', 13, -4, 0, { r: 3 }], ['V2', 'voltage-dc', 18, 0, 0, { v: 5 }], ['GND1', 'ground', 9, 4, 0, {}],
  ], [[[0, -2], [0, -4], [3, -4]], [[7, -4], [9, -4], [9, -2]], [[9, -4], [11, -4]], [[15, -4], [18, -4], [18, -2]], [[0, 2], [0, 4], [9, 4], [9, 2]], [[9, 4], [18, 4], [18, 2]]]) },
  { about: 'Capacitor charging through 1 kΩ. 63% after 1 ms.', build: () => make('RC charging', { mode: 'time', stop: 0.005 }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 10 }], ['R1', 'resistor', 5, -4, 0, { r: 1000 }], ['C1', 'capacitor', 10, 0, 1, { c: 1e-6, v0: 0 }], ['VM1', 'voltmeter', 15, 0, 0, {}], ['GND1', 'ground', 5, 4, 0, {}],
  ], [[[0, -2], [0, -4], [3, -4]], [[7, -4], [10, -4], [10, -2]], [[0, 2], [0, 4], [10, 4], [10, 2]], [[10, -4], [15, -4], [15, -2]], [[10, 4], [15, 4], [15, 2]]], ['VM1:p0']) },
  { about: 'Cutoff at 159.2 Hz, falling 20 dB per decade above it.', build: () => filter('RC low pass', { mode: 'sweep', source: 'VS1', from: 1, to: 100000 }, R1k, C1u, sig({ amp: 1, freq: 159.155 })) },
  { about: 'Same parts swapped. Cutoff at 159.2 Hz, falling below it.', build: () => filter('RC high pass', { mode: 'sweep', source: 'VS1', from: 1, to: 100000 }, C1u, R1k, sig({ amp: 1, freq: 159.155 })) },
  { about: '10 Ω, 10 mH, 1 µF. Resonates at 1592 Hz with Q = 10.', build: () => make('Series RLC resonance', { mode: 'sweep', source: 'VS1', from: 100, to: 20000, perDecade: 100 }, [
    ['VS1', 'voltage-signal', 0, 0, 0, sig({ amp: 10, freq: 1000 })], ['R1', 'resistor', 4, -4, 0, { r: 10 }], ['L1', 'inductor', 10, -4, 0, { l: 0.01, i0: 0 }], ['C1', 'capacitor', 14, 0, 1, { c: 1e-6, v0: 0 }], ['AM1', 'ammeter', 9, 4, 2, {}], ['GND1', 'ground', 3, 4, 0, {}],
  ], [[[0, -2], [0, -4], [2, -4]], [[6, -4], [8, -4]], [[12, -4], [14, -4], [14, -2]], [[14, 2], [14, 4], [11, 4]], [[7, 4], [0, 4], [0, 2]]], ['AM1:p0']) },
];
