// CD4017: counts to ten with one output high at a time.
import { dip } from './dip.js';
import chip from '../../../parts/chips/cd4017.js';

export default dip({ type: 'cd4017', title: 'CD4017', about: 'Ten outputs, one at a time', vcc: 15, gnd: 7, max: 18, names: chip.names, engine: chip });
