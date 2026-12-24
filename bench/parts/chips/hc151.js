// 74HC151: 8 to 1 multiplexer.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc151.js';

export default dip({ type: 'hc151', title: '74HC151', about: '8 to 1 multiplexer', vcc: 15, gnd: 7, names: chip.names, engine: chip });
