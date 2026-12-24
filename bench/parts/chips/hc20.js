// 74HC20: Two 4-input NAND gates.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc20.js';

export default dip({ type: 'hc20', title: '74HC20', about: 'Two 4-input NAND gates', vcc: 13, gnd: 6, names: chip.names, engine: chip });
