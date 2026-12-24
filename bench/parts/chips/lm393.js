// LM393: Two comparators; outputs only pull low
import { dip } from './dip.js';
import chip from '../../../parts/chips/comparator.js';

export default dip({ type: 'lm393', title: 'LM393', about: 'Two comparators; outputs only pull low', vcc: 7, gnd: 3, max: 36, names: chip.names, engine: chip });
