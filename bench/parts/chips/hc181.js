// 74HC181: 4-bit arithmetic logic unit, active-high data. M low does sums, M high does logic. CN is low for a carry in, and A=B only pulls low.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc181.js';

export default dip({ type: 'hc181', title: '74HC181', about: '4-bit ALU: add, subtract, logic', vcc: 23, gnd: 11, row: 3, names: chip.names, engine: chip });
