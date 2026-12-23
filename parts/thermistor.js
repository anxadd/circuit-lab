// NTC thermistor, by the B equation: R = R25 exp(B (1/T − 1/298.15)), T in K.
import { resistiveSensor, temperature, BODY } from './sensor-resistor.js';
import { format } from './units.js';

export const ohms = (p) => p.r25 * Math.exp(p.beta * (1 / (p.t + 273.15) - 1 / 298.15));
export default resistiveSensor({
  type: 'thermistor', name: 'Thermistor (NTC)', prefix: 'TH', box: [-2, -1, 2, 1],
  params: [temperature(-55, 150, [0, 100]), { key: 'r25', label: 'Resistance at 25 °C', unit: 'Ω', default: 10000, positive: true }, { key: 'beta', label: 'B value', unit: 'K', default: 3950, positive: true }],
  label: (p) => format(p.t, '°C'),
  draw: () => `${BODY}<path d="M-24 17H-16L18 -17"/>`, marks: [{ x: 1.25, y: -0.75, t: '−t°' }],
}, ohms);
