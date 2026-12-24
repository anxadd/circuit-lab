// What is on the bench, with no graphics: placing, moving, wiring, and turning
// it all into a netlist. Functions return a new bench, which makes undo simple.
//
// A point is where something can connect:
//   "BB1/12c"   a breadboard hole
//   "R1:0"      leg or terminal 0 of an item
//   [x, z]      loose on the table, connected to nothing
import { holes, footprint, onBoard, nearestHole, toWorld, toLocal, spin, TOP } from './board.js';
import { factorReal, substitute } from '../engine/matrix.js';

export const VERSION = 1;
export const newBench = () => ({ version: VERSION, kind: 'bench', name: 'My bench', items: [{ id: 'BB1', type: 'board', size: 'half', x: 0, z: 0, rot: 0 }], wires: [], report: null });
const copy = (d) => structuredClone(d);
export const find = (d, id) => d.items.find((q) => q.id === id);
export const boards = (d) => d.items.filter((q) => q.type === 'board');
export const isHole = (p) => typeof p === 'string' && p.includes('/');
export const isPin = (p) => typeof p === 'string' && p.includes(':');
export const same = (a, b) => String(a) === String(b);

export function nextId(d, prefix) { const t = new Set([...d.items, ...d.wires].map((q) => q.id)); for (let k = 1; ; k++) if (!t.has(prefix + k)) return prefix + k; }

// ---- where things are ----
export function holeInfo(d, p) { const [id, name] = p.split('/'), b = find(d, id), h = b?.type === 'board' && holes(b.size).byName.get(name); return h ? { b, h } : null; }
// Legs of an item, as points. Bendy parts store them; stiff ones work them out.
export function legs(d, item, parts) {
  const def = parts[item.type];
  if (!def || !(def.bendy || def.pins)) return [];
  if (def.bendy) return item.legs;
  return def.pins(item.params).map((q) => {
    const [ox, oz] = spin(q.x, q.z, item.rot || 0), x = item.x + ox, z = item.z + oz;
    if (!def.plugs) return [x, z];
    for (const b of boards(d)) { const h = nearestHole(b, x, z, 0.3); if (h) return `${b.id}/${h.name}`; }
    return [x, z];
  });
}
// World position [x, y, z] of any point
export function where(d, p, parts) {
  if (Array.isArray(p)) return [p[0], 0.25, p[1]];
  if (isHole(p)) { const i = holeInfo(d, p); if (!i) return [0, 0, 0]; const [x, z] = toWorld(i.b, i.h.x, i.h.z); return [x, TOP, z]; }
  const [id, k] = p.split(':'), item = find(d, id), def = parts[item.type];
  if (def.post) { const [x, y, z] = def.post(Number(k), item.params), [a, c] = spin(x, z, item.rot || 0); return [item.x + a, y, item.z + c]; }
  const at = legs(d, item, parts)[k];
  if (isHole(at)) { const w = where(d, at, parts); return [w[0], w[1] + 1.1, w[2]]; }
  // A leg clipped onto another part's leg: follow it to whatever holds it up,
  // however long the chain is. A ring holds nothing, and can't be made or opened.
  if (isPin(at)) { const seen = new Set([p]); let q = at; for (;;) { if (seen.has(q)) return [0, 0.4, 0]; seen.add(q); const [i, n] = q.split(':'), next = find(d, i)?.legs?.[n]; if (!isPin(next)) return where(d, q, parts); q = next; } }
  return [at[0], def.bendy ? 0.4 : 0.4, at[1]];
}
// Lab report settings that came with a file: only the fields that are used
function readReport(r) { if (!r || typeof r !== 'object') return null; const t = (v, n) => (typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' ? String(v) : ''); return { no: t(r.no, 30), name: t(r.name, 200), caption: t(r.caption, 200), supply: t(r.supply, 400), source: t(r.source, 12), cols: (Array.isArray(r.cols) ? r.cols : []).filter((c) => c && typeof c.key === 'string').slice(0, 24).map((c) => ({ key: c.key.slice(0, 30), head: t(c.head, 30) })) }; }
// Do these legs hang on each other in a ring, with nothing holding them up?
export function ring(d, p, parts) { const seen = new Set(); while (isPin(p)) { if (seen.has(p)) return true; seen.add(p); const [id, k] = p.split(':'), q = find(d, id); p = q?.legs ? q.legs[k] : null; } return false; }
// The strip a point belongs to: everything with the same key touches.
export function strip(d, p) { if (Array.isArray(p)) return null; if (isPin(p)) return `pin ${p}`; const i = holeInfo(d, p); return i && `${i.b.id} ${i.h.strip}`; }

// What is plugged into each hole
export function taken(d, parts, except) {
  const m = new Map(), put = (p, id) => { if (isHole(p) && id !== except) m.set(p, id); };
  for (const q of d.items) for (const p of legs(d, q, parts)) put(p, q.id);
  for (const q of d.items) for (const p of q.tips || []) put(p, q.id);
  for (const w of d.wires) { put(w.a, w.id); put(w.b, w.id); }
  return m;
}
// One leg per hole. If a hole is full, use the nearest free one in its strip.
export function freeHole(d, p, parts, except, also = []) {
  if (!isHole(p)) return p;
  const t = taken(d, parts, except), bad = (q) => t.has(q) || also.includes(q);
  if (!bad(p)) return p;
  const { b, h } = holeInfo(d, p);
  const alt = holes(b.size).filter((q) => q.strip === h.strip && !bad(`${b.id}/${q.name}`)).sort((u, v) => Math.hypot(u.x - h.x, u.z - h.z) - Math.hypot(v.x - h.x, v.z - h.z))[0];
  return alt ? `${b.id}/${alt.name}` : null;
}
export function snap(d, x, z, reach = 0.75) { // the hole there, else the table
  for (const b of boards(d)) { const h = nearestHole(b, x, z, reach); if (h) return `${b.id}/${h.name}`; }
  return [Math.round(x * 4) / 4, Math.round(z * 4) / 4];
}
export const boardAt = (d, x, z) => boards(d).find((b) => onBoard(b, x, z));

// ---- changing things ----
// Where a bendy part's legs go when it is dropped at a spot, turned by `rot`.
export function legsFrom(d, at, span, rot) {
  const [x, , z] = Array.isArray(at) ? [at[0], 0, at[1]] : where(d, at, {}), [dx, dz] = spin(span, 0, rot);
  if (Array.isArray(at)) return [at, [x + dx, z + dz]];
  const b = holeInfo(d, at).b; let end = null;
  for (const extra of [0, 1, -1, 2, 3]) { const k = (span + extra) / span, h = nearestHole(b, x + dx * k, z + dz * k, 0.3); if (h) { end = `${b.id}/${h.name}`; break; } }
  return end ? [at, end] : null;
}
export function addItem(d, parts, type, x, z, rot = 0, params = {}) {
  const def = parts[type], id = nextId(d, def.prefix), full = { ...Object.fromEntries((def.params || []).map((s) => [s.key, s.default])), ...params }, n = copy(d);
  const item = { id, type, params: full, rot };
  if (type === 'board') { const b = { id, type, size: params.size || 'half', x, z, rot }, hit = bump(d, parts, b); if (hit) return { error: `${hit.id} is in the way there.` }; n.items.push(b); return { doc: n, id }; }
  if (def.bendy) {
    const at = snap(d, x, z), t = legsFrom(d, at, def.span, rot);
    if (!t) return { error: 'No room for the other leg there. Turn the part or move along.' };
    const a = freeHole(d, t[0], parts), b = freeHole(d, t[1], parts, null, [a]);
    if (!a || !b) return { error: 'Those rows are full.' };
    item.legs = [a, b];
  } else {
    [item.x, item.z] = place(d, def, full, x, z, rot); settle(d, parts, item);
    if (def.leads) item.tips = def.leads.map((l) => { const [a, c] = spin(l.x, l.z, rot); return [item.x + a, item.z + c]; });
    const clash = blocked(d, parts, item);
    if (clash) return { error: clash };
  }
  n.items.push(item);
  return { doc: n, id };
}
// Stiff parts that plug in must line up with the holes: put pin 1 on one.
function place(d, def, params, x, z, rot) {
  if (!def.plugs || !boardAt(d, x, z)) return [x, z];
  const p = def.pins(params)[0], [ox, oz] = spin(p.x, p.z, rot), at = snap(d, x + ox, z + oz, 1.2);
  if (Array.isArray(at)) return [x, z];
  const w = where(d, at, {}); return [w[0] - ox, w[2] - oz];
}
// If the legs don't all fit where it was dropped, slide to the nearest spot where
// they do. Chips then find the middle gap by themselves.
function settle(d, parts, item) {
  if (!parts[item.type].plugs || !boardAt(d, item.x, item.z)) return;
  const t = taken(d, parts, item.id), rows = new Set(parts[item.type].pins(item.params).map((p) => p.z)).size > 1, // two rows of legs must not share strips
    fits = (q) => { const l = legs(d, q, parts); return l.every((p) => isHole(p) && !t.has(p)) && (!rows || new Set(l.map((p) => strip(d, p))).size === l.length); }; if (fits(item)) return;
  const tries = []; for (let dx = -2; dx <= 2; dx++) for (let dz = -6; dz <= 6; dz++) tries.push([dx, dz]); tries.sort((a, b) => Math.hypot(a[0] * 1.5, a[1]) - Math.hypot(b[0] * 1.5, b[1]));
  for (const [dx, dz] of tries) { const q = { ...item, x: item.x + dx, z: item.z + dz }; if (fits(q)) { item.x = q.x; item.z = q.z; return; } }
}
// Solid things on the table can't sit inside each other
const size = (q, parts) => { const f = q.type === 'board' ? footprint(q.size) : parts[q.type].foot; return f && ((q.rot || 0) & 1 ? [f[1], f[0]] : f); };
export function bump(d, parts, item) { const a = size(item, parts); return a && d.items.find((q) => { const b = q.id !== item.id && size(q, parts); return b && Math.abs(q.x - item.x) < (a[0] + b[0]) / 2 - 0.4 && Math.abs(q.z - item.z) < (a[1] + b[1]) / 2 - 0.4; }); }
function blocked(d, parts, item) {
  const hit0 = bump(d, parts, item); if (hit0) return `${hit0.id} is in the way there.`;
  if (!parts[item.type].plugs) return null;
  const l = legs(d, item, parts), t = taken(d, parts, item.id), hit = l.find((p) => t.has(p)), over = boardAt(d, item.x, item.z);
  if (hit) return `${t.get(hit)} is already in hole ${hit.split('/')[1]}.`;
  return over && l.some((p) => !isHole(p)) ? 'Its legs don’t line up with the holes there.' : null;
}
// Moves an item to a new spot (its first leg or centre goes to x, z).
export function moveItem(d, parts, id, x, z, rot) {
  const n = copy(d), item = find(n, id), def = parts[item.type], turn = rot ?? item.rot ?? 0;
  if (item.type === 'board') {
    const old = { ...item }; Object.assign(item, { x, z, rot: turn }); const hit = bump(d, parts, item); if (hit) return { error: `${hit.id} is in the way there.` };
    // Everything plugged in rides along, because holes are named, not placed.
    for (const q of n.items) if (parts[q.type]?.plugs && onBoard(old, q.x, q.z)) { const [lx, lz] = toLocal(old, q.x, q.z); [q.x, q.z] = toWorld(item, lx, lz); q.rot = ((q.rot || 0) + turn - (old.rot || 0) + 4) & 3; }
    return { doc: n };
  }
  if (def.bendy) {
    const [a, b] = item.legs.map((p) => where(d, p, parts)), dx = b[0] - a[0], dz = b[2] - a[2], first = snap(d, x, z);
    let l;
    if (rot != null && rot !== item.rot) l = legsFrom(d, first, Math.max(1, Math.round(Math.hypot(dx, dz))), turn) || legsFrom(d, first, def.span, turn);
    else { const w = where(d, first, parts), second = snap(d, w[0] + dx, w[2] + dz, 0.8); l = isHole(first) === isHole(second) ? [first, second] : legsFrom(d, first, def.span, turn); }
    if (!l || same(l[0], l[1])) return { error: 'It doesn’t fit there.' };
    const p = freeHole(d, l[0], parts, id), q = freeHole(d, l[1], parts, id, [p]);
    if (!p || !q) return { error: 'Those rows are full.' };
    item.legs = [p, q]; item.rot = turn;
    return { doc: n };
  }
  [item.x, item.z] = place(d, def, item.params, x, z, turn); item.rot = turn; settle(d, parts, item);
  const clash = blocked(n, parts, item);
  if (clash) return { error: clash };
  if (item.tips) { const was = find(d, id); item.tips = item.tips.map((t) => (Array.isArray(t) ? [t[0] + item.x - was.x, t[1] + item.z - was.z] : t)); }
  return { doc: n };
}
// Moves one end: a leg of a bendy part, a probe tip, or an end of a wire.
export function moveEnd(d, parts, id, k, to) {
  const n = copy(d), w = n.wires.find((q) => q.id === id), item = find(n, id);
  const list = w ? [w.a, w.b] : item.tips || item.legs, other = list[1 - k];
  const at = freeHole(d, to, parts, id, w || item.legs ? [other] : list.filter((_, j) => j !== k));
  if (!at) return { error: 'That row is full.' };
  if ((w || item.legs) && same(at, other)) return { error: 'Both ends can’t go in the same place.' };
  if (isPin(at) && at.split(':')[0] === id) return { error: 'It can’t connect to itself.' };
  if (w) { if (k) w.b = at; else w.a = at; } else { list[k] = at; }
  if (!w && isPin(at) && ring(n, at, parts)) return { error: 'Those legs would only be holding each other.' };
  return { doc: n };
}
export function addWire(d, parts, a, b, colour) {
  const p = freeHole(d, a, parts), q = p && freeHole(d, b, parts, null, [p]);
  if (!p || !q) return { error: 'That row is full.' };
  if (same(p, q) || Array.isArray(p)) return { error: 'A wire needs two different places.' };
  const n = copy(d), id = nextId(d, 'W');
  n.wires.push({ id, a: p, b: q, colour });
  return { doc: n, id };
}
export function remove(d, id, parts) {
  const n = copy(d), gone = find(n, id), lost = (p) => typeof p === 'string' && (p.startsWith(`${id}/`) || p.startsWith(`${id}:`));
  const drop = (p) => { const w = where(d, p, parts); return [w[0], w[2]]; };
  n.items = n.items.filter((q) => q.id !== id); n.wires = n.wires.filter((w) => w.id !== id);
  if (gone) { // whatever was plugged into it falls onto the table
    for (const q of n.items) { if (q.legs?.some(lost)) q.legs = q.legs.map(drop); if (q.tips) q.tips = q.tips.map((p) => (lost(p) ? drop(p) : p)); }
    n.wires = n.wires.filter((w) => !lost(w.a) && !lost(w.b));
  }
  return n;
}
export function setParam(d, id, change) { const n = copy(d); Object.assign(find(n, id).params, change); return n; }

// ---- electricity ----
// One engine netlist for the whole bench. `ref` says which physical item each
// engine part belongs to.
export function toNetlist(d, parts, library, state = {}) {
  const up = new Map(), root = (k) => { if (!up.has(k)) up.set(k, k); while (up.get(k) !== k) k = up.get(k); return k; }, join = (a, b) => up.set(root(a), root(b));
  const pinNode = (id, k) => root(`pin ${id}:${k}`);
  for (const q of d.items) {
    const def = parts[q.type]; if (!def || q.type === 'board') continue;
    legs(d, q, parts).forEach((p, k) => { root(`pin ${q.id}:${k}`); const s = strip(d, p); if (s) join(`pin ${q.id}:${k}`, s); });
    (q.tips || []).forEach((p, k) => { root(`pin ${q.id}:${k}`); const s = strip(d, p); if (s) join(`pin ${q.id}:${k}`, s); });
  }
  for (const w of d.wires) { const a = strip(d, w.a), b = strip(d, w.b); if (a && b) join(a, b); }
  const list = [];
  for (const q of d.items) {
    const def = parts[q.type]; if (!def?.circuit) continue;
    const count = q.tips ? q.tips.length : def.bendy ? 2 : def.pins(q.params).length;
    list.push(...def.circuit(q, (k) => pinNode(q.id, k), { broken: !!q.broken, ...(state[q.id] || {}) }, count));
  }

  // A two-ended part with a loose end can't carry current. Leave it out, and
  // then whatever that leaves loose. The far end of a loose wire or resistor
  // still has the voltage of the near end, so `twin` remembers that. After
  // this, tie each separate island to zero at one point. One tie carries no
  // current; it only says where that island's voltages are measured from.
  let live = list; const twin = new Map();
  for (let again = true; again;) {
    const use = new Map(); for (const p of live) for (const n of new Set(p.nodes)) use.set(n, (use.get(n) || 0) + 1);
    const keep = live.filter((p) => {
      const loose = p.nodes.filter((n) => use.get(n) < 2);
      if (loose.length === 1 && p.nodes.length === 2 && p.type === 'resistor' && p.params.r < 1e6) twin.set(loose[0], p.nodes.find((n) => n !== loose[0]));
      return p.nodes.length > 2 ? loose.length < p.nodes.length : !loose.length;
    });
    again = keep.length < live.length; live = keep;
  }
  const isle = new Map(), top = (n) => { if (!isle.has(n)) isle.set(n, n); while (isle.get(n) !== n) n = isle.get(n); return n; };
  for (const p of live) { p.nodes.forEach(top); for (const l of library[p.type].links(p.params, 'time')) if (l.kind === 'conducts' || l.kind === 'voltage') isle.set(top(p.nodes[l.a]), top(p.nodes[l.b])); }
  const zero = new Map();
  for (const p of live) if (p.zero != null && !zero.has(top(p.nodes[p.zero]))) zero.set(top(p.nodes[p.zero]), p.nodes[p.zero]);
  for (const n of isle.keys()) if (!zero.has(top(n))) zero.set(top(n), n);
  const ties = new Set(zero.values()), name = (n) => (ties.has(n) ? '0' : n);
  return { parts: [...(live.length ? [{ id: 'GND', type: 'ground', params: {}, nodes: ['0'] }] : []), ...live.map((p) => ({ id: p.id, type: p.type, params: p.params, nodes: p.nodes.map(name) }))], raw: (p) => root(strip(d, p) || `pin ${p}`), nodeOf: (p) => { const s = strip(d, p); if (!s || !up.has(s)) return null; let n = root(s); while (twin.has(n)) n = twin.get(n); return name(n); } };
}

// Current along each wire, from its `a` end to its `b` end. The engine treats
// wires as perfect, so this works backwards: every leg pushes its current into
// the strip it stands in, and wires joining strips share it out as equal
// resistances would. Returns { W1: amps }.
export function wireCurrents(d, parts, results, state = {}) {
  const push = new Map(), add = (k, v) => push.set(k, (push.get(k) || 0) + v), out = {};
  for (const q of d.items) {
    const def = parts[q.type]; if (!def?.circuit) continue;
    const at = q.tips || legs(d, q, parts);
    for (const e of def.circuit(q, (k) => k, { broken: !!q.broken, ...(state[q.id] || {}) }, at.length)) { const r = results[e.id]; if (r) e.nodes.forEach((n, k) => { if (typeof n === 'number') add(strip(d, at[n]) || `pin ${q.id}:${n}`, -r.pinI[k]); }); }
  }
  const ends = d.wires.map((w) => [w.id, strip(d, w.a), strip(d, w.b)]), all = new Map();
  for (const [id, a, b] of ends) { out[id] = 0; if (a && b && a !== b) for (const k of [a, b]) if (!all.has(k)) all.set(k, all.size); }
  const n = all.size; if (!n) return out;
  const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n), group = [...Array(n).keys()], top = (k) => { while (group[k] !== k) k = group[k]; return k; };
  for (const [, p, q] of ends) { if (!p || !q || p === q) continue; const i = all.get(p), j = all.get(q); A[i][i]++; A[j][j]++; A[i][j]--; A[j][i]--; group[top(i)] = top(j); }
  for (const [k, i] of all) b[i] = push.get(k) || 0;
  for (let k = 0; k < n; k++) if (top(k) === k) { A[k].fill(0); A[k][k] = 1; b[k] = 0; } // one level per group is free
  const lu = factorReal(A); if (!lu.rows) return out;
  const u = substitute(lu, b); for (const [id, p, q] of ends) if (p && q && p !== q) out[id] = u[all.get(p)] - u[all.get(q)];
  return out;
}

// ---- files ----
export function readBench(raw, parts) {
  const bad = (why) => { throw new Error(`This file can't be opened: ${why}`); };
  if (raw && Array.isArray(raw.parts) && raw.kind !== 'bench') bad('it’s a drawing. Open it in the blueprint editor.');
  if (!raw || raw.kind !== 'bench' || !Array.isArray(raw.items) || !Array.isArray(raw.wires)) bad("it isn't a Circuit Lab bench.");
  if (raw.version > VERSION) bad('it was made by a newer version. Reload the app to update it.');
  if (raw.items.length > 1000 || raw.wires.length > 4000) bad('it has more parts than the bench can hold.');
  const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 5000, seen = new Set(), id = (s) => { if (typeof s !== 'string' || !/^[A-Za-z0-9_]{1,12}$/.test(s) || seen.has(s)) bad('names are missing or repeated.'); seen.add(s); return s; };
  const d = { version: VERSION, kind: 'bench', name: String(raw.name || 'My bench').slice(0, 60), items: [], wires: [], report: readReport(raw.report) };
  if (typeof raw.lab === 'string' && /^[a-z]{1,12}$/.test(raw.lab)) d.lab = raw.lab;
  if (Number.isInteger(raw.real) && raw.real > 0 && raw.real < 2 ** 31) d.real = raw.real;
  const point = (p) => (Array.isArray(p) ? (p.length === 2 && num(p[0]) && num(p[1]) ? [p[0], p[1]] : bad('something has no proper position.')) : typeof p === 'string' && p.length < 40 ? p : bad('a connection is damaged.'));
  for (const q of raw.items) {
    const def = Object.hasOwn(parts, q?.type) ? parts[q.type] : bad(`it uses a part this version doesn't have (${String(q?.type).slice(0, 30)}).`);
    const item = { id: id(q.id), type: q.type, rot: (Number(q.rot) || 0) & 3 };
    if (!def.bendy) { if (!num(q.x) || !num(q.z)) bad('something has no proper position.'); item.x = q.x; item.z = q.z; } else { if (q.legs?.length !== 2) bad('a part has lost a leg.'); item.legs = q.legs.map(point); }
    if (q.type === 'board') { item.size = q.size === 'full' ? 'full' : 'half'; d.items.push(item); continue; }
    item.params = Object.fromEntries((def.params || []).map((s) => { const v = q.params?.[s.key]; return [s.key, s.choices ? s.choices.find(([c]) => String(c) === String(v))?.[0] ?? s.default : typeof v === 'number' && Number.isFinite(v) ? Math.max(s.min ?? -Infinity, Math.min(s.max ?? Infinity, v)) : s.default]; }));
    if (def.leads) item.tips = def.leads.map((_, k) => point(q.tips?.[k]));
    if (q.broken) item.broken = true;
    d.items.push(item);
  }
  for (const w of raw.wires) { if (!w || typeof w !== 'object') bad('a wire is damaged.'); const v = { id: id(w.id), a: point(w.a), b: point(w.b), colour: /^#[0-9a-fA-F]{6}$/.test(w.colour) ? w.colour : '#D23B2E' }; if (w.flat) v.flat = true; if (Array.isArray(w.bend) && w.bend.length === 2 && w.bend.every(num)) v.bend = [...w.bend]; d.wires.push(v); }
  // Every connection has to be a spot on the table, a hole, or a pin that exists
  const real = (p) => { if (Array.isArray(p)) return; if (isHole(p)) { if (!holeInfo(d, p)) bad('something is plugged into a hole that isn’t there.'); } else { const [i, k, more] = p.split(':'), q = find(d, i); if (more != null || !q || q.type === 'board' || !/^(0|[1-9]\d?)$/.test(k) || !(Number(k) < (q.tips?.length || (parts[q.type].bendy ? 2 : parts[q.type].pins(q.params).length)))) bad('a wire goes to a part that isn’t there.'); } };
  for (const q of d.items) { q.legs?.forEach(real); q.tips?.forEach(real); }
  for (const w of d.wires) { real(w.a); real(w.b); }
  for (const q of d.items) q.legs?.forEach((p, k) => { if (p === `${q.id}:${k}` || ring(d, p, parts)) bad('some legs are only holding each other.'); });
  return d;
}
