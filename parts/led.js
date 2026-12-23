// A diode whose forward voltage depends on colour. Voltages are typical values
// at 10 mA; real LEDs vary by a few tenths of a volt.
import { FLAT } from './two-pin.js';
import { junctionPart } from './diode-common.js';
import { VT } from './junction.js';

const COLOURS = { red: [1.9, '#E0341B'], yellow: [2.0, '#E8A800'], green: [2.1, '#1FA548'], blue: [3.0, '#2E63E6'], white: [3.0, '#E9E4C8'] };
const N = 2, RS = 3;

export default {
  type: 'led', name: 'LED', prefix: 'LED', group: 'Semiconductors',
  pins: [{ ...FLAT[0], name: 'anode' }, { ...FLAT[1], name: 'cathode' }], box: [-2, -1.3, 2, 0.7],
  params: [{ key: 'colour', label: 'Colour', choices: Object.keys(COLOURS).map((c) => [c, c[0].toUpperCase() + c.slice(1)]), default: 'red' }],
  label: (p) => p.colour,
  draw: () => '<path d="M-40 0H-10M10 0H40M10 -11V11M2 -14L9 -23M4 -22L9 -23L9 -18M10 -12L17 -21M12 -20L17 -21L17 -16"/><path d="M-10 -11L10 0L-10 11Z"/>',
  // Shown lit after a DC run. Full brightness at 20 mA.
  glow: (p, r) => ({ colour: COLOURS[p.colour][1], level: Math.min(1, Math.max(0, r.i / 0.02)) ** 0.5 }),
  rating: () => ({ amps: 0.03, hint: 'A real one would burn out. Use a bigger series resistor.' }),
  ...junctionPart((p) => ({ is: 0.01 / (Math.exp((COLOURS[p.colour][0] - 0.01 * RS) / (N * VT)) - 1), n: N, rs: RS })),
};
