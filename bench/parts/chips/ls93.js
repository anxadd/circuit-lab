// 74LS93: divides by 2 and by 8. Join QA to CLKB to count 0 to 15. Unwired reset pins count as high, so ground them.
import { dip } from './dip.js';
import chip from '../../../parts/chips/ls93.js';

export default dip({ type: 'ls93', title: '74LS93', about: '4-bit ripple counter', vcc: 4, gnd: 9, names: chip.names, engine: chip });
