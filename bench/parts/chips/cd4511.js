// CD4511: drives a common-cathode 7-segment digit from a 4-bit number. Blank above 9.
import { dip } from './dip.js';
import chip from '../../../parts/chips/cd4511.js';

export default dip({
  type: 'cd4511', title: 'CD4511', about: 'Number to 7-segment', vcc: 15, gnd: 7, max: 18,
  names: chip.names,
  engine: chip,
});
