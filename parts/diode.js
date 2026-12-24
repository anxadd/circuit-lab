import { FLAT } from './two-pin.js';
import { junctionPart } from './diode-common.js';

// 1N4148: Nexperia model, assets.nexperia.com/documents/spice-model/1N4148.txt
// 1N4007: Vishay model, vishay.com/docs/89789/1n4007.txt, with the rated 1000 V
// as breakdown.
const MODELS = {
  '1N4148': { is: 4.352e-9, n: 1.906, rs: 0.6458, bv: 110, ibv: 1e-4, amps: 0.2 },
  '1N4007': { is: 1.43733e-8, n: 1.80829, rs: 0.0414712, bv: 1000, ibv: 5e-6, amps: 1 },
};
// 1N5819: the Schottky model that ships with LTspice.
MODELS['1N5819'] = { is: 3.17e-5, n: 1.373, rs: 0.051, bv: 40, ibv: 1e-2, amps: 1 };
const own = (p) => p.model === 'custom';

export default {
  type: 'diode', name: 'Diode', prefix: 'D', group: 'Semiconductors',
  pins: [{ ...FLAT[0], name: 'anode' }, { ...FLAT[1], name: 'cathode' }], box: [-2, -0.6, 2, 0.6],
  params: [
    { key: 'model', label: 'Type', choices: [['1N4148', '1N4148'], ['1N4007', '1N4007'], ['1N5819', '1N5819 Schottky'], ['custom', 'Custom']], default: '1N4148' },
    { key: 'is', label: 'Saturation current', unit: 'A', default: 1e-14, positive: true, when: own },
    { key: 'n', label: 'Ideality factor n', unit: '', default: 1, min: 0.5, max: 100, when: own },
    { key: 'rs', label: 'Series resistance', unit: 'Ω', default: 0, min: 0, when: own },
  ],
  label: (p) => (own(p) ? '' : p.model),
  draw: () => '<path d="M-40 0H-10M10 0H40M10 -11V11"/><path d="M-10 -11L10 0L-10 11Z"/>',
  rating: (p) => (own(p) ? null : { amps: MODELS[p.model].amps, hint: 'A real one would overheat.' }),
  ...junctionPart((p) => (own(p) ? { is: p.is, n: p.n, rs: p.rs } : MODELS[p.model])),
};
