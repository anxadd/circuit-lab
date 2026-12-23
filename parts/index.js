// The list of parts. To add one: write its file, import it here, add it to the
// array. Nothing in engine/ or editor/ needs to change.
import resistor from './resistor.js';
import capacitor from './capacitor.js';
import inductor from './inductor.js';
import voltageDC from './voltage-dc.js';
import voltageSignal from './voltage-signal.js';
import currentDC from './current-dc.js';
import currentSignal from './current-signal.js';
import ground from './ground.js';
import voltmeter from './voltmeter.js';
import ammeter from './ammeter.js';
import scope from './scope.js';

export const PARTS = [resistor, capacitor, inductor, voltageDC, voltageSignal, currentDC, currentSignal, ground, voltmeter, ammeter, scope];
export const LIBRARY = Object.fromEntries(PARTS.map((p) => [p.type, p]));
