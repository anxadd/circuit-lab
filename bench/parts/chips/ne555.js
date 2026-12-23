// NE555 timer
import { dip } from './dip.js';
import chip from '../../../parts/chips/ne555.js';

export default dip({
  type: 'ne555', title: 'NE555', about: 'Timer: pulses and flashing', vcc: 7, gnd: 0, max: 16, extra: { pinMax: 0.22 },
  names: chip.names, engine: chip,
});
