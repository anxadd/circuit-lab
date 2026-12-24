// 74HC193: up and down counter with two clocks. Hold the clock you aren’t using high.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc193.js';

export default dip({ type: 'hc193', title: '74HC193', about: 'Counts up and down, 0 to 15', vcc: 15, gnd: 7, names: chip.names, engine: chip });
