// 74HC157: four 2 to 1 multiplexers with one select line.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc157.js';

export default dip({ type: 'hc157', title: '74HC157', about: 'Four 2 to 1 multiplexers', vcc: 15, gnd: 7, names: chip.names, engine: chip });
