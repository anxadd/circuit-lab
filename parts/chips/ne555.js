// NE555 timer
import { drawn } from './drawn.js';
import { timer555 } from './switching.js';

export default drawn({
  sign: '555', title: 'NE555', vcc: 7, gnd: 0,
  names: ['GND', 'TRIG', 'OUT', 'RESET', 'CTRL', 'THR', 'DISCH', 'VCC'],
  engine: timer555,
});
