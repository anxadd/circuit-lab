// AD620: Instrumentation amplifier, gain by one resistor
import { dip } from './dip.js';
import chip from '../../../parts/chips/ad620.js';

export default dip({ type: 'ad620', title: 'AD620', about: 'Instrumentation amplifier, gain by one resistor', vcc: 6, gnd: 3, max: 36, names: chip.names, engine: chip, readings: (q, r) => (r[q.id] ? [['+ in', r[q.id].pinV[2], 'V'], ['− in', r[q.id].pinV[1], 'V'], ['Difference', r[q.id].pinV[2] - r[q.id].pinV[1], 'V'], ['Output', r[q.id].pinV[5], 'V']] : []) });
