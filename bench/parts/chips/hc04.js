// 74HC04: six inverters
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc04.js';

export default dip({
  type: 'hc04', title: '74HC04', about: 'Six NOT gates', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
