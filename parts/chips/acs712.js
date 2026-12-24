// ACS712 (5 A type): passes a current through a tiny strip of copper and gives
// out 2.5 V plus 185 mV for every amp, isolated from the wire it measures.
import { drawn } from './drawn.js';
import { analogOut } from '../analog-out.js';

const [IP, IM, V, O, G] = [0, 1, 2, 3, 4], strip = { branches: 1, links: [{ a: IP, b: IM, kind: 'conducts' }], stamp(s) { s.branch(0, IP, IM); s.equation(0, [[IP, IM, 1]], [[0, -0.0012]], 0); }, currents(s) { return [s.i(0), -s.i(0), 0, 0, 0]; } };
export default drawn({ sign: 'I→V', title: 'ACS712', analog: true, vcc: V, gnd: G, names: ['IP+', 'IP−', 'VCC', 'OUT', 'GND'], engine: { ...analogOut({ type: 'chip-acs712', count: 5, V, G, O, least: 4.4, quiet: 2e-3, extra: strip, target: () => ({ plus: 0, volts: [[V, G, 0.5]], amps: [[0, 0.185]] }) }), inputs: [IP, IM] } });
