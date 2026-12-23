// Ready-made circuits. `about` says what to look for.
import { emptyDoc, readDoc, addWire } from './document.js';
import { pinsOf, pinDefs } from './geometry.js';
import { LIBRARY } from '../parts/index.js';

const make = (name, run, parts, wires, traces = null, kind = 'circuit', report = null) => {
  const d = emptyDoc(kind);
  return readDoc({ ...d, name, run: { ...d.run, ...run }, traces, wires, report, parts: parts.map(([id, type, x, y, rot, params]) => ({ id, type, x, y, rot, params })) }, LIBRARY);
};
// Logic examples are wired by the router: [from id, pin, to id, pin]
const logic = (name, run, parts, links) => {
  let d = make(name, run, parts, [], null, 'logic');
  const at = (id, pin) => { const p = d.parts.find((q) => q.id === id), def = LIBRARY[p.type]; return pinsOf(p, def)[pinDefs(def, p.params).findIndex((q) => q.name === pin)]; };
  for (const [a, pa, b, pb] of links) { const next = addWire(d, LIBRARY, at(a, pa), at(b, pb)); if (!next) throw new Error(`${name}: no route from ${a} ${pa} to ${b} ${pb}`); d = next; }
  return d;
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
  { about: 'Adds two bits. Run it for the truth table.', build: () => logic('Half adder', { mode: 'truth' }, [
    ['A', 'logic-switch', 0, 0, 0, {}], ['B', 'logic-switch', 0, 4, 0, {}], ['XOR1', 'xor', 9, 1, 0, { inputs: 2 }], ['AND1', 'and', 9, 6, 0, { inputs: 2 }], ['SUM', 'logic-lamp', 15, 1, 0, {}], ['CARRY', 'logic-lamp', 15, 6, 0, {}],
  ], [['A', 'out', 'XOR1', 'A'], ['B', 'out', 'XOR1', 'B'], ['A', 'out', 'AND1', 'A'], ['B', 'out', 'AND1', 'B'], ['XOR1', 'Y', 'SUM', 'in'], ['AND1', 'Y', 'CARRY', 'in']]) },
  { about: 'Two cross-wired NOR gates that remember. Outputs show ? until you set or reset it.', build: () => logic('NOR latch', {}, [
    ['R', 'logic-switch', 0, 0, 0, {}], ['S', 'logic-switch', 0, 7, 0, {}], ['NOR1', 'nor', 8, 1, 0, { inputs: 2 }], ['NOR2', 'nor', 8, 6, 0, { inputs: 2 }], ['Q', 'logic-lamp', 16, 1, 0, {}], ['NQ', 'logic-lamp', 16, 6, 0, {}],
  ], [['R', 'out', 'NOR1', 'A'], ['S', 'out', 'NOR2', 'B'], ['NOR1', 'Y', 'Q', 'in'], ['NOR2', 'Y', 'NQ', 'in'], ['NOR1', 'Y', 'NOR2', 'A'], ['NOR2', 'Y', 'NOR1', 'B']]) },
  { about: 'Counts 0 to 9 on a display, one per second. Press Play.', build: () => logic('Decade counter with display', {}, [
    ['CLK1', 'logic-clock', 0, 0, 0, { freq: 1 }], ['CNT1', 'counter', 7, 1, 0, { mod: 10, dir: 'up', edge: 'rise' }], ['DEC1', 'seg-decoder', 16, 2, 0, { mode: 'bcd' }], ['DIS1', 'seven-segment', 24, 2, 0, {}],
  ], [['CLK1', 'out', 'CNT1', 'CLK'], ['CNT1', 'Q0', 'DEC1', 'A'], ['CNT1', 'Q1', 'DEC1', 'B'], ['CNT1', 'Q2', 'DEC1', 'C'], ['CNT1', 'Q3', 'DEC1', 'D'], ...'abcdefg'.split('').map((x) => ['DEC1', x, 'DIS1', x])]) },
  { about: 'Three JK flip-flops, each clocked by the one before. Counts 0 to 7.', build: () => logic('Ripple counter', {}, [
    ['CLK1', 'logic-clock', 0, 0, 0, { freq: 2 }], ['K1', 'logic-constant', 1, 8, 0, { value: '1' }], ...[0, 1, 2].map((k) => [`JK${k}`, 'jk-ff', 8 + 9 * k, 0, 0, { edge: 'fall', q0: '0' }]), ...[0, 1, 2].map((k) => [`Q${k}`, 'logic-lamp', 13 + 9 * k, -8, 3, {}]),
  ], [['CLK1', 'out', 'JK0', 'CLK'], ...[0, 1, 2].flatMap((k) => [['K1', 'out', `JK${k}`, 'K'], [`JK${k}`, 'K', `JK${k}`, 'J'], [`JK${k}`, 'Q', `Q${k}`, 'in']]), ['JK0', 'Q', 'JK1', 'CLK'], ['JK1', 'Q', 'JK2', 'CLK']]) },
  { about: 'Two select switches pick which input reaches the lamp.', build: () => logic('4-to-1 multiplexer', {}, [
    ...[0, 1, 2, 3].map((k) => [`I${k}`, 'logic-switch', 0, 3 * k - 4, 0, { on: k === 1 ? '1' : '0' }]), ['MUX1', 'mux', 9, 1, 0, { size: 4 }], ['S1', 'logic-switch', 3, 11, 0, {}], ['S0', 'logic-switch', 14, 11, 2, {}], ['Y', 'logic-lamp', 16, 1, 0, {}],
  ], [...[0, 1, 2, 3].map((k) => [`I${k}`, 'out', 'MUX1', `I${k}`]), ['S1', 'out', 'MUX1', 'S1'], ['S0', 'out', 'MUX1', 'S0'], ['MUX1', 'Y', 'Y', 'in']]) },
  { about: 'A 12 V motor starting up. The current surge falls as the speed rises.', build: () => make('DC motor start-up', { mode: 'time', stop: 0.1 }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 12 }], ['AM1', 'ammeter', 4, -4, 0, {}], ['MOT1', 'dc-motor', 9, 0, 1, { load: 0.05, k: 0.05, r: 2, l: 0.002, j: 2e-5, b: 1e-5 }], ['GND1', 'ground', 4, 4, 0, {}],
  ], [[[0, -2], [0, -4], [2, -4]], [[6, -4], [9, -4], [9, -2]], [[0, 2], [0, 4], [9, 4], [9, 2]]], ['AM1:p0', 'MOT1:p2']) },
  { about: 'Speed control: a MOSFET switches the motor 1,000 times a second, with a flyback diode.', build: () => make('Motor speed control', { mode: 'time', stop: 0.05 }, [
    ['VS1', 'voltage-signal', 0, 4, 0, sig({ wave: 'square', amp: 5, offset: 5, freq: 1000, duty: 40 })], ['M1', 'nmos', 6, 2, 0, { vth: 2, k: 0.5, lambda: 0 }], ['MOT1', 'dc-motor', 7, -4, 1, { load: 0, k: 0.05, r: 2, l: 0.002, j: 2e-5, b: 1e-5 }], ['D1', 'diode', 11, -4, 3, { model: '1N4007' }], ['V1', 'voltage-dc', 16, 0, 0, { v: 12 }], ['GND1', 'ground', 7, 8, 0, {}],
  ], [[[0, 2], [4, 2]], [[7, -2], [7, 0]], [[7, -1], [11, -1], [11, -2]], [[7, -6], [7, -8], [11, -8], [11, -6]], [[11, -8], [16, -8], [16, -2]], [[7, 4], [7, 8]], [[0, 6], [0, 8], [7, 8]], [[7, 8], [16, 8], [16, 2]]], ['MOT1:p2', 'MOT1:p1']) },
  { about: 'An LM35 read through a gain-of-10 op-amp: 100 mV per °C, until the op-amp runs out of room.', build: () => make('LM35 thermometer', { mode: 'vary', vary: { part: 'LM1', param: 't', from: 2, to: 150, count: 149 } }, [
    ['V1', 'voltage-dc', -6, 0, 0, { v: 5 }], ['LM1', 'lm35', 0, 0, 0, { t: 25 }], ['OA1', 'opamp', 8, -1, 0, { high: 13, low: -13, a: 1e5, gbw: 1e6 }], ['R1', 'resistor', 12, 3, 1, { r: 9000 }], ['R2', 'resistor', 5, 5, 1, { r: 1000 }], ['VM1', 'voltmeter', 17, 3, 0, {}], ['GND1', 'ground', 0, 8, 0, {}],
  ], [[[-6, -2], [-6, -4], [0, -4], [0, -2]], [[3, 0], [6, 0]], [[11, -1], [12, -1], [12, 1]], [[12, -1], [17, -1], [17, 1]], [[12, 5], [12, 6], [9, 6], [9, 2], [5, 2], [5, 3]], [[5, 2], [5, -2], [6, -2]], [[-6, 2], [-6, 8], [0, 8]], [[0, 2], [0, 8]], [[0, 8], [5, 8], [5, 7]], [[5, 8], [17, 8], [17, 5]]], ['VM1:p0']) },
  { about: 'Four 350 Ω arms, one of them a strain gauge. The output is a few millivolts.', build: () => make('Strain gauge bridge', { mode: 'vary', vary: { part: 'SG1', param: 'strain', from: -2000, to: 2000, count: 81 } }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 5 }], ['SG1', 'strain-gauge', 6, -3, 1, { strain: 1000, r0: 350, gf: 2 }], ['R1', 'resistor', 6, 3, 1, { r: 350 }], ['R2', 'resistor', 16, -3, 1, { r: 350 }], ['R3', 'resistor', 16, 3, 1, { r: 350 }], ['VM1', 'voltmeter', 11, 0, 1, {}], ['GND1', 'ground', 6, 7, 0, {}],
  ], [[[0, -2], [0, -7], [6, -7], [6, -5]], [[6, -7], [16, -7], [16, -5]], [[6, -1], [6, 0], [6, 1]], [[16, -1], [16, 0], [16, 1]], [[6, 0], [9, 0]], [[13, 0], [16, 0]], [[0, 2], [0, 7], [6, 7], [6, 5]], [[6, 7], [16, 7], [16, 5]]], ['VM1:p0']) },
  { mine: true, about: 'Your KCL lab circuit with five ammeters. The lab report is already filled in.', build: () => make('KCL lab', { mode: 'dc' }, [
    ['V1', 'voltage-dc', 0, 0, 0, { v: 22 }], ['R1', 'resistor', 4, -5, 0, { r: 323.3 }], ['AM1', 'ammeter', 9, -5, 0, {}], ['AM2', 'ammeter', 14, -2, 1, {}], ['R2', 'resistor', 14, 3, 1, { r: 329 }], ['AM3', 'ammeter', 18, -5, 0, {}], ['R3', 'resistor', 23, -5, 0, { r: 980 }], ['AM4', 'ammeter', 28, -2, 1, {}], ['R4', 'resistor', 28, 3, 1, { r: 976 }], ['R5', 'resistor', 4, 6, 0, { r: 325 }], ['AM5', 'ammeter', 9, 6, 2, {}], ['GND1', 'ground', 0, 6, 0, {}],
  ], [[[0, -2], [0, -5], [2, -5]], [[6, -5], [7, -5]], [[11, -5], [16, -5]], [[14, -5], [14, -4]], [[14, 0], [14, 1]], [[14, 5], [14, 6]], [[20, -5], [21, -5]], [[25, -5], [28, -5], [28, -4]], [[28, 0], [28, 1]], [[28, 5], [28, 6], [11, 6]], [[6, 6], [7, 6]], [[0, 2], [0, 6], [2, 6]]], null, 'circuit',
  { no: '3', name: 'Verification of Kirchhoff’s Current Law', caption: 'verification of Kirchhoff’s Current Law', supply: '10, 12, 14, 16, 18, 20, 22', source: 'V1', cols: [1, 2, 3, 4, 5].map((k) => ({ key: `AM${k}:p0`, head: `I${k}` })) }) },
  { mine: true, about: 'Your KVL lab circuit with a voltmeter on every resistor. The lab report is already filled in.', build: () => make('KVL lab', { mode: 'dc' }, [
    ['V1', 'voltage-dc', 0, 8, 0, { v: 6 }], ['AM1', 'ammeter', 0, 3, 3, {}], ['R1', 'resistor', 7, 0, 0, { r: 2174 }], ['VM1', 'voltmeter', 7, -4, 3, {}], ['R2', 'resistor', 13, 6, 1, { r: 975 }], ['VM2', 'voltmeter', 18, 6, 0, {}], ['R3', 'resistor', 25, 0, 0, { r: 387 }], ['VM3', 'voltmeter', 25, -4, 3, {}], ['R4', 'resistor', 31, 6, 1, { r: 469 }], ['VM4', 'voltmeter', 36, 6, 0, {}], ['R5', 'resistor', 7, 12, 0, { r: 1957 }], ['VM5', 'voltmeter', 7, 16, 1, {}], ['GND1', 'ground', 0, 12, 0, {}],
  ], [[[0, 5], [0, 6]], [[0, 1], [0, 0], [5, 0]], [[5, 0], [5, -4]], [[9, 0], [9, -4]], [[9, 0], [13, 0]], [[13, 0], [13, 4]], [[13, 4], [18, 4]], [[13, 8], [18, 8]], [[13, 8], [13, 12]], [[13, 0], [23, 0]], [[23, 0], [23, -4]], [[27, 0], [27, -4]], [[27, 0], [31, 0], [31, 4]], [[31, 4], [36, 4]], [[31, 8], [36, 8]], [[31, 8], [31, 12], [13, 12]], [[13, 12], [9, 12]], [[9, 12], [9, 16]], [[5, 12], [5, 16]], [[5, 12], [0, 12]], [[0, 12], [0, 10]]], null, 'circuit',
  { no: '4', name: 'Verification of Kirchhoff’s Voltage Law', caption: 'Verification of Kirchhoff’s Voltage Law', supply: '6, 8, 10, 12, 14, 16, 18', source: 'V1', cols: [...[1, 2, 3, 4, 5].map((k) => ({ key: `VM${k}:p0`, head: `V${k}` })), { key: 'AM1:p0', head: 'Total current' }] }) },
];
