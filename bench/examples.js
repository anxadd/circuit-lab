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
    probe(id, ...holes) { holes.forEach((p, k) => p && did(moveEnd(d, PARTS, id, k, h(p)))); return id; },
    wire: (a, b, c = GREEN) => did(addWire(d, PARTS, h(a), h(b), c)),
    done: (report = null) => ({ ...d, report }),
  };
}
import { where } from './model.js';
const at = (d, p) => where(d, p, PARTS);

export const EXAMPLES = [
  { name: 'First light', about: 'An LED with its resistor, a supply and a multimeter.', build() {
    const b = builder('First light'), ps = b.put('supply', -36, -8, { v: 5, limit: 0.5 }), mm = b.put('multimeter', 33, 0, { mode: 'v' });
    b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.wire('+b4', '8a', RED);
    b.bend('resistor', '8c', '14c', { r: 220 }); b.bend('led', '14e', '15e', { colour: 'red' }); b.wire('15a', '-b14', BLACK);
    b.probe(mm, '14a', '-b17'); return b.done();
  } },
  { name: 'KCL lab', mine: true, about: 'Your KCL lab: five resistors, five ammeters.', build() {
    const b = builder('KCL lab'), ps = b.put('supply', -38, -6, { v: 22, limit: 1 }), m = [1, 2, 3, 4, 5].map((_, k) => b.put('panel', -15 + k * 11, -19, { kind: 'ma' }));
    b.wire(`${ps}:0`, '+b1', RED); b.wire('+b2', '+t2', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.wire('+t3', '2j', RED);
    b.bend('resistor', '2h', '7h', { r: 323.3 }); b.probe(m[0], '7i', '10i');
    b.probe(m[1], '10f', '10e'); b.bend('resistor', '10c', '15c', { r: 329 });
    b.probe(m[2], '10j', '14j'); b.bend('resistor', '14h', '20h', { r: 980 });
    b.probe(m[3], '20f', '20e'); b.bend('resistor', '20c', '26c', { r: 976 }); b.wire('26a', '15a', GREEN);
    b.bend('resistor', '7c', '2c', { r: 325 }); b.probe(m[4], '15e', '7e'); b.wire('2a', '-b3', BLACK); return b.done();
  } },
  { name: 'KVL lab', mine: true, about: 'Your KVL lab: a voltmeter on every resistor.', build() {
    const b = builder('KVL lab'), ps = b.put('supply', -38, -6, { v: 6, limit: 1 }), v = [1, 2, 3, 4, 5].map((_, k) => b.put('panel', -15 + k * 11, -19, { kind: 'v' })), a = b.put('panel', -18, 18, { kind: 'ma' });
    b.wire(`${ps}:0`, '+b1', RED); b.wire('+b2', '+t2', RED); b.wire(`${ps}:1`, '-b1', BLACK); b.probe(a, '+t3', '2j');
    b.bend('resistor', '2h', '8h', { r: 2174 }); b.probe(v[0], '2i', '8i');
    b.wire('8f', '8e', YELLOW); b.bend('resistor', '8c', '14c', { r: 975 }); b.probe(v[1], '8d', '14d');
    b.bend('resistor', '8g', '16g', { r: 387 }); b.probe(v[2], '8j', '16j');
    b.wire('16f', '20e', BLUE); b.bend('resistor', '20c', '26c', { r: 469 }); b.probe(v[3], '20d', '26d'); b.wire('26a', '14a', GREEN);
    b.bend('resistor', '14b', '19b', { r: 1957 }); b.probe(v[4], '14e', '19e'); b.wire('19a', '-b18', BLACK); return b.done();
  } },
  { name: 'Flashing LEDs', about: 'Two transistors taking turns. No chip, no code.', build() {
    const b = builder('Flashing LEDs'), ps = b.put('supply', -36, -8, { v: 6, limit: 0.5 }), os = b.put('scope', 12, -25, { tdiv: 0.2, v1: 2, v2: 2, level: 3 });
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
    const b = builder('Motor speed control'), ps = b.put('supply', -36, -8, { v: 6, limit: 1 }), mo = b.put('motor', 30, 0);
    b.wire(`${ps}:0`, '+b1', RED); b.wire(`${ps}:1`, '-b1', BLACK);
    b.plug('pot', '4b', { r: 1000, pos: 60 }); b.wire('4a', '-b3', BLACK); b.wire('8a', '+b7', RED); 
    b.wire('6a', '17a', YELLOW); b.plug('transistor', '16c', { model: '2N2222' }); b.wire('16e', `${mo}:0`, RED); b.wire('18a', '+b17', RED);
    b.bend('diode', '16d', '20d', { model: '1N4007' }); find(b.done(), 'D1').legs.reverse(); b.wire(`${mo}:1`, '-b25', BLACK); b.wire('20a', '-b20', BLACK); return b.done();
  } },
];
