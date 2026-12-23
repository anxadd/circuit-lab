// 74HC08: four 2-input AND gates
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc08.js';

export default dip({
  type: 'hc08', title: '74HC08', about: 'Four AND gates', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
