// 74HC153: two 4-to-1 multiplexers sharing select lines A and B
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc153.js';

export default dip({
  type: 'hc153', title: '74HC153', about: 'Two 4 to 1 multiplexers', vcc: 15, gnd: 7,
  names: chip.names,
  engine: chip,
});
