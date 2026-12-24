// 74HC7266: four XNOR gates, with the pinout of the 74LS266.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc7266.js';

export default dip({ type: 'hc7266', title: '74HC7266', about: 'Four XNOR gates', vcc: 13, gnd: 6, names: chip.names, engine: chip });
