// 74HC112: two JK flip-flops. Clock on the falling edge.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc112.js';

export default dip({
  type: 'hc112', title: '74HC112', about: 'Two JK flip-flops', vcc: 15, gnd: 7,
  names: chip.names,
  engine: chip,
});
