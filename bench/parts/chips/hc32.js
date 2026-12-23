// 74HC32: four 2-input OR gates
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc32.js';

export default dip({
  type: 'hc32', title: '74HC32', about: 'Four OR gates', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
