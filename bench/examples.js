// Ready-made benches. Each is built with the same calls the app uses, so an
// example can never hold something you couldn't make by hand.
import { newBench, addItem, addWire, moveEnd, find, legs } from './model.js';
import { PARTS } from './parts/index.js';

const RED = '#D23B2E', BLACK = '#23262D', YELLOW = '#F2B91D', GREEN = '#2E9E55', BLUE = '#2E6BD6', WHITE = '#E8ECF2';
function builder(name) {
  let d = { ...newBench(), name };
  const did = (r) => { if (r.error) throw new Error(`${name}: ${r.error}`); d = r.doc; return r.id; };
  const h = (p) => (typeof p === 'string' && !/[/:]/.test(p) ? `BB1/${p}` : p);
  return {
    put: (type, x, z, params, rot) => did(addItem(d, PARTS, type, x, z, rot, params)),
    // A bendy part, or an instrument's leads, put straight into named holes
    bend(type, a, b, params) { const id = did(addItem(d, PARTS, type, -60, 40, 0, params)); find(d, id).legs = [h(a), h(b)]; return id; },
    plug(type, hole, params) { // stiff part with its first leg in a hole
      const id = did(addItem(d, PARTS, type, 0, 60, 0, params)), item = find(d, id), p = PARTS[type].pins(item.params)[0], [x, , z] = at(d, h(hole)); item.x = x - p.x; item.z = z - p.z;
      if (legs(d, item, PARTS).some((q) => Array.isArray(q))) throw new Error(`${name}: ${id} misses its holes`); return id;
    },
    big() { find(d, 'BB1').size = 'full'; find(d, 'BB1').x = 17; },
    probe(id, ...holes) { holes.forEach((p, k) => p && did(moveEnd(d, PARTS, id, k, h(p)))); return id; },
    wire: (a, b, c = GREEN) => did(addWire(d, PARTS, h(a), h(b), c)),
    done: (report = null) => ({ ...d, report }),
  };
}
import { where } from './model.js';
const at = (d, p) => where(d, p, PARTS);

// Lab report settings that go along when the bench is drawn as a schematic
const LAB = (no, law, supply, cols) => ({ no: String(no), name: `Verification of Kirchhoff’s ${law} Law`, caption: `${no === 3 ? 'v' : 'V'}erification of Kirchhoff’s ${law} Law`, supply, source: 'V1', cols });

export const EXAMPLES = [
  { name: 'First light', about: 'An LED with its resistor, a supply and a multimeter.', build() {
    const b = builder('First light'), ps = b.put('supply', -33, -7, { v: 5, limit: 0.5 }), mm = b.put('multimeter', 33, 0, { mode: 'v' });
    b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.wire('+b4', '8a', RED);
    b.bend('resistor', '8c', '14c', { r: 220 }); b.bend('led', '14e', '15e', { colour: 'red' }); b.wire('15a', '-b14', BLACK);
    b.probe(mm, '14a', '-b17'); return b.done();
  } },
  { name: 'KCL lab', mine: true, about: 'Your KCL lab: five resistors, five ammeters.', build() {
    const b = builder('KCL lab'), ps = b.put('supply', -33, -7, { v: 22, limit: 1 }), m = [1, 2, 3, 4, 5].map((_, k) => b.put('panel', -11 + k * 10.2, -17, { kind: 'ma' }));
    b.wire(`${ps}:0`, '+b1', RED); b.wire('+b2', '+t2', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.wire('+t3', '2j', RED);
    b.bend('resistor', '2h', '7h', { r: 323.3 }); b.probe(m[0], '7i', '10i');
    b.probe(m[1], '10f', '10e'); b.bend('resistor', '10c', '15c', { r: 329 });
    b.probe(m[2], '10j', '14j'); b.bend('resistor', '14h', '20h', { r: 980 });
    b.probe(m[3], '20f', '20e'); b.bend('resistor', '20c', '26c', { r: 976 }); b.wire('26a', '15a', GREEN);
    b.bend('resistor', '7c', '2c', { r: 325 }); b.probe(m[4], '15e', '7e'); b.wire('2a', '-b3', BLACK); return b.done(LAB(3, 'Current', '10, 12, 14, 16, 18, 20, 22', [1, 2, 3, 4, 5].map((k) => ({ key: `AM${k}:p0`, head: `I${k}` }))));
  } },
  { name: 'KVL lab', mine: true, about: 'Your KVL lab: a voltmeter on every resistor.', build() {
    const b = builder('KVL lab'), ps = b.put('supply', -33, -7, { v: 6, limit: 1 }), v = [1, 2, 3, 4, 5].map((_, k) => b.put('panel', -11 + k * 10.2, -17, { kind: 'v' })), a = b.put('panel', 40, -17, { kind: 'ma' });
    b.wire(`${ps}:0`, '+b1', RED); b.wire('+b2', '+t2', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.probe(a, '+t3', '2j');
    b.bend('resistor', '2h', '8h', { r: 2174 }); b.probe(v[0], '2i', '8i');
    b.wire('8f', '8e', YELLOW); b.bend('resistor', '8c', '14c', { r: 975 }); b.probe(v[1], '8d', '14d');
    b.bend('resistor', '8g', '16g', { r: 387 }); b.probe(v[2], '8j', '16j');
    b.wire('16f', '20e', BLUE); b.bend('resistor', '20c', '26c', { r: 469 }); b.probe(v[3], '20d', '26d'); b.wire('26a', '14a', GREEN);
    b.bend('resistor', '14b', '19b', { r: 1957 }); b.probe(v[4], '14e', '19e'); b.wire('19a', '-b18', BLACK); return b.done(LAB(4, 'Voltage', '6, 8, 10, 12, 14, 16, 18', [...[1, 2, 3, 4, 5].map((k) => ({ key: `VM${k}:p0`, head: `V${k}` })), { key: 'AM1:p0', head: 'Total current' }]));
  } },
  { name: 'Flashing LEDs', about: 'Two transistors taking turns. No chip, no code.', build() {
    const b = builder('Flashing LEDs'), ps = b.put('supply', -33, -7, { v: 6, limit: 0.5 }), os = b.put('scope', 12, -25, { tdiv: 0.2, v1: 2, v2: 2, level: 3 });
    b.wire(`${ps}:0`, '+b1', RED); b.wire('+b2', '+t2', RED); b.wire(`${ps}:1`, '-b1', BLACK);
    // Left half: collector in column 8, base 7, emitter 6. Right half: emitter 20, base 21, collector 22.
    b.plug('transistor', '6d', { model: '2N3904' }); b.plug('transistor', '20d', { model: '2N3904' });
    b.wire('6a', '-b5', BLACK); b.wire('20a', '-b17', BLACK);
    b.bend('resistor', '+t4', '6j', { r: 330 }); b.bend('led', '6h', '8h', { colour: 'red' }); b.wire('8f', '8e', YELLOW);
    b.bend('resistor', '+t20', '24j', { r: 330 }); b.bend('led', '24h', '22h', { colour: 'blue' }); b.wire('22f', '22e', YELLOW);
    b.bend('resistor', '+t9', '12j', { r: 47000 }); b.wire('12f', '7e', WHITE);
    b.bend('resistor', '+t14', '17j', { r: 47000 }); b.wire('17f', '21e', WHITE);
    b.bend('electrolytic', '8g', '17g', { c: 1e-5 }); b.bend('electrolytic', '22g', '12g', { c: 1.1e-5 });
    b.probe(os, '8b', '22b', '-b20'); return b.done();
  } },
  { name: 'Capacitor charging', about: 'A square wave through a resistor into a capacitor.', build() {
    const b = builder('Capacitor charging'), fg = b.put('generator', -36, -6, { wave: 'square', freq: 2, amp: 4 }), os = b.put('scope', 12, -25, { tdiv: 0.1, v1: 2, v2: 2, level: 0.5 });
    b.bend('resistor', '8c', '14c', { r: 4700 }); b.bend('ceramic', '14d', '16d', { c: 1e-5 }); b.wire('16a', '-b14', BLACK);
    b.probe(fg, '8a', '-b4'); b.probe(os, '8e', '14e', '-b20'); return b.done();
  } },
  { name: 'Motor speed control', about: 'A knob, a transistor and a motor. Drag the blue knob.', build() {
    const b = builder('Motor speed control'), ps = b.put('supply', -33, -7, { v: 6, limit: 1 }), mo = b.put('motor', 30, 0);
    b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK);
    b.plug('pot', '4b', { r: 1000, pos: 60 }); b.wire('4a', '-b3', BLACK); b.wire('8a', '+b7', RED); 
    b.wire('6a', '17a', YELLOW); b.plug('transistor', '16c', { model: '2N2222' }); b.wire('16e', `${mo}:0`, RED); b.wire('18a', '+b17', RED);
    b.bend('diode', '16d', '20d', { model: '1N4007' }); find(b.done(), 'D1').legs.reverse(); b.wire(`${mo}:1`, '-b25', BLACK); b.wire('20a', '-b20', BLACK); return b.done();
  } },
  { name: 'Timer with a 555', about: 'The classic flasher. The scope shows the capacitor filling and emptying.', build() {
    const b = builder('Timer with a 555'), ps = b.put('supply', -33, -7, { v: 5, limit: 0.5 }), os = b.put('scope', 12, -25, { tdiv: 0.2, v1: 2, v2: 2, level: 2 });
    b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.wire('+b2', '+t2', RED);
    b.plug('ne555', '10e'); b.wire('10a', '-b8', BLACK); b.wire('10j', '+t8', RED); b.wire('13d', '10i', RED); // 13e is RESET, 10f is VCC
    b.bend('resistor', '+t10', '11j', { r: 10000 }); b.bend('resistor', '11g', '16g', { r: 33000 }); b.wire('16f', '12g', YELLOW); b.wire('12i', '11d', YELLOW);
    b.bend('electrolytic', '16h', '17h', { c: 1e-5 }); b.wire('17f', '17e', BLACK); b.wire('17a', '-b14', BLACK);
    b.bend('resistor', '12b', '20b', { r: 330 }); b.bend('led', '20d', '21d', { colour: 'green' }); b.wire('21a', '-b18', BLACK);
    b.probe(os, '12c', '16j', '-b20'); return b.done();
  } },
  { name: 'Counting display', about: 'Press the button to count from 0 to 9. A counter chip, a driver chip and a digit.', build() {
    const b = builder('Counting display'); const ps = b.put('supply', -33, -7, { v: 5, limit: 1 });
    b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.big(); b.wire('+b2', '+t2', RED); b.wire('-b2', '-t2', BLACK);
    // Button with a pull-down
    b.plug('button', '3d'); b.wire('3a', '+b3', RED); b.bend('resistor', '5b', '-b7', { r: 10000 }); b.wire('5e', '10d', YELLOW);
    // Counter: pin 1 in 9e, so 9-16; clear itself at 10 with an AND of Q1 and Q3 through a NAND
    b.plug('hc161', '9e'); b.wire('16a', '-b13', BLACK); b.wire('9j', '+t7', RED); b.wire('15d', '+b12', RED); b.wire('15j', '+t13', RED); b.wire('16j', '+t14', RED);
    b.plug('hc00', '19e'); b.wire('25a', '-b21', BLACK); b.wire('19j', '+t16', RED); b.wire('19b', '12i', BLUE); b.wire('20b', '14j', BLUE); b.wire('21a', '9a', WHITE);
    b.plug('cd4511', '28e'); b.wire('35a', '-b29', BLACK); b.wire('28j', '+t23', RED); b.wire('30b', '+b25', RED); b.wire('31b', '+b26', RED); b.wire('32a', '-b27', BLACK);
    b.wire('11j', '34c', GREEN); b.wire('12j', '28c', GREEN); b.wire('13h', '29c', GREEN); b.wire('14h', '33c', GREEN);
    b.plug('digit', '46c'); b.wire('48a', '-b40', BLACK);
    // f g a b c d e are pins 15 14 13 12 11 10 9 of the driver: columns 29 to 35, far side
    [[29, '47i'], [30, '46i'], [31, '49i'], [32, '50i'], [33, '49a'], [34, '47a'], [35, '46a']].forEach(([c, to], k) => { const mid = 37 + k; b.wire(`${c}h`, `${mid}h`, BLUE); b.bend('resistor', `${mid}f`, `${mid}c`, { r: 330 }); b.wire(`${mid}a`, to, BLUE); });
    return b.done();
  } },
  { name: 'Op-amp amplifier', about: 'A 741 making a small sine ten times bigger and upside down.', build() {
    const b = builder('Op-amp amplifier'), p1 = b.put('supply', -33, -20, { v: 12, limit: 0.2 }), p2 = b.put('supply', -33, 14, { v: 12, limit: 0.2 }), fg = b.put('generator', 34, 4, { freq: 50, amp: 0.5 }), os = b.put('scope', 12, -25, { tdiv: 5e-3, v1: 0.5, v2: 5, level: 0 });
    b.wire(`${p1}:1`, '-t1', BLACK); b.wire(`${p1}:0`, '+t1', RED); b.wire(`${p2}:0`, '-b1', BLACK); b.wire(`${p2}:1`, '+b1', BLUE); b.wire('-t3', '-b3', BLACK); // front red rail is the −12 V rail
    b.plug('lm741', '12e'); b.wire('13j', '+t10', RED); b.wire('15a', '+b13', BLUE); b.wire('14a', '-b11', BLACK);
    b.bend('resistor', '7c', '13c', { r: 1000 }); b.bend('resistor', '13d', '20d', { r: 10000 }); b.wire('20e', '14i', YELLOW);
    b.probe(fg, '7a', '-b6'); b.probe(os, '7e', '14g', '-b20'); return b.done();
  } },
  { name: 'Logic gates', about: 'Two buttons into AND, OR and XOR, with an LED on each.', build() {
    const b = builder('Logic gates'), ps = b.put('supply', -33, -7, { v: 5, limit: 0.5 }); b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.big(); b.wire('+b2', '+t2', RED); b.wire('-b2', '-t2', BLACK);
    b.plug('button', '2d'); b.plug('button', '7d'); b.wire('2a', '+b3', RED); b.wire('7a', '+b6', RED); b.bend('resistor', '4b', '-b4', { r: 10000 }); b.bend('resistor', '9b', '-b9', { r: 10000 });
    ['hc08', 'hc32', 'hc86'].forEach((c, k) => { const x = 13 + k * 12, r = Math.round((x - 3) * 0.82); b.plug(c, `${x}e`); b.wire(`${x + 6}a`, `-b${r + 6}`, BLACK); b.wire(`${x}j`, `+t${r}`, RED); b.wire(k ? `${x - 12}c` : '4e', `${x}d`, YELLOW); b.wire(k ? `${x - 11}c` : '9e', `${x + 1}d`, BLUE); b.bend('resistor', `${x + 2}b`, `${x + 8}b`, { r: 330 }); b.bend('led', `${x + 8}d`, `${x + 9}d`, { colour: ['red', 'green', 'blue'][k] }); b.wire(`${x + 9}a`, `-b${r + 9}`, BLACK); });
    return b.done();
  } },
];
