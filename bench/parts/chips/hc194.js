// 74HC194: 4-bit universal shift register: hold, right, left or load.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc194.js';

export default dip({ type: 'hc194', title: '74HC194', about: '4-bit shift register, both ways', vcc: 15, gnd: 7, names: chip.names, engine: chip });
