// Turns what is wired on the bench into a drawing for the blueprint editor.
//
// Every net where three or more things meet becomes a level line, highest
// voltage on top and ground at the bottom. Parts in series stack up in a column
// between two levels, as in a textbook. The finished drawing is read back and
// its connections compared with the bench, so a wrong drawing is never shown.
import { LIBRARY } from '../parts/index.js';
import { solveDC } from '../engine/index.js';
import { emptyDoc, cleanWires, toNetlist as drawingNet, readDoc } from '../editor/document.js';
import { pinsOf, pinDefs, boxDef } from '../editor/geometry.js';
import * as M from './model.js';

const wave = (p) => ({ wave: p.wave, amp: p.amp, freq: p.freq, phase: 0, offset: p.offset, duty: p.duty });
const two = (type, params, a = 0, b = 1) => (q) => [{ type, params: params(q.params, q), pins: [a, b] }];
// A part whose drawing is the same single model the bench runs
const same1 = (q, x) => { const def = LIBRARY[x[0].type]; return [{ type: x[0].type, params: Object.fromEntries((def.params || []).map((s) => [s.key, x[0].params[s.key] ?? s.default])), pins: x[0].nodes }]; };
const each = (keep = () => true) => (q, x) => x.filter(keep).map((e) => ({ type: e.type, params: e.params, pins: e.nodes, tail: e.id === q.id ? '' : e.id.slice(q.id.length + 1).toUpperCase() }));
const sine = (p, phase = 0) => ({ wave: 'sine', amp: p.amp, freq: p.freq, phase, offset: 0, duty: 50 }), dc = (v, a, b, more) => ({ type: 'voltage-dc', params: { v }, pins: [a, b], ...more }), K8 = [0, 1, 2, 3, 4, 5, 6, 7];
const whole = (n) => (q, x) => [{ type: x[0].type, params: {}, pins: Array.from({ length: n }, (_, k) => k) }];
// What each bench part is on paper: [{ type, params, pins }]. `null` leaves it out.
const PAPER = {
  resistor: two('resistor', (p) => ({ r: p.r })), ceramic: two('capacitor', (p) => ({ c: p.c, v0: 0 })), electrolytic: two('capacitor', (p) => ({ c: p.c, v0: 0 })), inductor: two('inductor', (p) => ({ l: p.l, i0: 0 })),
  diode: two('diode', (p) => ({ model: p.model })), zener: two('zener', (p) => ({ vz: p.vz, iz: 0.005 })), led: two('led', (p) => ({ colour: p.colour })), motor: (q, x) => [{ type: 'dc-motor', params: x[0].params, pins: [0, 1] }],
  battery: two('voltage-dc', (p) => ({ v: p.v })), supply: (q) => (q.params.on === '1' ? [{ type: 'voltage-dc', params: { v: q.params.v }, pins: [0, 1] }] : []), generator: (q) => (q.params.on === '1' ? [{ type: 'voltage-signal', params: wave(q.params), pins: [0, 1] }] : []),
  panel: (q) => [{ type: q.params.kind === 'ma' ? 'ammeter' : 'voltmeter', params: {}, pins: [0, 1] }], multimeter: (q) => (q.params.mode.startsWith('ma') ? [{ type: 'ammeter', params: {}, pins: [0, 1] }] : q.params.mode[0] === 'v' ? [{ type: 'voltmeter', params: {}, pins: [0, 1] }] : []),
  transistor: (q, x) => [{ type: x[0].type, params: x[0].params, pins: x[0].nodes }], mosfet: (q, x) => [{ type: 'nmos', params: x[0].params, pins: x[0].nodes }], pot: (q) => [{ type: 'potentiometer', params: { r: q.params.r, pos: q.params.pos }, pins: [0, 2, 1] }],
  ldr: (q, x) => [{ type: 'resistor', params: x[0].params, pins: [0, 1] }], ntc: (q, x) => [{ type: 'resistor', params: x[0].params, pins: [0, 1] }], buzzer: () => [{ type: 'resistor', params: { r: 200 }, pins: [0, 1] }],
  rgb: (q, x) => x.map((e) => ({ type: 'led', params: e.params, pins: e.nodes, tail: e.id.split('.')[1][0].toUpperCase() })), digit: (q, x) => x.filter((e) => e.type === 'led').map((e) => ({ type: 'led', params: e.params, pins: e.nodes, tail: e.id.split('.')[1] })),
  lm741: (q, x, r) => op(q, r, 2, 2, 2e5, 1e6, [2, 1, 5], ''), lm358: (q, x, r) => [...op(q, r, 1.5, 0.02, 1e5, 7e5, [2, 1, 0], 'A'), ...op(q, r, 1.5, 0.02, 1e5, 7e5, [4, 5, 6], 'B')], scope: null, board: null,
  ne555: whole(8), relay: whole(5), regulator: same1, lm324: (q, x, r) => [[2, 1, 0], [4, 5, 6], [9, 8, 7], [11, 12, 13]].flatMap((p, k) => op(q, r, 1.5, 0.02, 1e5, 7e5, p, 'ABCD'[k])),
  jfet: same1, scr: same1, triac: same1, diac: same1, ujt: same1, optocoupler: same1, bridge: each(), photodiode: each(), solar: each(), loadcell: each(), ledbar: each(), rtd: same1, thermocouple: same1, lvdt: same1, lamp: same1, rheostat: same1,
  lm35: same1, hall: same1, pressure: same1, acs712: same1, lm393: whole(8), ad620: whole(8), uln2003: whole(16), l293d: whole(16), adc0804: whole(20), dac0808: whole(16),
  transformer: same1, filmcap: two('capacitor', (p) => ({ c: p.c, v0: 0 })), induction: same1, synchronous: same1, singlephase: same1, dcmachine: same1, stepper: same1,
  mains: (q) => (q.params.on === '1' ? [{ type: 'voltage-signal', params: sine({ amp: q.params.v * Math.SQRT2, freq: q.params.f }), pins: [0, 1] }] : []),
  threephase: (q) => (q.params.on === '1' ? [0, -120, 120].map((a, k) => ({ type: 'voltage-signal', params: sine({ amp: (q.params.v * Math.SQRT2) / Math.sqrt(3), freq: q.params.f }, a), pins: [k, 3] })) : []),
  wattmeter: () => [{ type: 'ammeter', params: {}, pins: [0, 1] }, { type: 'voltmeter', params: {}, pins: [2, 3] }], probe: () => [{ type: 'voltmeter', params: {}, pins: [0, 1] }], lcr: null,
  // The trainer is drawn as the sources and lamps in use
  trainer: (q) => { const p = q.params, spare = { spare: true }; return [dc(5, 0, 1, spare), { type: 'voltage-signal', params: { wave: 'square', amp: 2.5, offset: 2.5, freq: p.f, phase: 0, duty: 50 }, pins: [2, 1], ...spare }, dc(0, 3, 1, spare), ...K8.map((k) => dc(p[`s${k}`] === '1' ? 5 : 0, 4 + k, 1, spare)), ...K8.map((k) => ({ type: 'voltmeter', params: {}, pins: [12 + k, 1], ...spare }))]; },
  dipswitch: (q) => K8.filter((k) => q.params[`s${k + 1}`] === '1').map((k) => [k, k + 8]),
  hc10: whole(14), hc11: whole(14), hc27: whole(14), hc20: whole(14), hc7266: whole(14), hc14: whole(14), hc125: whole(14), hc283: whole(16), hc85: whole(16), hc151: whole(16), hc157: whole(16), hc139: whole(16), hc148: whole(16), hc147: whole(16), ls47: whole(16), ls90: whole(14), ls93: whole(14), hc192: whole(16), hc193: whole(16), hc194: whole(16), hc164: whole(14), hc165: whole(16), hc595: whole(16), hc574: whole(20), hc573: whole(20), hc76: whole(16), hc181: whole(24), hc189: whole(16), cd4017: whole(16),
  hc00: whole(14), hc02: whole(14), hc04: whole(14), hc08: whole(14), hc32: whole(14), hc86: whole(14), hc74: whole(14), hc112: whole(16), hc161: whole(16), hc138: whole(16), hc153: whole(16), cd4511: whole(16),
  fuse: [[0, 1]], switch: (q) => [[1, q.params.side === '1' ? 0 : 2]], button: [[0, 1], [2, 3]],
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
    const how = PAPER[q.type]; if (!how) { if (q.type === 'scope') notes.push(`${q.id} (scope)`); else if (q.type === 'lcr') notes.push(`${q.id} (meter)`); continue; } if (q.broken) { notes.push(`${q.id} (burnt out)`); continue; }
    if (Array.isArray(how) || q.type === 'switch' || q.type === 'dipswitch') { for (const [a, b] of Array.isArray(how) ? how : how(q)) join(pin(q, a), pin(q, b)); continue; }
    for (const e of how(q, parts[q.type].circuit(q, (k) => k, {}), results)) { const pre = NAME[e.type]; list.push({ id: pre ? pre + (count[pre] = (count[pre] || 0) + 1) : q.id + (e.tail || ''), type: e.type, params: e.params, spare: e.spare, nets: e.pins.map((k) => { const n = pin(q, k); if (!spot.has(n)) spot.set(n, `${q.id}:${k}`); return n; }) }); }
  }
  for (const p of list) p.nets = p.nets.map(root); const volt = new Map(); for (const [n, p] of spot) if (!volt.has(root(n))) volt.set(root(n), volts(p) ?? 0);
  for (let again = true; again;) { const use = new Map(); for (const p of list) for (const n of new Set(p.nets)) use.set(n, (use.get(n) || 0) + 1); const keep = list.filter((p) => { const loose = p.nets.filter((n) => use.get(n) < 2).length; return p.nets.length === 2 ? !loose && p.nets[0] !== p.nets[1] : loose < p.nets.length; }); again = keep.length < list.length; for (const p of list) if (!keep.includes(p) && !p.spare) notes.push(`${p.id} (${p.type === 'voltage-dc' && list.some((q) => q.type === 'opamp') ? 'op-amp power' : 'not in a complete circuit'})`); list = keep; }
  if (!list.length) throw new Error('There’s no complete circuit on the bench to draw yet.');

  // Separate circuits are drawn side by side, each with its own ground
  const isle = new Map(), top = (n) => { if (!isle.has(n)) isle.set(n, n); while (isle.get(n) !== n) n = isle.get(n); return n; }; for (const p of list) for (const n of p.nets) isle.set(top(p.nets[0]), top(n));
  const out = { ...emptyDoc(), name: doc.name, report: doc.report || null }; let x0 = 0, grounds = 0;
  for (const g of new Set(list.map((p) => top(p.nets[0])))) x0 = draw(list.filter((p) => top(p.nets[0]) === g), volt, out, x0, () => `GND${++grounds}`) + COL;
  const signal = list.find((p) => p.type === 'voltage-signal'); if (signal) out.run = { ...out.run, mode: 'time', stop: 4 / signal.params.freq }; const beat = rhythm(list); if (beat) { const t = list.find((p) => p.type === 'chip-555'), c = list.find((p) => p.type === 'capacitor' && p.nets.includes(t.nets[1])); out.run = { ...out.run, mode: 'time', stop: beat }; out.traces = [`${t.id}:p0`, ...(c ? [`${c.id}:v`] : [])]; }
  const done = readDoc(cleanWires(out, LIBRARY), LIBRARY); same(done, list);
  // Flashers have no steady state, so DC would only refuse. Open those in Time,
  // for long enough to see several flashes, with the capacitors on the graph.
  if (done.run.mode === 'dc') { const caps = list.filter((p) => p.type === 'capacitor'), rc = Math.max(0, ...caps.map((c) => c.params.c * Math.max(0, ...list.filter((p) => p.type === 'resistor' && p.nets.some((n) => c.nets.includes(n))).map((p) => p.params.r)))); if (rc) try { solveDC(drawingNet(done, LIBRARY).netlist, LIBRARY); } catch { Object.assign(done.run, { mode: 'time', stop: Number((8 * rc).toPrecision(1)) }); done.traces = caps.slice(0, 2).map((c) => `${c.id}:v`); } } return { doc: done, notes };
}

// Chips get a band of their own just above the ground line, with every signal
// line above them. Each pin leaves sideways on its own column, so no two wires
// ever lie on top of each other.
function draw(list, volt, out, x0, ground) {
  const source = list.find((p) => p.type === 'voltage-dc') || list.find((p) => p.type === 'voltage-signal'), home = source ? source.nets[1] : list[0].nets.at(-1), chainable = list.filter((p) => p.nets.length === 2), wide = list.filter((p) => p.nets.length > 2), forced = new Set([home]);
  let chains, joints;
  for (;;) {
    const use = new Map(); for (const p of list) for (const n of p.nets) use.set(n, (use.get(n) || 0) + 1); joints = new Set([...use].filter(([n, k]) => (k !== 2 && !(k === 1 && wide.some((p) => chip(p) && p.nets.includes(n)))) || forced.has(n) || (k > 1 && wide.some((p) => p.nets.includes(n)))).map(([n]) => n)); chains = []; const seen = new Set(); let loop = null;
    const follow = (p, from) => { const c = { from, parts: [] }; let at = from; while (p && !seen.has(p)) { seen.add(p); at = p.nets[0] === at ? p.nets[1] : p.nets[0]; c.parts.push([p, at]); p = joints.has(at) ? null : chainable.find((q) => !seen.has(q) && q.nets.includes(at)); } c.to = at; return c; };
    for (const p of chainable) if (!seen.has(p)) { const start = p.nets.find((n) => joints.has(n)); if (start != null) { const c = follow(p, start); chains.push(c); if (c.to === c.from) loop = c; } }
    if (!loop) { const rest = chainable.find((p) => !seen.has(p)); if (!rest) break; forced.add(rest.nets[0]); continue; }
    const s = loop.parts.findIndex(([p]) => /^voltage/.test(p.type)); forced.add(loop.parts[Math.min(loop.parts.length - 2, Math.max(0, s))][1]);
  }
  const chips = wide.filter(chip), rank = new Map(), feeds = new Set(list.filter((p) => p.type === 'voltage-dc').map((p) => p.nets[0])); chips.forEach((p) => { const at = pinDefs(LIBRARY[p.type], p.params), s = (k) => Math.sign(at[k].x); p.nets.map((n, k) => k).sort((i, j) => s(i) - s(j) || (at[i].y - at[j].y) * (s(i) || 1)).forEach((k) => { const n = p.nets[k]; if (!rank.has(n)) rank.set(n, rank.size); }); });
  const byVolt = (a, b) => (a === home ? 1e-9 : 0) - (b === home ? 1e-9 : 0) + volt.get(b) - volt.get(a), place = (n) => (n === home ? 1e9 : feeds.has(n) ? -1 : rank.get(n) ?? rank.size);
  const rail = [...joints].sort(chips.length ? (a, b) => place(a) - place(b) || byVolt(a, b) : byVolt), lv = new Map(rail.map((n, k) => [n, k])), least = chips.length ? 2 : GAP, gap = rail.map(() => least);
  const cols = []; for (const c of chains) { let { from, to, parts } = c; if (lv.get(from) > lv.get(to)) { parts = parts.map(([p], k) => [p, k ? parts[k - 1][1] : from]).reverse(); [from, to] = [to, from]; } let a = lv.get(from), b = lv.get(to), g = a; if (chips.length) { const low = b === rail.length - 1 && !(a === 0 && /^voltage/.test(parts[0][0].type)); g = low ? Math.max(a, b - 1) : a; } cols.push({ a, b, g, parts, src: parts.some(([p]) => /^voltage/.test(p.type)) }); gap[g] = Math.max(gap[g], parts.length * 5 + 3); }
  const band = Math.max(0, rail.length - 2); for (const p of wide) { const [, t, , b] = LIBRARY[p.type].box ? boxDef(LIBRARY[p.type], p.params) : [0, -2, 0, 2], a = chips.length ? band : Math.min(band, ...p.nets.map((n) => lv.get(n))); gap[a] = Math.max(gap[a], b - t + 4); cols.push({ a, g: a, b: 99, wide: p, top: t, tall: b - t }); } if (rail.length < 2) gap[0] = Math.max(gap[0], 10);
  cols.sort((p, q) => (q.src || 0) - (p.src || 0) || (chips.length ? !!q.wide - !!p.wide : 0) || p.a - q.a || p.b - q.b); const Y = [0]; for (let k = 1; k < rail.length; k++) Y[k] = Y[k - 1] + gap[k - 1]; const reach = rail.map(() => []), wire = (...w) => out.wires.push(w), touch = (n, x) => { reach[lv.get(n)].push(x); return Y[lv.get(n)]; };
  let x = x0;
  for (const c of cols) {
    if (c.wide) {
      const p = c.wide, a = c.a, def = LIBRARY[p.type], [bl, bt, br, bb] = boxDef(def, p.params), y = chip(p) ? Y[a] + Math.floor((gap[a] - c.tall) / 2) - c.top : Y[a] + Math.floor(gap[a] / 2), at = pinDefs(def, p.params);
      const side = p.nets.map((n, k) => { if (!lv.has(n)) return ''; const dy = at[k].y; if (dy === bt || dy === bb) return Math.sign(Y[lv.get(n)] - y) === Math.sign(dy) ? 'v' : at[k].x < 0 ? 'l' : 'r'; return at[k].x < 0 ? 'l' : 'r'; });
      // Lines that go up take the outer columns from the bottom pin up, so they don't cross their neighbours
      const order = (s) => { const all = side.map((q, k) => k).filter((k) => side[k] === s), up = all.filter((k) => Y[lv.get(p.nets[k])] < y).sort((i, j) => at[i].y - at[j].y), dn = all.filter((k) => !up.includes(k)).sort((i, j) => at[j].y - at[i].y); return chip(p) ? [...dn, ...up] : all; }, L = order('l'), R = order('r');
      x += Math.max(3, chip(p) ? L.length - bl + 2 : 0); const part = { id: p.id, type: p.type, x, y, rot: 0, params: p.params }; out.parts.push(part);
      pinsOf(part, def).forEach(([px, py], k) => { if (!side[k]) return; const dy = at[k].y, yn = Y[lv.get(p.nets[k])]; if (side[k] === 'v') { touch(p.nets[k], px); wire([px, py], [px, yn]); return; } const sx = side[k] === 'l' ? x + bl - 1 - L.indexOf(k) : x + (chip(p) ? br + 1 : 4) + R.indexOf(k), ends = dy === bt || dy === bb, bend = ends ? [[px, py + Math.sign(dy)], [sx, py + Math.sign(dy)]] : [[sx, py]]; touch(p.nets[k], sx); wire([px, py], ...bend, [sx, yn]); });
      x += chip(p) ? br + R.length + 3 : 3 + COL; continue;
    }
    const ya = Y[c.a], yb = Y[c.b], total = c.parts.length * 5 - 1; let y = Y[c.g] + Math.max(1, Math.floor((gap[c.g] - total) / 2)); reach[c.a].push(x); reach[c.b].push(x); let last = ya;
    for (const [p, entry] of c.parts) {
      const topPin = p.nets[0] === entry ? 1 : 0; let part; for (let rot = 0; rot < 4; rot++) { const t = { id: p.id, type: p.type, x: 0, y: 0, rot, params: p.params }, q = pinsOf(t, LIBRARY[p.type]); if (q[0][0] === q[1][0] && q[topPin][1] < q[1 - topPin][1]) { part = { ...t, x: x - q[0][0], y: y - q[topPin][1] }; break; } }
      out.parts.push(part); const q = pinsOf(part, LIBRARY[p.type]); wire([x, last], [x, q[topPin][1]]); last = q[1 - topPin][1]; y = last + 1;
    }
    wire([x, last], [x, yb]); x += COL;
  }
  rail.forEach((n, k) => { const a = Math.min(...reach[k]), b = Math.max(...reach[k]); if (b > a) wire([a, Y[k]], [b, Y[k]]); if (n === home) out.parts.push({ id: ground(), type: 'ground', x: a, y: Y[k], rot: 0, params: {} }); });
  return x;
}

// Does the drawing connect exactly what the bench connects?
function same(doc, list) {
  const { netlist } = drawingNet(doc, LIBRARY), at = new Map(netlist.parts.map((p) => [p.id, p.nodes])), ab = new Map(), ba = new Map(), use = new Map();
  for (const p of list) for (const n of p.nets) use.set(n, (use.get(n) || 0) + 1);
  const islands = doc.parts.filter((p) => p.type === 'ground').length;
  for (const p of list) p.nets.forEach((n, k) => { const m = at.get(p.id)?.[k]; if (m == null && chip(p) && use.get(n) === 1) return; if (m == null || (ab.has(n) && ab.get(n) !== m) || (ba.has(m) && ba.get(m) !== n && !(m === '0' && islands > 1))) throw new Error('This circuit is too tangled to draw cleanly, so no drawing was made.'); ab.set(n, m); ba.set(m, n); });
}
const chip = (p) => LIBRARY[p.type].group === 'Chips';
// A 555 left to run needs a run long enough to see it flash
function rhythm(list) {
  const t = list.find((p) => p.type === 'chip-555'); if (!t) return 0; const [, trig, , , , thr, dis] = t.nets, c = list.find((p) => p.type === 'capacitor' && p.nets.some((n) => n === trig || n === thr)), r = list.filter((p) => p.type === 'resistor' && p.nets.some((n) => n === thr || n === dis)).reduce((s, p) => s + p.params.r * (p.nets.includes(thr) ? 2 : 1), 0);
  return c && r ? Number((4 * 0.7 * r * c.params.c).toPrecision(1)) : 0;
}
