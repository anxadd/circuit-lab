// 74HC139: two 2 to 4 decoders. The chosen output goes low.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc139.js';

export default dip({ type: 'hc139', title: '74HC139', about: 'Two 2 to 4 decoders', vcc: 15, gnd: 7, names: chip.names, engine: chip });
