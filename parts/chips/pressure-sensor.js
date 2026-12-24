// MPX5100 pressure sensor: Vout = Vs (0.009 P + 0.04), with P in kPa.
import { drawn } from './drawn.js';
import { analogOut } from '../analog-out.js';

const [O, G, V] = [0, 1, 2];
export default drawn({ sign: 'kPa', title: 'MPX5100', analog: true, vcc: V, gnd: G, names: ['OUT', 'GND', 'VS'], engine: analogOut({ type: 'chip-pressure', count: 3, V, G, O, least: 4.5, quiet: 1.4e-3, params: [{ key: 'kpa', label: 'Pressure', unit: 'kPa', default: 50, min: 0, max: 100, vary: [0, 100] }], target: (p) => ({ plus: 0, volts: [[V, G, 0.009 * p.kpa + 0.04]] }) }) });
