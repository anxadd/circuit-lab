// 74HC161: 4-bit counter. Counts up on the rising edge when both enables are high.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc161.js';

export default dip({
  type: 'hc161', title: '74HC161', about: 'Counts 0 to 15', vcc: 15, gnd: 7,
  names: chip.names,
  engine: chip,
});
