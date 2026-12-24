// L293D: Drives two DC motors, both ways
import { dip } from './dip.js';
import chip from '../../../parts/chips/l293d.js';

export default dip({ type: 'l293d', title: 'L293D', about: 'Drives two DC motors, both ways', vcc: 15, gnd: 3, max: 36, names: chip.names, engine: chip });
