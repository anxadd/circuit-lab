// R = R0 (1 + GF × strain). Strain is in microstrain: 1000 µε is 0.1% stretch.
import { resistiveSensor, BODY } from './sensor-resistor.js';
import { format } from './units.js';

export const ohms = (p) => p.r0 * (1 + p.gf * p.strain * 1e-6);
export default resistiveSensor({
  type: 'strain-gauge', name: 'Strain gauge', prefix: 'SG', box: [-2, -1, 2, 1],
  params: [{ key: 'strain', label: 'Strain', unit: 'µε', default: 1000, min: -20000, max: 20000, vary: [-2000, 2000] }, { key: 'r0', label: 'Unstrained resistance', unit: 'Ω', default: 350, positive: true }, { key: 'gf', label: 'Gauge factor', unit: '', default: 2, positive: true, max: 10 }],
  label: (p) => format(p.strain, 'µε'),
  draw: () => `${BODY}<path d="M-14 -14H14M9 -18L14 -14L9 -10M-9 -18L-14 -14L-9 -10" stroke-width="1.5"/>`,
}, ohms);
