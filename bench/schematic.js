// Turns what is wired on the bench into a drawing for the blueprint editor.
//
// Every net where three or more things meet becomes a level line, highest
// voltage on top and ground at the bottom. Parts in series stack up in a column
// between two levels, as in a textbook. The finished drawing is read back and
// its connections compared with the bench, so a wrong drawing is never shown.
import { LIBRARY } from '../parts/index.js';
import { emptyDoc, cleanWires, toNetlist as drawingNet, readDoc } from '../editor/document.js';
import { pinsOf } from '../editor/geometry.js';
import * as M from './model.js';

const wave = (p) => ({ wave: p.wave, amp: p.amp, freq: p.freq, phase: 0, offset: p.offset, duty: p.duty });
const two = (type, params, a = 0, b = 1) => (q) => [{ type, params: params(q.params, q), pins: [a, b] }];
// What each bench part is on paper: [{ type, params, pins }]. `null` leaves it out.
const PAPER = {
  resistor: two('resistor', (p) => ({ r: p.r })), ceramic: two('capacitor', (p) => ({ c: p.c, v0: 0 })), electrolytic: two('capacitor', (p) => ({ c: p.c, v0: 0 })), inductor: two('inductor', (p) => ({ l: p.l, i0: 0 })),
  diode: two('diode', (p) => ({ model: p.model })), zener: two('zener', (p) => ({ vz: p.vz, iz: 0.005 })), led: two('led', (p) => ({ colour: p.colour })), motor: (q, x) => [{ type: 'dc-motor', params: x[0].params, pins: [0, 1] }],
  battery: two('voltage-dc', (p) => ({ v: p.v })), supply: (q) => (q.params.on === '1' ? [{ type: 'voltage-dc', params: { v: q.params.v }, pins: [0, 1] }] : []), generator: (q) => (q.params.on === '1' ? [{ type: 'voltage-signal', params: wave(q.params), pins: [0, 1] }] : []),
  panel: (q) => [{ type: q.params.kind === 'ma' ? 'ammeter' : 'voltmeter', params: {}, pins: [0, 1] }], multimeter: (q) => (q.params.mode === 'ma' ? [{ type: 'ammeter', params: {}, pins: [0, 1] }] : q.params.mode[0] === 'v' ? [{ type: 'voltmeter', params: {}, pins: [0, 1] }] : []),
  transistor: (q, x) => [{ type: x[0].type, params: x[0].params, pins: x[0].nodes }], mosfet: (q, x) => [{ type: 'nmos', params: x[0].params, pins: x[0].nodes }], pot: (q) => [{ type: 'potentiometer', params: { r: q.params.r, pos: q.params.pos }, pins: [0, 2, 1] }],
  ldr: (q, x) => [{ type: 'resistor', params: x[0].params, pins: [0, 1] }], ntc: (q, x) => [{ type: 'resistor', params: x[0].params, pins: [0, 1] }], buzzer: () => [{ type: 'resistor', params: { r: 200 }, pins: [0, 1] }],
  rgb: (q, x) => x.map((e) => ({ type: 'led', params: e.params, pins: e.nodes, tail: e.id.split('.')[1][0].toUpperCase() })), digit: (q, x) => x.filter((e) => e.type === 'led').map((e) => ({ type: 'led', params: e.params, pins: e.nodes, tail: e.id.split('.')[1] })),
  lm741: (q, x, r) => op(q, r, 2, 2, 2e5, 1e6, [2, 1, 5], ''), lm358: (q, x, r) => [...op(q, r, 1.5, 0.02, 1e5, 7e5, [2, 1, 0], 'A'), ...op(q, r, 1.5, 0.02, 1e5, 7e5, [4, 5, 6], 'B')], scope: null, board: null, fuse: [[0, 1]], switch: (q) => [[1, q.params.side === '1' ? 0 : 2]], button: [[0, 1], [2, 3]],
};
const op = (q, r, high, low, a, gbw, pins, tail) => { const v = r[q.id]?.pinV, up = v ? v[3] : 12, dn = v ? v[4] : -12; return [{ type: 'opamp', params: { high: Math.max(dn + 0.1, up - high), low: Math.min(up - 0.2, dn + low), a, gbw }, pins, tail }]; };
const NAME = { 'voltage-dc': 'V', 'voltage-signal': 'VS', ammeter: 'AM', voltmeter: 'VM' };
const GAP = 8, COL = 8;

export function toSchematic(doc, parts, library, results = {}, volts = () => null) {
  const net = M.toNetlist(doc, parts, library), up = new Map(), root = (k) => { if (!up.has(k)) up.set(k, k); while (up.get(k) !== k) k = up.get(k); return k; }, join = (a, b) => up.set(root(a), root(b)), notes = [];
  const pin = (q, k) => net.raw(`${q.id}:${k}`), missing = doc.items.filter((q) => !(q.type in PAPER) && q.type !== 'board').map((q) => `${q.id} (${parts[q.type].name})`);
  if (missing.length) throw new Error(`The blueprint editor has no symbol for ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ' and others' : ''}, so this bench can’t be drawn yet.`);

  let list = []; const count = {}, spot = new Map();
  for (const q of doc.items) {
    const how = PAPER[q.type]; if (!how) { if (q.type === 'scope') notes.push(`${q.id} (scope)`); continue; } if (q.broken) { notes.push(`${q.id} (burnt out)`); continue; }
    if (Array.isArray(how) || q.type === 'switch') { for (const [a, b] of Array.isArray(how) ? how : how(q)) join(pin(q, a), pin(q, b)); continue; }
    for (const e of how(q, parts[q.type].circuit(q, (k) => k, {}), results)) { const pre = NAME[e.type]; list.push({ id: pre ? pre + (count[pre] = (count[pre] || 0) + 1) : q.id + (e.tail || ''), type: e.type, params: e.params, nets: e.pins.map((k) => { const n = pin(q, k); if (!spot.has(n)) spot.set(n, `${q.id}:${k}`); return n; }) }); }
  }
  for (const p of list) p.nets = p.nets.map(root); const volt = new Map(); for (const [n, p] of spot) if (!volt.has(root(n))) volt.set(root(n), volts(p) ?? 0);
  for (let again = true; again;) { const use = new Map(); for (const p of list) for (const n of new Set(p.nets)) use.set(n, (use.get(n) || 0) + 1); const keep = list.filter((p) => { const loose = p.nets.filter((n) => use.get(n) < 2).length; return p.nets.length === 2 ? !loose && p.nets[0] !== p.nets[1] : loose < p.nets.length; }); again = keep.length < list.length; for (const p of list) if (!keep.includes(p)) notes.push(`${p.id} (${p.type === 'voltage-dc' && list.some((q) => q.type === 'opamp') ? 'op-amp power' : 'not in a complete circuit'})`); list = keep; }
  if (!list.length) throw new Error('There’s no complete circuit on the bench to draw yet.');

  // Separate circuits are drawn side by side, each with its own ground
  const isle = new Map(), top = (n) => { if (!isle.has(n)) isle.set(n, n); while (isle.get(n) !== n) n = isle.get(n); return n; }; for (const p of list) for (const n of p.nets) isle.set(top(p.nets[0]), top(n));
  const out = { ...emptyDoc(), name: doc.name, report: doc.report || null }; let x0 = 0, grounds = 0;
  for (const g of new Set(list.map((p) => top(p.nets[0])))) x0 = draw(list.filter((p) => top(p.nets[0]) === g), volt, out, x0, () => `GND${++grounds}`) + COL;
  const signal = list.find((p) => p.type === 'voltage-signal'); if (signal) out.run = { ...out.run, mode: 'time', stop: 4 / signal.params.freq };
  const done = readDoc(cleanWires(out, LIBRARY), LIBRARY); same(done, list); return { doc: done, notes };
}

function draw(list, volt, out, x0, ground) {
  const source = list.find((p) => p.type === 'voltage-dc') || list.find((p) => p.type === 'voltage-signal'), home = source ? source.nets[1] : list[0].nets.at(-1), chainable = list.filter((p) => p.nets.length === 2), wide = list.filter((p) => p.nets.length > 2), forced = new Set([home]);
  let chains, joints;
  for (;;) {
    const use = new Map(); for (const p of list) for (const n of p.nets) use.set(n, (use.get(n) || 0) + 1); joints = new Set([...use].filter(([n, k]) => k !== 2 || forced.has(n) || wide.some((p) => p.nets.includes(n))).map(([n]) => n)); chains = []; const seen = new Set(); let loop = null;
    const follow = (p, from) => { const c = { from, parts: [] }; let at = from; while (p && !seen.has(p)) { seen.add(p); at = p.nets[0] === at ? p.nets[1] : p.nets[0]; c.parts.push([p, at]); p = joints.has(at) ? null : chainable.find((q) => !seen.has(q) && q.nets.includes(at)); } c.to = at; return c; };
    for (const p of chainable) if (!seen.has(p)) { const start = p.nets.find((n) => joints.has(n)); if (start != null) { const c = follow(p, start); chains.push(c); if (c.to === c.from) loop = c; } }
    if (!loop) { const rest = chainable.find((p) => !seen.has(p)); if (!rest) break; forced.add(rest.nets[0]); continue; }
    const s = loop.parts.findIndex(([p]) => /^voltage/.test(p.type)); forced.add(loop.parts[Math.min(loop.parts.length - 2, Math.max(0, s))][1]);
  }
  const rail = [...joints].sort((a, b) => (a === home ? 1e-9 : 0) - (b === home ? 1e-9 : 0) + volt.get(b) - volt.get(a)), lv = new Map(rail.map((n, k) => [n, k])), gap = rail.map(() => GAP);
  const cols = []; for (const c of chains) { let { from, to, parts } = c; if (lv.get(from) > lv.get(to)) { parts = parts.map(([p], k) => [p, k ? parts[k - 1][1] : from]).reverse(); [from, to] = [to, from]; } const a = lv.get(from); cols.push({ a, b: lv.get(to), parts, src: parts.some(([p]) => /^voltage/.test(p.type)) }); gap[a] = Math.max(gap[a], parts.length * 5 + 3); }
  for (const p of wide) cols.push({ a: Math.min(rail.length - 2, ...p.nets.map((n) => lv.get(n))), b: 99, wide: p }); if (rail.length < 2) gap[0] = 10;
  cols.sort((p, q) => (q.src || 0) - (p.src || 0) || p.a - q.a || p.b - q.b); const Y = [0]; for (let k = 1; k < rail.length; k++) Y[k] = Y[k - 1] + gap[k - 1]; const reach = rail.map(() => []), wire = (...w) => out.wires.push(w), touch = (n, x) => { reach[lv.get(n)].push(x); return Y[lv.get(n)]; };
  let x = x0;
  for (const c of cols) {
    if (c.wide) {
      const p = c.wide, a = Math.max(0, c.a), y = Y[a] + Math.floor(gap[a] / 2); x += 3; const part = { id: p.id, type: p.type, x, y, rot: 0, params: p.params }; out.parts.push(part); let left = 0, right = 0;
      pinsOf(part, LIBRARY[p.type]).forEach(([px, py], k) => { const dx = px - x, dy = py - y, yn = Y[lv.get(p.nets[k])]; if (Math.abs(dy) === 2 && Math.sign(yn - y) === Math.sign(dy)) { touch(p.nets[k], px); wire([px, py], [px, yn]); return; } const sx = dx === -2 ? x - 3 - left++ : x + 4 + right++, bend = Math.abs(dy) === 2 ? [[px, py + Math.sign(dy)], [sx, py + Math.sign(dy)]] : [[sx, py]]; touch(p.nets[k], sx); wire([px, py], ...bend, [sx, yn]); });
      x += 7 + COL - 4; continue;
    }
    const ya = Y[c.a], yb = Y[c.b], total = c.parts.length * 5 - 1; let y = ya + Math.max(1, Math.floor((gap[c.a] - total) / 2)); reach[c.a].push(x); reach[c.b].push(x); let last = ya;
    for (const [p, entry] of c.parts.map(([p, n]) => [p, n])) {
      const lower = entry, topPin = p.nets[0] === lower ? 1 : 0; let part; for (let rot = 0; rot < 4; rot++) { const t = { id: p.id, type: p.type, x: 0, y: 0, rot, params: p.params }, q = pinsOf(t, LIBRARY[p.type]); if (q[0][0] === q[1][0] && q[topPin][1] < q[1 - topPin][1]) { part = { ...t, x: x - q[0][0], y: y - q[topPin][1] }; break; } }
      out.parts.push(part); const q = pinsOf(part, LIBRARY[p.type]); wire([x, last], [x, q[topPin][1]]); last = q[1 - topPin][1]; y = last + 1;
    }
    wire([x, last], [x, yb]); x += COL;
  }
  rail.forEach((n, k) => { const a = Math.min(...reach[k]), b = Math.max(...reach[k]); if (b > a) wire([a, Y[k]], [b, Y[k]]); if (n === home) out.parts.push({ id: ground(), type: 'ground', x: a, y: Y[k], rot: 0, params: {} }); });
  return x;
}

// Does the drawing connect exactly what the bench connects?
function same(doc, list) {
  const { netlist } = drawingNet(doc, LIBRARY), at = new Map(netlist.parts.map((p) => [p.id, p.nodes])), ab = new Map(), ba = new Map();
  const islands = doc.parts.filter((p) => p.type === 'ground').length;
  for (const p of list) p.nets.forEach((n, k) => { const m = at.get(p.id)?.[k]; if (m == null || (ab.has(n) && ab.get(n) !== m) || (ba.has(m) && ba.get(m) !== n && !(m === '0' && islands > 1))) throw new Error('This circuit is too tangled to draw cleanly, so no drawing was made.'); ab.set(n, m); ba.set(m, n); });
}
