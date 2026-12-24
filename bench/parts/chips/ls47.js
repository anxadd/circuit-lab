// 74LS47: drives a common-anode display. Outputs pull low to light a segment, so each needs a resistor.
import { dip } from './dip.js';
import chip from '../../../parts/chips/ls47.js';

export default dip({ type: 'ls47', title: '74LS47', about: 'BCD to 7-segment, common anode', vcc: 15, gnd: 7, names: chip.names, engine: chip });
