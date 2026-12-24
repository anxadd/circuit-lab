// 74HC76: two JK flip-flops that act on the falling edge.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc76.js';

export default dip({ type: 'hc76', title: '74HC76', about: 'Two JK flip-flops, preset and clear', vcc: 4, gnd: 12, names: chip.names, engine: chip });
