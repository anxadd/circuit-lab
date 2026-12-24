// DAC0808: 8-bit number in, current out; needs a − supply
import { dip } from './dip.js';
import chip from '../../../parts/chips/dac0808.js';

export default dip({ type: 'dac0808', title: 'DAC0808', about: '8-bit number in, current out; needs a − supply', vcc: 12, gnd: 1, max: 18, names: chip.names, engine: chip });
