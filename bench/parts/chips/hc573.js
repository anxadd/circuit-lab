// 74HC573: eight transparent latches. Outputs follow while LE is high.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc573.js';

export default dip({ type: 'hc573', title: '74HC573', about: 'Eight D latches, one enable', vcc: 19, gnd: 9, names: chip.names, engine: chip });
