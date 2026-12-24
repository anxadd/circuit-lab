// Linear Hall sensor (A1302): half the supply, plus 1.3 mV per gauss at 5 V.
import { drawn } from './drawn.js';
import { analogOut } from '../analog-out.js';

const [V, G, O] = [0, 1, 2];
export default drawn({ sign: 'HALL', title: 'A1302', analog: true, vcc: V, gnd: G, names: ['VCC', 'GND', 'OUT'], engine: analogOut({ type: 'chip-hall', count: 3, V, G, O, least: 4.4, quiet: 2.2e-3, room: [0.2, 0.2], params: [{ key: 'b', label: 'Magnetic field', unit: 'G', default: 0, min: -3000, max: 3000, vary: [-1500, 1500] }], target: (p) => ({ plus: 0, volts: [[V, G, 0.5 + 2.6e-4 * p.b]] }) }) });
