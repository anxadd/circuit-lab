// The drawing: parts on a grid and wires as lists of corner points. Functions
// here take a drawing and return a new one, which makes undo simple.
//
// Rule for connections: things join where pins and wire ENDS meet. When a wire
// end or pin lands on the middle of a wire, that wire is split there, so every
// real junction is a wire end. Two wires that only cross stay separate.
import { key, pinsOf, pinDefs, tidy, walk } from './geometry.js';
import { route } from './router.js';

export const VERSION = 1;
// kind: 'circuit' for volts and amps, 'logic' for 0 and 1. The two never mix.
export const emptyDoc = (kind = 'circuit') => ({ version: VERSION, kind, name: 'Untitled', parts: [], wires: [], traces: null, run: { mode: kind === 'logic' ? 'simulate' : 'dc', start: 'empty', from: 10, to: 100000, perDecade: 40, source: null, stop: null, peak: false, db: true, vary: null } });
const copy = (d) => structuredClone(d);

export function cleanWires(doc, library) {
  const pins = new Set(doc.parts.flatMap((p) => pinsOf(p, library[p.type]).map((q) => key(...q))));
  let wires = doc.wires.map(tidy).filter((w) => w.length > 1);
  const ends = new Set(pins);
  for (const w of wires) { ends.add(key(...w[0])); ends.add(key(...w[w.length - 1])); }

  const pieces = [];
  for (const w of wires) {
    const cells = walk(w);
    let cur = [cells[0]];
    for (let k = 1; k < cells.length; k++) {
      cur.push(cells[k]);
      if (k === cells.length - 1 || ends.has(key(...cells[k]))) { pieces.push(tidy(cur)); cur = [cells[k]]; }
    }
  }
  const seen = new Set();
  wires = pieces.filter((w) => {
    const a = JSON.stringify(w), b = JSON.stringify([...w].reverse());
    if (seen.has(a) || seen.has(b)) return false;
    seen.add(a); return true;
  });

  // Join two wires that simply continue each other.
  for (let again = true; again;) {
    again = false;
    const at = new Map();
    wires.forEach((w, i) => { for (const e of [w[0], w[w.length - 1]]) { const k = key(...e); at.set(k, [...(at.get(k) || []), i]); } });
    for (const [k, list] of at) {
      if (list.length !== 2 || list[0] === list[1] || pins.has(k)) continue;
      let [a, b] = list.map((i) => wires[i]);
      if (key(...a[a.length - 1]) !== k) a = [...a].reverse();
      if (key(...b[0]) !== k) b = [...b].reverse();
      const joined = tidy([...a, ...b]);
      wires = wires.filter((_, i) => !list.includes(i));
      if (joined.length > 1) wires.push(joined);
      again = true;
      break;
    }
  }
  return { ...doc, wires };
}

export function nextId(doc, prefix) {
  const taken = new Set(doc.parts.map((p) => p.id));
  for (let k = 1; ; k++) if (!taken.has(prefix + k)) return prefix + k;
}

// A part dropped onto a straight wire goes in series: remove the piece of wire
// that would otherwise short its two ends.
function openUnder(doc, library, part) {
  const pins = pinsOf(part, library[part.type]);
  if (pins.length !== 2) return doc;
  const [a, b] = pins.map((p) => key(...p));
  return { ...doc, wires: doc.wires.filter((w) => {
    const s = key(...w[0]), e = key(...w[w.length - 1]);
    return !(w.length === 2 && ((s === a && e === b) || (s === b && e === a)));
  }) };
}

export function addPart(doc, library, type, x, y, rot = 0, params = {}) {
  const d = copy(doc), def = library[type], id = nextId(d, def.prefix);
  const defaults = Object.fromEntries(def.params.map((s) => [s.key, s.default]));
  const part = { id, type, x, y, rot, params: { ...defaults, ...params } };
  d.parts.push(part);
  return { doc: openUnder(cleanWires(d, library), library, part), id };
}

// Moves or turns a part and re-routes the wires on its pins.
// Returns null if some wire has no clear way through.
export function relocate(doc, library, id, to) {
  const d = copy(doc), part = d.parts.find((p) => p.id === id), def = library[part.type];
  // Pins are matched by name, since a new setting can add or remove some.
  const before = pinsOf(part, def), oldNames = pinDefs(def, part.params).map((p) => p.name);
  Object.assign(part, to);
  const now = pinsOf(part, def), newNames = pinDefs(def, part.params).map((p) => p.name);
  const after = oldNames.map((n, k) => now[newNames.indexOf(n)] || before[k]);
  const fixed = new Set(d.parts.filter((p) => p.id !== id).flatMap((p) => pinsOf(p, library[p.type]).map((q) => key(...q))));
  const moved = new Map(before.map((p, k) => [key(...p), after[k]]).filter(([k]) => !fixed.has(k)));
  const stay = [], redo = [];
  for (const w of d.wires) {
    const a = moved.get(key(...w[0])), b = moved.get(key(...w[w.length - 1]));
    if (!a && !b) stay.push(w); else redo.push([a || w[0], b || w[w.length - 1]]);
  }
  // Dropping a part onto a wire is how you connect it. Turning or resizing one
  // must never connect anything new, so wires in the way are moved aside.
  if (to.x == null) {
    const pins = new Set(now.map((p) => key(...p)));
    const far = d.wires.flatMap((w) => [w[0], w[w.length - 1]]).filter((e) => !moved.has(key(...e)));
    if (far.some((e) => pins.has(key(...e))) || [...fixed].some((k) => pins.has(k) && !before.some((p) => key(...p) === k))) return null;
    for (const w of [...stay]) if (walk(w).some((c) => pins.has(key(...c)))) { stay.splice(stay.indexOf(w), 1); redo.push([w[0], w[w.length - 1]]); }
  }
  d.wires = stay;
  for (const [a, b] of redo) {
    if (a[0] === b[0] && a[1] === b[1]) continue;
    const w = route(d, library, a, b);
    if (!w) return null;
    d.wires.push(w);
  }
  const clean = cleanWires(d, library);
  return redo.length ? clean : openUnder(clean, library, part);
}

export function addWire(doc, library, from, to) {
  const w = route(doc, library, from, to);
  return w && cleanWires({ ...copy(doc), wires: [...copy(doc.wires), w] }, library);
}

export function removePart(doc, library, id) {
  const d = copy(doc);
  d.parts = d.parts.filter((p) => p.id !== id);
  return cleanWires(d, library);
}
export function removeWire(doc, library, index) {
  const d = copy(doc);
  d.wires.splice(index, 1);
  return cleanWires(d, library);
}

export function rename(doc, id, name) {
  const d = copy(doc);
  d.parts.find((p) => p.id === id).id = name;
  if (d.traces) d.traces = d.traces.map((t) => (t && t.split(':')[0] === id ? name + t.slice(id.length) : t));
  if (d.report) { if (d.report.source === id) d.report.source = name; for (const c of d.report.cols) if (c.key.split(':')[0] === id) c.key = name + c.key.slice(id.length); for (const o of [d.report.own, d.report.bench?.raw, d.report.bench?.theory]) for (const k in o || {}) if (k.split(':')[0] === id) { o[name + k.slice(id.length)] = o[k]; delete o[k]; } }
  if (d.run.source === id) d.run.source = name;
  if (d.run.vary?.part === id) d.run.vary = { ...d.run.vary, part: name };
  return d;
}

// Drawing -> netlist for the engine, plus which node each point belongs to.
export function toNetlist(doc, library) {
  const up = new Map();
  const find = (k) => { if (!up.has(k)) up.set(k, k); while (up.get(k) !== k) k = up.get(k); return k; };
  const uses = new Map(), use = (k) => uses.set(k, (uses.get(k) || 0) + 1);
  for (const w of doc.wires) {
    const a = key(...w[0]), b = key(...w[w.length - 1]);
    use(a); use(b);
    up.set(find(a), find(b));
  }
  const pins = doc.parts.map((p) => pinsOf(p, library[p.type]).map((q) => key(...q)));
  pins.flat().forEach((k) => { use(k); find(k); });

  const names = new Map();
  doc.parts.forEach((p, i) => { if (library[p.type].isGround) names.set(find(pins[i][0]), '0'); });
  const order = [...up.keys()].map((k) => [k, ...k.split(',').map(Number)]).sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  const wiredRoots = new Map();
  for (const [k] of order) wiredRoots.set(find(k), (wiredRoots.get(find(k)) || 0) + uses.get(k));
  let n = 0;
  for (const [k] of order) if (!names.has(find(k)) && wiredRoots.get(find(k)) > 1) names.set(find(k), `n${++n}`);
  for (const [k] of order) if (!names.has(find(k))) names.set(find(k), `x${++n}`);

  const parts = doc.parts.map((p, i) => ({
    id: p.id, type: p.type, params: p.params,
    nodes: pins[i].map((k, j) => (pinDefs(library[p.type], p.params)[j].optional && uses.get(k) === 1 ? null : names.get(find(k)))),
  }));
  return { netlist: { parts }, nodeAt: (x, y) => (up.has(key(x, y)) ? names.get(find(key(x, y))) : null) };
}

// Lab report settings: words, supply voltages and which meters are columns
function readReport(r, ids) {
  if (!r || typeof r !== 'object') return null;
  const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  return { no: text(r.no, 20), name: text(r.name, 160), caption: typeof r.caption === 'string' ? text(r.caption, 160) : null, supply: text(r.supply, 1000), source: ids.has(r.source) ? r.source : null,
    cols: (Array.isArray(r.cols) ? r.cols : []).filter((c) => typeof c?.key === 'string' && ids.has(c.key.split(':')[0])).slice(0, 24).map((c) => ({ key: c.key, head: text(c.head, 30) })), ...readTaken(r, ids) };
}

// Readings that came from the bench or were typed in, by column
function readTaken(r, ids) {
  const out = {}, by = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => ids.has(k.split(':')[0]) && Array.isArray(v)).slice(0, 24).map(([k, v]) => [k, v.slice(0, 60).map(f)])), num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  if (['bench', 'own'].includes(r.from)) out.from = r.from; if (r.compare === true) out.compare = true;
  if (r.own) out.own = by(r.own, (v) => (typeof v === 'string' ? v.slice(0, 20) : ''));
  if (r.bench && Array.isArray(r.bench.supply)) out.bench = { supply: r.bench.supply.slice(0, 60).map(num), raw: by(r.bench.raw, num), theory: by(r.bench.theory, num) };
  return out;
}

// Checks a file or a saved copy before using it. Throws a readable reason.
export function readDoc(raw, library) {
  const bad = (why) => { throw new Error(`This file can't be opened: ${why}`); };
  if (raw?.kind === 'circuit-lab-backup') bad('it’s a backup. Open it on the 3D bench to restore it.');
  if (raw?.kind === 'bench') bad('it’s a 3D bench. Open it on the 3D bench.');
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.parts) || !Array.isArray(raw.wires)) bad("it isn't a Circuit Lab circuit.");
  if (raw.version > VERSION) bad('it was made by a newer version. Reload the app to update it.');
  const int = Number.isInteger, seen = new Set(), kind = raw.kind === 'logic' ? 'logic' : 'circuit';
  const parts = raw.parts.map((p) => {
    const def = Object.hasOwn(library, p?.type) ? library[p.type] : bad(`it uses a part this version doesn't have (${String(p?.type).slice(0, 30)}).`);
    if (!!def.digital !== (kind === 'logic')) bad('it mixes logic parts with ordinary parts.');
    if (!int(p.x) || !int(p.y) || !int(p.rot)) bad('a part has no proper position.');
    const id = String(p.id);
    if (!/^[A-Za-z0-9_]{1,10}$/.test(id) || seen.has(id)) bad('part names are missing or repeated.');
    seen.add(id);
    const params = {};
    for (const s of def.params) {
      const v = p.params?.[s.key];
      params[s.key] = s.choices ? (s.choices.find(([c]) => String(c) === String(v))?.[0] ?? s.default) : (typeof v === 'number' && Number.isFinite(v) ? v : s.default);
    }
    return { id, type: p.type, x: p.x, y: p.y, rot: p.rot & 3, params };
  });
  const wires = raw.wires.map((w) => {
    if (!Array.isArray(w) || w.length < 2 || w.length > 5000 || !w.every((q) => Array.isArray(q) && int(q[0]) && int(q[1]) && Math.abs(q[0]) < 1e5 && Math.abs(q[1]) < 1e5)) bad('a wire is damaged.');
    for (let k = 1; k < w.length; k++) if (w[k][0] !== w[k - 1][0] && w[k][1] !== w[k - 1][1]) bad('a wire is damaged.');
    return w.map((q) => [q[0], q[1]]);
  });
  const base = emptyDoc(kind), run = { ...base.run };
  for (const k of Object.keys(run)) {
    const v = raw.run?.[k], num = ['from', 'to', 'perDecade', 'stop'].includes(k);
    if (num ? typeof v === 'number' && v > 0 : v != null && (typeof run[k] === typeof v || k === 'source')) run[k] = v;
  }
  if (!(kind === 'logic' ? ['simulate', 'truth'] : ['dc', 'time', 'phasor', 'sweep', 'vary']).includes(run.mode)) run.mode = base.run.mode;
  const v = raw.run?.vary, vp = v && parts.find((p) => p.id === v.part), vs = vp && library[vp.type].params.find((s) => s.key === v.param && !s.choices);
  run.vary = vs ? { part: v.part, param: v.param, ...Object.fromEntries(['from', 'to', 'count'].filter((k) => Number.isFinite(v[k])).map((k) => [k, v[k]])) } : null;
  if (!seen.has(run.source)) run.source = null;
  const traces = Array.isArray(raw.traces) ? raw.traces.slice(0, kind === 'logic' ? 24 : 6).map((t) => (typeof t === 'string' && seen.has(t.split(':')[0]) ? t : null)) : null;
  const report = kind === 'circuit' && readReport(raw.report, seen);
  return cleanWires({ ...base, name: String(raw.name || 'Untitled').slice(0, 60), parts, wires, traces, run, ...(report ? { report } : {}) }, library);
}

export class History {
  constructor(doc) { this.reset(doc); }
  reset(doc) { this.doc = doc; this.past = []; this.future = []; }
  commit(doc) {
    if (JSON.stringify(doc) === JSON.stringify(this.doc)) return false;
    this.past.push(this.doc); if (this.past.length > 200) this.past.shift();
    this.future = []; this.doc = doc; return true;
  }
  undo() { if (!this.past.length) return false; this.future.push(this.doc); this.doc = this.past.pop(); return true; }
  redo() { if (!this.future.length) return false; this.past.push(this.doc); this.doc = this.future.pop(); return true; }
}
