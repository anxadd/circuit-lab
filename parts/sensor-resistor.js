// A sensor that is simply a resistor whose value depends on what it senses.
import resistor from './resistor.js';

export const resistiveSensor = (def, ohms) => ({
  ...resistor, group: 'Motors and sensors', ...def,
  facts: (p) => [['Resistance', { n: ohms(p), unit: 'Ω' }]],
  stamp(s, p) { s.conductance(0, 1, 1 / ohms(p)); },
  currents: (s, p) => resistor.currents(s, { r: ohms(p) }),
  stampAC(s, p) { s.conductance(0, 1, 1 / ohms(p)); },
  currentsAC: (s, p) => resistor.currentsAC(s, { r: ohms(p) }),
});
export const BODY = '<path d="M-40 0H-22M22 0H40"/><rect x="-22" y="-8" width="44" height="16"/>';
export const temperature = (min, max, vary) => ({ key: 't', label: 'Temperature', unit: '°C', default: 25, min, max, vary });
