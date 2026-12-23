// 74HC86: four 2-input XOR gates
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc86.js';

export default dip({
  type: 'hc86', title: '74HC86', about: 'Four XOR gates', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
