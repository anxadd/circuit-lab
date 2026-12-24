// 74HC27: Three 3-input NOR gates.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc27.js';

export default dip({ type: 'hc27', title: '74HC27', about: 'Three 3-input NOR gates', vcc: 13, gnd: 6, names: chip.names, engine: chip });
