// 74HC147: decimal to BCD priority encoder. Inputs and outputs are active low.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc147.js';

export default dip({ type: 'hc147', title: '74HC147', about: 'Decimal to BCD encoder', vcc: 15, gnd: 7, names: chip.names, engine: chip });
