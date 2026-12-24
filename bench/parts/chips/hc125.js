// 74HC125: four buffers that let go of the line when their enable is high.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc125.js';

export default dip({ type: 'hc125', title: '74HC125', about: 'Four switchable buffers', vcc: 13, gnd: 6, names: chip.names, engine: chip });
