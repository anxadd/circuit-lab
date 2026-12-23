// 74HC74: two D flip-flops. Clear and preset work when low, clock on the rising edge.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc74.js';

export default dip({
  type: 'hc74', title: '74HC74', about: 'Two D flip-flops', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
