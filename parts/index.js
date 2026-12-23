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
import motor from './dc-motor.js';
import pot from './potentiometer.js';
import thermistor from './thermistor.js';
import rtd from './platinum-sensor.js';
import lm35 from './lm35.js';
import strain from './strain-gauge.js';

// Logic parts
import sw from './logic/switch-input.js';
import clock from './logic/clock.js';
import constant from './logic/constant.js';
import lamp from './logic/lamp.js';
import sevenSegment from './logic/seven-segment.js';
import and from './logic/and.js';
import or from './logic/or.js';
import not from './logic/not.js';
import nand from './logic/nand.js';
import nor from './logic/nor.js';
import xor from './logic/xor.js';
import xnor from './logic/xnor.js';
import dff from './logic/d-flipflop.js';
import jk from './logic/jk-flipflop.js';
import tff from './logic/t-flipflop.js';
import sr from './logic/sr-latch.js';
import counter from './logic/counter.js';
import mux from './logic/mux.js';
import decoder from './logic/decoder.js';

export const PARTS = [resistor, capacitor, inductor, transformer, transformerCT, voltageDC, voltageSignal, currentDC, currentSignal, ground, voltmeter, ammeter, scope, diode, zener, led, npn, pnp, nmos, pmos, opamp, motor, pot, thermistor, rtd, lm35, strain];
export const LOGIC_PARTS = [sw, clock, constant, lamp, sevenSegment, and, or, not, nand, nor, xor, xnor, dff, jk, tff, sr, counter, mux, decoder];
export const LIBRARY = Object.fromEntries([...PARTS, ...LOGIC_PARTS].map((p) => [p.type, p]));
