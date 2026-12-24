// 74HC10: Three 3-input NAND gates.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc10.js';

export default dip({ type: 'hc10', title: '74HC10', about: 'Three 3-input NAND gates', vcc: 13, gnd: 6, names: chip.names, engine: chip });
