// 74HC00: four 2-input NAND gates
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc00.js';

export default dip({
  type: 'hc00', title: '74HC00', about: 'Four NAND gates', vcc: 13, gnd: 6,
  names: chip.names,
  engine: chip,
});
