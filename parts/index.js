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
import transformer from './transformer.js';
import transformerCT from './transformer-ct.js';
import diode from './diode.js';
import zener from './zener.js';
import led from './led.js';
import npn from './bjt-npn.js';
import pnp from './bjt-pnp.js';
import nmos from './nmos.js';
import pmos from './pmos.js';
import opamp from './opamp.js';

export const PARTS = [resistor, capacitor, inductor, transformer, transformerCT, voltageDC, voltageSignal, currentDC, currentSignal, ground, voltmeter, ammeter, scope, diode, zener, led, npn, pnp, nmos, pmos, opamp];
export const LIBRARY = Object.fromEntries(PARTS.map((p) => [p.type, p]));
