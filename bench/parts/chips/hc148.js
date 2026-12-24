// 74HC148: 8 to 3 priority encoder. Inputs and outputs are active low.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc148.js';

export default dip({ type: 'hc148', title: '74HC148', about: '8 to 3 priority encoder', vcc: 15, gnd: 7, names: chip.names, engine: chip });
