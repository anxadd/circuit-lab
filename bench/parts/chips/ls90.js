// 74LS90: divides by 2 and by 5. Join QA to CLKB to count 0 to 9. Unwired reset pins count as high, so ground them.
import { dip } from './dip.js';
import chip from '../../../parts/chips/ls90.js';

export default dip({ type: 'ls90', title: '74LS90', about: 'Decade counter, 0 to 9', vcc: 4, gnd: 9, names: chip.names, engine: chip });
