// AD620 instrumentation amplifier. One resistor sets the gain: 49.4k / Rg + 1.
// With no resistor the gain is 1. Bandwidth and offset are left out.
import { drawn } from './drawn.js';
import { analogOut } from '../analog-out.js';

const [R1, N, P, VM, REF, O, VP, R8] = [0, 1, 2, 3, 4, 5, 6, 7];
// The two Rg pins copy the inputs, so the current through Rg carries the signal
const copy = { branches: 2, links: [], stamp(s) { s.branch(0, R1, VM); s.equation(0, [[R1, N, 1]], [[0, -1e-3]], 0); s.branch(1, R8, VM); s.equation(1, [[R8, P, 1]], [[1, -1e-3]], 0); }, currents(s) { const out = new Array(8).fill(0); out[R1] = s.i(0); out[R8] = s.i(1); out[VM] = -s.i(0) - s.i(1); return out; } };
export default drawn({
  sign: 'IN-A', title: 'AD620', analog: true, vcc: VP, gnd: VM, names: ['RG', '− in', '+ in', 'V−', 'REF', 'OUT', 'V+', 'RG 2'],
  engine: { ...analogOut({ type: 'chip-ad620', count: 8, V: VP, G: VM, O, least: 4.6, quiet: 5e-5, room: [1.2, 1.2], ohms: 0.1, extra: copy, target: () => ({ plus: 0, volts: [[P, N, 1], [REF, VM, 1]], amps: [[0, 24700], [1, -24700]] }) }), inputs: [P, N, R1, R8, REF] },
});
