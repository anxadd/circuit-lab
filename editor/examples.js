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
  { about: 'A smoothed DC supply: 50 Hz in, 1N4007, 47 µF. Watch the ripple.', build: () => make('Half-wave rectifier', { mode: 'time', stop: 0.1 }, [
    ['VS1', 'voltage-signal', 0, 0, 0, sig({ amp: 12 })], ['D1', 'diode', 4, -4, 0, { model: '1N4007' }], ['C1', 'capacitor', 8, 0, 1, { c: 4.7e-5, v0: 0 }], ['R1', 'resistor', 12, 0, 1, { r: 1000 }], ['SC1', 'scope', 18, -3, 0, {}], ['GND1', 'ground', 4, 4, 0, {}],
  ], [[[0, -2], [0, -4], [2, -4]], [[6, -4], [8, -4], [8, -2]], [[8, -4], [12, -4], [12, -2]], [[12, -4], [16, -4]], [[0, -4], [0, -7], [14, -7], [14, -2], [16, -2]], [[0, 2], [0, 4], [8, 4], [8, 2]], [[8, 4], [12, 4], [12, 2]]], ['SC1:p0', 'SC1:p1']) },
  { about: 'Red LED on 5 V with 330 Ω. It lights up when you run it.', build: () => make('LED and resistor', { mode: 'dc' }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 5 }], ['R1', 'resistor', 4, -4, 0, { r: 330 }], ['LED1', 'led', 9, 0, 1, { colour: 'red' }], ['GND1', 'ground', 4, 4, 0, {}],
  ], [[[0, -2], [0, -4], [2, -4]], [[6, -4], [9, -4], [9, -2]], [[0, 2], [0, 4], [9, 4], [9, 2]]]) },
  { about: '5.1 V Zener. Vary changes the supply; the output flattens once the Zener conducts.', build: () => make('Zener regulator', { mode: 'vary', vary: { part: 'V1', param: 'v', from: 0, to: 15, count: 151 } }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 12 }], ['R1', 'resistor', 4, -4, 0, { r: 330 }], ['DZ1', 'zener', 8, 0, 3, { vz: 5.1, iz: 0.005 }], ['R2', 'resistor', 12, 0, 1, { r: 1000 }], ['VM1', 'voltmeter', 16, 0, 0, {}], ['GND1', 'ground', 4, 4, 0, {}],
  ], [[[0, -2], [0, -4], [2, -4]], [[6, -4], [8, -4], [8, -2]], [[8, -4], [12, -4], [12, -2]], [[12, -4], [16, -4], [16, -2]], [[0, 2], [0, 4], [8, 4], [8, 2]], [[8, 4], [12, 4], [12, 2]], [[12, 4], [16, 4], [16, 2]]], ['VM1:p0']) },
  { about: 'Divider bias, β = 100. The emitter is bypassed, so the gain is high.', build: () => make('Common-emitter amplifier', { mode: 'sweep', source: 'VS1', from: 1, to: 100000 }, [
    ['VS1', 'voltage-signal', -6, 5, 0, sig({ amp: 0.005, freq: 1000 })], ['C1', 'capacitor', -3, 0, 0, { c: 1e-5, v0: 0 }], ['R1', 'resistor', 1, -4, 1, { r: 47000 }], ['R2', 'resistor', 1, 5, 1, { r: 10000 }], ['Q1', 'bjt-npn', 5, 0, 0, { bf: 100, va: 0, is: 1e-14, br: 1 }], ['R3', 'resistor', 6, -5, 1, { r: 2200 }], ['R4', 'resistor', 6, 5, 1, { r: 470 }], ['C2', 'capacitor', 10, 5, 1, { c: 1e-4, v0: 0 }], ['V1', 'voltage-dc', 18, 0, 0, { v: 12 }], ['VM1', 'voltmeter', 14, 1, 0, {}], ['GND1', 'ground', 6, 9, 0, {}],
  ], [[[-6, 3], [-6, 0], [-5, 0]], [[-1, 0], [1, 0], [1, -2]], [[1, 0], [3, 0]], [[1, 0], [1, 3]], [[6, -3], [6, -2]], [[6, 2], [6, 3]], [[6, 3], [10, 3]], [[1, -6], [1, -8], [6, -8], [6, -7]], [[6, -8], [18, -8], [18, -2]], [[6, -3], [14, -3], [14, -1]], [[-6, 7], [-6, 9], [1, 9], [1, 7]], [[1, 9], [6, 9], [6, 7]], [[6, 9], [10, 9], [10, 7]], [[10, 9], [14, 9], [14, 3]], [[14, 9], [18, 9], [18, 2]]], ['VM1:p0']) },
  { about: 'Gain of −10 from two resistors. Raise the input past 1.3 V and it clips.', build: () => make('Inverting op-amp', { mode: 'time', stop: 0.04 }, [
    ['VS1', 'voltage-signal', 0, 1, 0, sig({ amp: 1 })], ['R1', 'resistor', 4, -2, 0, { r: 1000 }], ['OA1', 'opamp', 11, -1, 0, { high: 13, low: -13, a: 1e5, gbw: 1e6 }], ['R2', 'resistor', 11, -6, 0, { r: 10000 }], ['SC1', 'scope', 20, -2, 0, {}], ['GND1', 'ground', 4, 5, 0, {}],
  ], [[[0, -1], [0, -2], [2, -2]], [[6, -2], [8, -2], [9, -2]], [[8, -2], [8, -6], [9, -6]], [[13, -6], [15, -6], [15, -1], [14, -1]], [[9, 0], [8, 0], [8, 5], [4, 5]], [[0, 3], [0, 5], [4, 5]], [[15, -1], [18, -1]], [[0, -2], [0, -9], [17, -9], [17, -3], [18, -3]]], ['SC1:p0', 'SC1:p1']) },
  { about: 'A MOSFET turning an LED on and off. Vary the gate voltage to see where it switches.', build: () => make('MOSFET switch', { mode: 'vary', vary: { part: 'V1', param: 'v', from: 0, to: 5, count: 101 } }, [
    ['V1', 'voltage-dc', 0, 4, 0, { v: 5 }], ['M1', 'nmos', 6, 2, 0, { vth: 2, k: 0.1, lambda: 0 }], ['LED1', 'led', 7, -3, 1, { colour: 'green' }], ['R1', 'resistor', 11, -6, 0, { r: 470 }], ['V2', 'voltage-dc', 15, 1, 0, { v: 9 }], ['GND1', 'ground', 7, 8, 0, {}],
  ], [[[0, 2], [4, 2]], [[7, -1], [7, 0]], [[7, -5], [7, -6], [9, -6]], [[13, -6], [15, -6], [15, -1]], [[7, 4], [7, 8]], [[0, 6], [0, 8], [7, 8]], [[7, 8], [15, 8], [15, 3]]], ['LED1:i']) },
];
