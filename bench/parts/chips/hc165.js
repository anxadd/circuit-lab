// 74HC165: 8-bit shift register, parallel in.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc165.js';

export default dip({ type: 'hc165', title: '74HC165', about: '8-bit shift register, parallel in', vcc: 15, gnd: 7, names: chip.names, engine: chip });
