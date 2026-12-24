// 74HC283: 4-bit full adder with carry in and out.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc283.js';

export default dip({ type: 'hc283', title: '74HC283', about: '4-bit adder', vcc: 15, gnd: 7, names: chip.names, engine: chip });
