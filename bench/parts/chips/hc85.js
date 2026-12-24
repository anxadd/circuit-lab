// 74HC85: 4-bit comparator. Tie A=B in high unless another one feeds it.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc85.js';

export default dip({ type: 'hc85', title: '74HC85', about: 'Compares two 4-bit numbers', vcc: 15, gnd: 7, names: chip.names, engine: chip });
