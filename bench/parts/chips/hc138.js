// 74HC138: 3-to-8 decoder. The chosen output goes low.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc138.js';

export default dip({
  type: 'hc138', title: '74HC138', about: '3 to 8 decoder', vcc: 15, gnd: 7,
  names: chip.names,
  engine: chip,
});
