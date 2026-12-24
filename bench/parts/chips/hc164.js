// 74HC164: 8-bit shift register, serial in.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc164.js';

export default dip({ type: 'hc164', title: '74HC164', about: '8-bit shift register, serial in', vcc: 13, gnd: 6, names: chip.names, engine: chip });
