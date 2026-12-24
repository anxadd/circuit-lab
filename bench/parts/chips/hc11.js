// 74HC11: Three 3-input AND gates.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc11.js';

export default dip({ type: 'hc11', title: '74HC11', about: 'Three 3-input AND gates', vcc: 13, gnd: 6, names: chip.names, engine: chip });
