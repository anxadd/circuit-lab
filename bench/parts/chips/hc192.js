// 74HC192: up and down counter with two clocks. Hold the clock you aren’t using high.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc192.js';

export default dip({ type: 'hc192', title: '74HC192', about: 'Counts up and down, 0 to 9', vcc: 15, gnd: 7, names: chip.names, engine: chip });
