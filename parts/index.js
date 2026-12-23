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

// Real chips, for circuits with volts and amps
import ne555 from './chips/ne555.js';
import hc00 from './chips/hc00.js';
import hc02 from './chips/hc02.js';
import hc04 from './chips/hc04.js';
import hc08 from './chips/hc08.js';
import hc32 from './chips/hc32.js';
import hc86 from './chips/hc86.js';
import hc74 from './chips/hc74.js';
import hc112 from './chips/hc112.js';
import hc161 from './chips/hc161.js';
import hc138 from './chips/hc138.js';
import hc153 from './chips/hc153.js';
import cd4511 from './chips/cd4511.js';
import regulator from './chips/regulator.js';
import relay from './chips/relay.js';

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

export const PARTS = [resistor, capacitor, inductor, transformer, transformerCT, voltageDC, voltageSignal, currentDC, currentSignal, ground, voltmeter, ammeter, scope, diode, zener, led, npn, pnp, nmos, pmos, opamp, motor, pot, thermistor, rtd, lm35, strain, ne555, hc00, hc02, hc04, hc08, hc32, hc86, hc74, hc112, hc161, hc138, hc153, cd4511, regulator, relay];
export const LOGIC_PARTS = [sw, clock, constant, lamp, sevenSegment, and, or, not, nand, nor, xor, xnor, dff, jk, tff, sr, counter, mux, decoder];
export const LIBRARY = Object.fromEntries([...PARTS, ...LOGIC_PARTS].map((p) => [p.type, p]));
