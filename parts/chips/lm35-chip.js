// LM35 as a real part with a supply pin: 10 mV per °C once it has 4 V.
import { drawn } from './drawn.js';
import { analogOut } from '../analog-out.js';

const [V, O, G] = [0, 1, 2];
export default drawn({ sign: '°C', title: 'LM35 ', analog: true, vcc: V, gnd: G, names: ['+', 'OUT', 'GND'], engine: analogOut({ type: 'chip-lm35', count: 3, V, G, O, least: 4, quiet: 4e-6, room: [0, 1.5], ohms: 0.1, params: [{ key: 't', label: 'Temperature', unit: '°C', default: 25, min: 0, max: 150, vary: [0, 150] }], target: (p) => ({ plus: p.t * 0.01 }) }) });
