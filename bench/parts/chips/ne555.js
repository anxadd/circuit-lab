// NE555 timer
import { dip } from './dip.js';
import { timer555 } from '../../chips.js';

export default dip({
  type: 'ne555', title: 'NE555', about: 'Timer: pulses and flashing', vcc: 7, gnd: 0, max: 16, extra: { pinMax: 0.22 },
  names: ['GND', 'TRIG', 'OUT', 'RESET', 'CTRL', 'THR', 'DISCH', 'VCC'], engine: timer555,
});
