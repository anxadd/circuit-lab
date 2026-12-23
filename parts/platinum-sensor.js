// Platinum resistance thermometer, by the Callendar-Van Dusen equation with the
// IEC 60751 coefficients. PT100 is 100 Ω at 0 °C.
import { resistiveSensor, temperature, BODY } from './sensor-resistor.js';
import { format } from './units.js';

const A = 3.9083e-3, B = -5.775e-7, D = -4.183e-12;
export const ohms = (p) => p.r0 * (1 + A * p.t + B * p.t ** 2 + (p.t < 0 ? D * (p.t - 100) * p.t ** 3 : 0));
export default resistiveSensor({
  type: 'rtd', name: 'PT100', prefix: 'RT', box: [-2, -1, 2, 1],
  params: [temperature(-200, 850, [0, 200]), { key: 'r0', label: 'Resistance at 0 °C', unit: 'Ω', default: 100, positive: true }],
  label: (p) => format(p.t, '°C'),
  draw: () => `${BODY}<path d="M-24 17H-16L18 -17"/>`, marks: [{ x: 1.25, y: -0.75, t: '+t°' }],
}, ohms);
