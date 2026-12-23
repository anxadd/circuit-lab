// Everything you can put on the bench. To add a part: write its file, import it
// here and add it to the list.
import resistor from './resistor.js';
import led from './led.js';
import ceramic from './capacitor-ceramic.js';
import electrolytic from './capacitor-electrolytic.js';
import inductor from './inductor.js';
import diode from './diode.js';
import zener from './zener.js';
import transistor from './transistor.js';
import pot from './potentiometer.js';
import button from './push-button.js';
import slide from './slide-switch.js';
import motor from './motor.js';
import battery from './battery-9v.js';
import supply from './supply.js';
import multimeter from './multimeter.js';
import panel from './panel-meter.js';
import generator from './generator.js';
import scope from './oscilloscope.js';
import { SIZES } from '../board.js';

const board = { type: 'board', name: 'Breadboard', prefix: 'BB', group: 'Power', about: '400 or 830 holes', params: [], label: (p, q) => SIZES[q?.size || 'half'].name };
export const LIST = [resistor, led, ceramic, electrolytic, inductor, supply, battery, board, multimeter, panel, scope, generator, pot, button, slide, motor, diode, zener, transistor];
export const PARTS = Object.fromEntries(LIST.map((p) => [p.type, p]));
