// ADC0804: Voltage in, 8-bit number out
import { dip } from './dip.js';
import chip from '../../../parts/chips/adc0804.js';

export default dip({ type: 'adc0804', title: 'ADC0804', about: 'Voltage in, 8-bit number out', vcc: 19, gnd: 9, max: 6.5, names: chip.names, engine: chip });
