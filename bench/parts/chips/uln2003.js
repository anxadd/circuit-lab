// ULN2003: seven switches that pull low, for relays, lamps and stepper motors.
// It has no power pin; COM is for the diodes that protect it from coils.
import { dip } from './dip.js';
import chip from '../../../parts/chips/uln2003.js';
import { format } from '../../../parts/units.js';

const OUT = [9, 10, 11, 12, 13, 14, 15];
export default { ...dip({ type: 'uln2003', title: 'ULN2003', about: 'Seven strong switches for motors and relays', vcc: 8, gnd: 7, names: chip.names, engine: chip,
  stress(q, r) { const x = r[q.id]; if (!x) return null; const i = Math.max(...OUT.map((k) => Math.abs(x.pinI[k]))), v = Math.max(...OUT.map((k) => x.pinV[k] - x.pinV[7])); return v > 60 ? { level: v / 60, slow: 0.5, why: `a coil kicked it with ${v.toFixed(0)} V. Join COM to the motor’s +` } : { level: i / 0.5, slow: 1, why: `${format(i, 'A', 3)} went through one output, and each handles 500 mA` }; } }), chip: false };
