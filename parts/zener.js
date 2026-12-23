// Conducts forward like a diode, and backward once the voltage reaches Vz.
// `iz` is the current at which Vz is quoted. nbv = 2 gives about 10 Ω of dynamic
// resistance at 5 mA.
import { FLAT } from './two-pin.js';
import { junctionPart } from './diode-common.js';
import { format } from './units.js';

export default {
  type: 'zener', name: 'Zener diode', prefix: 'DZ', group: 'Semiconductors',
  pins: [{ ...FLAT[0], name: 'anode' }, { ...FLAT[1], name: 'cathode' }], box: [-2, -0.7, 2, 0.7],
  params: [
    { key: 'vz', label: 'Zener voltage', unit: 'V', default: 5.1, min: 1.8, max: 400 },
    { key: 'iz', label: 'Quoted at', unit: 'A', default: 5e-3, positive: true },
  ],
  label: (p) => format(p.vz, 'V'),
  draw: () => '<path d="M-40 0H-10M10 0H40M5 -14L10 -10V10L15 14"/><path d="M-10 -11L10 0L-10 11Z"/>',
  ...junctionPart((p) => ({ is: 1e-14, n: 1, rs: 0, bv: p.vz, ibv: p.iz, nbv: 2 })),
};
