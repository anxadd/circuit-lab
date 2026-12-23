// 74HC02: four 2-input NOR gates
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc02.js';

export default dip({
  type: 'hc02', title: '74HC02', about: 'Four NOR gates', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
