// 74HC574: Eight D flip-flops, one clock.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc574.js';

export default dip({ type: 'hc574', title: '74HC574', about: 'Eight D flip-flops, one clock', vcc: 19, gnd: 9, names: chip.names, engine: chip });
