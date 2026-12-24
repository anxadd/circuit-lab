// 74HC595: serial in, 8 latched outputs. QH* feeds the next chip.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc595.js';

export default dip({ type: 'hc595', title: '74HC595', about: '8 outputs from one data line', vcc: 15, gnd: 7, names: chip.names, engine: chip });
