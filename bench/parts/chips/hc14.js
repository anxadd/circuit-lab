// 74HC14: six Schmitt-trigger inverters. They switch at 53% going up and 31% going down.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc14.js';

export default dip({ type: 'hc14', title: '74HC14', about: 'Six NOT gates that ignore noise', vcc: 13, gnd: 6, names: chip.names, engine: chip });
